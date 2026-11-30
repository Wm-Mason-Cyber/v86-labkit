#!/usr/bin/env bash
# labkit: build browser-based Linux labs on v86. The only host requirement is Docker.
#
#   ./labkit.sh build [LAB...]   build toolchain + base, then each lab (default: all in labs/)
#   ./labkit.sh run LAB 'cmd'... restore LAB's snapshot headlessly and run commands
#   ./labkit.sh check [LAB...]   smoke test: each built lab restores and runs a command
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

build_base() {
    say "base image ($BASE_IMAGE, i386 Debian $DEBIAN_SUITE)"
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
