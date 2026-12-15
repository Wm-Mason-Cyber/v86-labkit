# v86 labkit

Real Debian (real kernel, real `sudo`, real permissions) running **in the browser**,
built from ordinary Dockerfiles and served as a **static site**. Every page load
restores the same snapshot, so each student starts from a clean copy of the lab.

The only thing you need installed is **Docker** (Linux x86_64 host).

```sh
./labkit.sh build          # toolchain + base image + every lab in labs/, then the site
./labkit.sh serve          # http://localhost:8000/
./labkit.sh run hello 'whoami' 'ls -la' 'sudo -n true || echo no sudo'   # try commands headlessly
./labkit.sh check          # smoke test: every built lab restores and runs a command
```

The first build downloads Debian packages and boots each lab once to snapshot it;
expect several minutes. Later builds reuse Docker's cache.

## The pipeline

```
labs/hello/Dockerfile ─┐
                       │ 1  docker build (FROM labkit-base, i386 Debian + kernel)
                       │ 2  docker export ──> build/hello/rootfs.tar
                       ▼
          toolchain container (pinned v86 + Python + Node)
                       │ 3  fixup         /etc/hosts, hostname, network config, motd, terminal size
                       │ 4  fs2json.py    ──> build/hello/fs.json      (stock v86 tool)
                       │ 5  copy-to-sha256 ─> dist/flat/<sha>.bin.zst  (stock v86 tool, shared by all labs)
                       │ 6  boot headless until the shell is ready, save_state()
                       ▼                  ──> dist/labs/hello/state.bin.zst
                 dist/  (static: index.html, engine/, vendor/xterm/, flat/, labs/)
```

In the browser, `index.html?lab=hello` loads `engine/libv86.js`, restores the
snapshot (about a second), and fetches guest files from `flat/` only when the
student touches them.

| Path | What it is |
| --- | --- |
| `config.env` | Pinned versions: v86 `0.5.476` (= commit `9457e7a`), xterm.js, Debian release |
| `toolchain/` | Build-time container. `ENGINE=npm` (default) uses upstream's prebuilt release; `ENGINE=source ./labkit.sh build` compiles the same commit with Rust + clang + Closure |
| `images/base/` | i386 Debian: kernel, 9p-root initramfs hook (from upstream), autologin as `student` on the serial console, `man` pages, trimmed kernel modules |
| `labs/<name>/` | One lab: a `Dockerfile` (users, sudo, files) and `lab.env` (title, RAM, terminal size) |
| `site/` | The player page (`index.html`: lab list, terminal, Reset) and `fetch-hooks.js` (allowlist, terminal-friendly URLs). No build step, no CDN |
| `docs/` | `LAB-AUTHORING.md`, `DECISIONS.md` |
| `.github/workflows/` | `checks.yml` (quick lint on PRs) and `pages.yml` (build and publish on releases) |
| `build/`, `dist/` | Outputs (git-ignored). Publish `dist/` |

## Writing a lab

Copy `labs/hello`. A lab folder holds:

| File | Purpose |
| --- | --- |
| `Dockerfile` | Accounts, files, permissions: ordinary Dockerfile work on top of the base |
| `lab.env` | Title, **hostname**, RAM, terminal size, network |
| `motd.txt` | Welcome text shown above the prompt when the lab opens (also `/etc/motd`) |
| `README.md` | Notes for teachers: accounts, steps, discussion points |
| `files/` | Whatever the Dockerfile copies in |

```dockerfile
ARG BASE_IMAGE=labkit-base
FROM ${BASE_IMAGE}
RUN add-lab-user ta --sudo && add-lab-user sam && add-lab-user sarah
COPY --chown=student:student files/home/ /home/student/
```

`add-lab-user NAME [--sudo] [--groups g1,g2] [--password PW]` comes with the
base image. The student is auto-logged-in as `student` (no sudo). Root is locked.

