#!/usr/bin/env bash
# labkit: build browser-based Linux labs on v86. The only host requirement is Docker.
#
#   ./labkit.sh build [LAB...]   build toolchain + base, then each lab (default: all in labs/)
#   ./labkit.sh run LAB 'cmd'... restore LAB's snapshot headlessly and run commands
#   ./labkit.sh check [LAB...]   smoke test: each built lab restores and runs a command
#   ./labkit.sh steps LAB        recompile LAB's steps.md (no rebuild) and test each step
#   ./labkit.sh serve [PORT]     serve dist/ at http://localhost:PORT (default 8000)
#   ./labkit.sh shell            open a shell in the toolchain container
#   ./labkit.sh clean            remove build/ and dist/
#
# Environment: ENGINE=source to compile v86 instead of using the npm release.
#              REBUILD=1 to rebuild the toolchain and base images without cache.
set -euo pipefail
cd "$(dirname "$0")"
_engine_env="${ENGINE:-}"
# shellcheck disable=SC1091
. ./config.env
ENGINE="${_engine_env:-$ENGINE}"

say() { printf '\n\033[1;34m==> %s\033[0m\n' "$*"; }
CACHE_FLAGS=(); [ -n "${REBUILD:-}" ] && CACHE_FLAGS=(--no-cache)

in_toolchain() {
    # Run as you, so build/ and dist/ are not left owned by root.
    docker run --rm ${TTY_FLAGS:-} -u "$(id -u):$(id -g)" -e HOME=/tmp \
        -v "$PWD:/work" -e LABKIT_QUIET="${LABKIT_QUIET:-}" \
        -e GITHUB_REPOSITORY="${GITHUB_REPOSITORY:-}" -e GITHUB_SHA="${GITHUB_SHA:-}" \
        -e GITHUB_SERVER_URL="${GITHUB_SERVER_URL:-}" \
        -e GITHUB_REF_TYPE="${GITHUB_REF_TYPE:-}" -e GITHUB_REF_NAME="${GITHUB_REF_NAME:-}" \
        "$TOOLCHAIN_IMAGE" "$@"
}

build_toolchain() {
    say "toolchain image ($TOOLCHAIN_IMAGE, engine=$ENGINE, v86 $V86_VERSION)"
    docker build "${CACHE_FLAGS[@]}" -t "$TOOLCHAIN_IMAGE" \
        --build-arg ENGINE="$ENGINE" \
        --build-arg V86_VERSION="$V86_VERSION" \
        --build-arg V86_COMMIT="$V86_COMMIT" \
        --build-arg XTERM_VERSION="$XTERM_VERSION" \
        toolchain/
}

# 32-bit containers need working networking for apt. Docker 29.4.2's default
# seccomp profile blocks the socketcall syscall that i386 glibc uses, so they
# can't even resolve names (fixed in Docker 29.4.3). Catch that before a long build.
check_i386_network() {
    if docker run --rm --platform linux/386 "i386/debian:${DEBIAN_SUITE}-slim" \
            getent hosts deb.debian.org >/dev/null 2>&1; then
        return 0
    fi
    echo
    echo "ERROR: a 32-bit (i386) container can't resolve deb.debian.org, so the base image can't install packages."
    echo "  Docker version here: $(docker version --format '{{.Server.Version}}' 2>/dev/null || echo unknown)"
    echo "  - Docker 29.4.2 has a known bug that breaks networking in 32-bit containers."
    echo "    Upgrade Docker (29.4.3 or later fixes it). On GitHub Actions, run on ubuntu-24.04."
    echo "  - Otherwise, check that containers can reach the internet at all:"
    echo "    docker run --rm debian:${DEBIAN_SUITE}-slim getent hosts deb.debian.org"
    exit 1
}

build_base() {
    say "base image ($BASE_IMAGE, i386 Debian $DEBIAN_SUITE)"
    check_i386_network
    docker build "${CACHE_FLAGS[@]}" --platform linux/386 -t "$BASE_IMAGE" images/base/
}