**Give every lab its own hostname** (`LAB_HOSTNAME=` in `lab.env`; it defaults
to the lab's folder name). It shows in the prompt (`student@netlab:~$`), and
once labs involve more than one machine it's how students tell them apart.

**Password convention:** accounts with an expected password use
`<name>:<name>pass` (`student:studentpass`, `ta:tapass`, `sam:sampass`), and
`add-lab-user` applies it automatically. This is
deliberately weak; it's a cybersecurity class, and a predictable pattern is
part of the lesson. See `labs/hello/README.md` for how to explain it to students.

Each lab gets a `README.md` for teachers (accounts, steps, discussion points).

### Labs included

| Lab | Network | What it shows |
| --- | --- | --- |
| `hello` | offline | `ls -a`, hidden files, `su`, `sudo`, permissions |
| `network` | `fetch` (allowlisted) | `ip`, DNS, `ping`, `curl`, downloads, out-of-bounds sites, and `net-check` to test a school's network |
| `ssh` | offline | A second machine, `server`: `ssh`, `scp`, host keys, `sudo` on a remote box |
| `python` | offline | Python without IDLE: the `>>>` shell, `nano`, running files, tracebacks, arguments, `#!` |

**More docs:** `docs/LAB-AUTHORING.md` (how to write a lab, `lab.env`
reference, extra machines) and `docs/DECISIONS.md` (why things are the way
they are).

## Network access

Each lab sets `NETWORK=` in its `lab.env`:

| Value | Meaning |
| --- | --- |
| `none` (default) | Offline. Students can't turn it on. |
| `fetch` | Plain HTTP through the browser's own `fetch()`. No proxy server needed, so it's the most likely to work behind school filters. Target sites must allow CORS. No HTTPS from inside the guest. |
| `wisp` | Real TCP (HTTPS, git…) through a public WISP WebSocket server. |
| `relay` | Raw ethernet through copy.sh's public WebSocket relay (throttled). |
| a URL | Your own server: `wss://…`, `wisps://…`, or `fetch:https://your-cors-proxy/?url=` |

`fetch` and `wisp` both talk to a small router that v86 emulates in JavaScript
(DHCP, DNS, ARP, ping). Its addresses are fixed, so labkit gives the guest a
**static** address (`192.168.86.100`, gateway and DNS `192.168.86.1`) and nothing
waits for DHCP. `relay` is a real network with its own DHCP server, so those
labs use DHCP.

A teacher can switch backends for one page load with `?lab=NAME&net=...`, for
example `&net=fetch` when a school blocks WebSockets. Switching works within a
family (`fetch` ⇄ `wisp`, or between relays); `&net=none` always works.
Offline labs ignore `?net=`. The page header shows the current mode.

**Allowlist (`fetch` only).** `ALLOW="wttr.in raw.githubusercontent.com/you/ *.debian.org"`
in `lab.env` limits where a lab can go; anything else gets an HTTP 403 "out of
bounds for this lab" page. It keeps a lab on topic; it isn't a security
boundary (the student's browser already has the internet).
Open the `network` lab and run `net-check` to see which layers a network allows.

## Hosting

`dist/` is plain files. Any static host works: GitHub Pages, an internal web
server, or `python3 -m http.server`. Each file is small; the whole site grows
with the number of distinct files across labs, since identical files are stored once.

### GitHub Pages: publish by making a release

Two workflows in `.github/workflows/`:

| Workflow | Runs on | Takes | Does |
| --- | --- | --- | --- |
| `checks.yml` | every pull request and push to `main` | ~1 min | shellcheck, JS/Python syntax, `lab.env` parsing, actionlint |
| `pages.yml` | a **published release** (or "Run workflow" by hand) | 15+ min | `./labkit.sh build`, `./labkit.sh check`, size check, deploy to Pages |

One-time setup:

1. **Settings > Pages > Build and deployment > Source: GitHub Actions.**
2. **Settings > Environments > github-pages > Deployment branches and tags >
   Add deployment branch or tag rule**: Ref type **Tag**, pattern `v*`.
   (By default `github-pages` only accepts deployments from `main`; without this
   rule a release's deploy job fails with "Tag ... is not allowed to deploy to
   github-pages due to environment protection rules".)

To publish: **Releases > Draft a new release**, create a tag like `v1.0.0` on
`main`, **Publish release**. The site's footer shows the release and commit it
was built from. Keep `labkit.sh` and `toolchain/bin/*` executable (git records it).

### Protecting `main`

**Settings > Rules > Rulesets > New ruleset > New branch ruleset**:

- Name: `protect main`; Enforcement status: **Active**
- Target branches: **Include default branch**
- Rules:
  - **Restrict deletions** and **Block force pushes** (on by default)
  - **Require a pull request before merging** (with 1 required approval if you
    have collaborators; 0 lets you merge your own PRs)
  - **Require status checks to pass**: add **`lint`** (from `checks.yml`; it
    shows up in the list after the workflow has run once)
- Bypass list: add **Repository admin** if you want to be able to push
  directly in a pinch.

## The site

The player page (`site/index.html`) is styled as a terminal using the
[Dracula](https://draculatheme.com) palette, the same colours as the lab
terminal: an agnoster-style powerline prompt at the top, the lab list as
`ls labs/` output, and the footer as shell comments. Fonts come from the
device (no web-font downloads to get blocked). The footer message is marked
`EDIT` in the HTML.

**Copy and paste** work like a desktop terminal: **Ctrl+Shift+C** copies the
mouse selection (instead of opening the browser's developer tools) and
**Ctrl+Shift+V** pastes; **Ctrl+C** stays "stop the program". Each copy shows
a small "Copied to clipboard" toast, and the toast also explains when someone
presses Ctrl+C on a selection or Ctrl+V to paste. The **keys** button in the
header lists these; the `hello` lab's welcome introduces them.

## Good to know

- **Snapshots must be restored with the same RAM and VGA sizes** they were made
  with. labkit records both in `lab.json` and the page reads them from there.
- **The guest clock** starts at snapshot time on every load.
- **Terminal size** is fixed per lab (`COLS`/`ROWS` in `lab.env`). A serial
  line can't report resizes, so the guest runs `stty` to match the page. On
  small screens the page shrinks the font (down to 7px) so it still fits.
- **Networked labs** use a static address, and the page keeps the snapshot's
  network-card MAC (v86 would otherwise pick a new one the guest doesn't know),
  so the network works the moment the page loads.
- **Chromebooks:** Chrome OS takes `Ctrl+W` (close tab) before the page sees it,
  which breaks `nano`'s search and bash's delete-word. Installing the page as an
  app or opening it full screen avoids this (see Next steps).
- **Troubleshooting `FROM labkit-base` pulling from Docker Hub:** your buildx
  builder uses the `docker-container` driver, which can't see local images.
  Run `docker buildx use default`.
- **Build fails at the base image with "Temporary failure resolving
  'deb.debian.org'":** 32-bit containers have no network. Docker 29.4.2 has a
  bug that causes this (fixed in 29.4.3); `labkit.sh` checks for it before
  building. The GitHub workflow runs on `ubuntu-24.04` for the same reason.
- **Apple Silicon / ARM hosts** need x86 emulation (binfmt/qemu) to build the
  i386 images; it works but is slow. An x86_64 Linux box or CI runner is easiest.

## Next steps (not built yet)

1. "X-ray" overlays: the guest emits OSC 777 JSON (cwd, directory listing, "now in nano"), and the page renders a live file tree and a `nano` key guide.
2. PWA manifest and service worker: offline use and `Ctrl+W` going to the terminal on Chromebooks.
3. Port the terminal-navigation mystery as a lab, plus `labkit run`-based checks for student progress.