build_lab() {
    local lab="$1" image="labkit-lab-$1" cid
    [ -f "labs/$lab/Dockerfile" ] || { echo "no labs/$lab/Dockerfile"; exit 1; }
    say "lab '$lab': docker build"
    docker build --platform linux/386 -t "$image" \
        --build-arg BASE_IMAGE="$BASE_IMAGE" "labs/$lab/"

    say "lab '$lab': export rootfs"
    mkdir -p "build/$lab"
    cid=$(docker create --platform linux/386 "$image")
    docker export "$cid" -o "build/$lab/rootfs.tar"
    docker rm "$cid" >/dev/null

    say "lab '$lab': pack + snapshot (in toolchain)"
    in_toolchain labkit-lab "$lab"
}

all_labs() { for d in labs/*/Dockerfile; do basename "$(dirname "$d")"; done; }

cmd="${1:-build}"; shift || true
case "$cmd" in
    build)
        build_toolchain
        build_base
        # Lab names become Docker tags (no spaces), so splitting is safe here.
        # shellcheck disable=SC2046
        [ $# -gt 0 ] || set -- $(all_labs)
        for lab in "$@"; do build_lab "$lab"; done
        say "site"
        in_toolchain labkit-site
        say "done: ./labkit.sh serve   then open http://localhost:8000/"
        ;;
    run)
        lab="${1:?usage: ./labkit.sh run LAB 'command'...}"; shift
        in_toolchain node /opt/labkit/bin/labkit-run.mjs --lab "$lab" -- "$@"
        ;;
    check)
        # shellcheck disable=SC2046
        [ $# -gt 0 ] || set -- $(for f in dist/labs/*/lab.json; do basename "$(dirname "$f")"; done)
        failed=0
        for lab in "$@"; do
            say "check '$lab'"
            # $((6*7)) proves the shell ran the command (the echo of the typed
            # command contains the expression, not the answer).
            # shellcheck disable=SC2016
            in_toolchain node /opt/labkit/bin/labkit-run.mjs --lab "$lab" --expect 'labkit-check-42' \
                -- 'echo labkit-check-$((6*7))' || failed=1
        done
        [ "$failed" = 0 ] && say "all labs passed" || { say "some labs FAILED"; exit 1; }
        ;;
    steps)
        # Guided steps change often while writing a lab; recompiling them doesn't
        # need a new snapshot. Then walk them headlessly with their try: lines.
        lab="${1:?usage: ./labkit.sh steps LAB}"
        [ -f "labs/$lab/steps.md" ] || { echo "labs/$lab has no steps.md"; exit 1; }
        [ -f "dist/labs/$lab/lab.json" ] || { echo "build the lab first: ./labkit.sh build $lab"; exit 1; }
        say "steps '$lab': compile"
        in_toolchain sh -c 'node /work/toolchain/bin/labkit-steps.mjs "labs/$1/steps.md" "dist/labs/$1/steps.json" &&
            node -e "const f=process.argv[1], j=require(f); j.steps=\"steps.json\";
                     require(\"fs\").writeFileSync(f, JSON.stringify(j, null, 2))" "/work/dist/labs/$1/lab.json" &&
            cp -r /work/site/. /work/dist/' _ "$lab"
        say "steps '$lab': test"
        in_toolchain node /work/toolchain/bin/labkit-run.mjs --lab "$lab" --steps
        ;;
    serve)
        port="${1:-8000}"
        say "serving dist/ on http://localhost:$port/ (Ctrl+C to stop)"
        docker run --rm -it -p "$port:$port" -v "$PWD/dist:/srv:ro" -w /srv \
            "$TOOLCHAIN_IMAGE" python3 -m http.server "$port"
        ;;
    shell)
        TTY_FLAGS=-it in_toolchain bash
        ;;
    clean)
        rm -rf build dist
        ;;
    *)
        sed -n '2,12p' "$0"; exit 1
        ;;
esac
