# Decisions

Short records of choices that shape every lab, so they stay consistent.
Newest last. Each one says what was decided, why, and what would change it.

---

## 1. Engine: stock v86, pinned

**Decision.** Use upstream v86 unmodified, pinned in `config.env`
(`0.5.476` = commit `9457e7a`). Default to upstream's npm build;
`ENGINE=source` compiles the same commit.

**Why.** No fork to maintain; upstream already ships the 9p, snapshot and
networking pieces we need. Workarounds for v86 quirks live in our page/scripts,
each with a comment saying which quirk it handles.

---

## 2. Site: static files only

**Decision.** The built site (`dist/`) is plain files: no backend, no Node at
runtime. Node is used only at build time, inside the toolchain container.

**Why.** Hostable on GitHub Pages or any simple school server.

---

## 3. Default distro: Debian 12 (bookworm, i386). Next: Alpine.

**Decision.** General labs use Debian 12. Labs that are *about* a specific
distro (e.g. a package-manager lab) bring their own.

**Why.**
- v86 emulates a 32-bit PC. Debian 12 is the **last Debian with a 32-bit
  kernel**; Debian 13 dropped it.
- GNU coreutils, bash, `man` pages and the coloured prompt match what students
  meet later (Ubuntu, Kali). Students shouldn't notice the distro.
- Labs are frozen snapshots, so a fixed release is fine.

**Next in line.** Alpine (still ships 32-bit x86; upstream v86 has an Alpine
recipe) for `apk` and "how distros differ". Its busybox tools differ visibly from
GNU, so it isn't a drop-in for general labs. Fedora/`dnf` has no 32-bit kernel
(gone since Fedora 31). AlmaLinux Kitten's i686 userland on our kernel might
work. NetBSD is worth a look later (different kernel, so its own pipeline).

---

## 4. Networking: `fetch` is the default; static addresses; keep the MAC

**Decision.**
- Labs are offline unless `NETWORK=` says otherwise. Networked labs default to
  `fetch` (the browser makes the HTTP requests).
- Guests on v86's virtual router (`fetch`, `wisp`) get a **static** address,
  `192.168.86.100/24`, gateway/DNS `192.168.86.1`. Only `relay` uses DHCP.
- The page restores with `preserve_mac_from_state_image` (`relay`:
  `mac_address_translation`).

**Why.**
- `fetch` needs no proxy server and looks like ordinary web traffic, so it's
  the most likely to work at schools, and it's the only mode where the page
  can filter and answer requests itself (see 6).
- v86's DHCP offer omits a lease time, which systemd-networkd ignores. Static
  addressing avoids DHCP entirely and makes the snapshot deterministic.
- v86 gives the network card a new random MAC on every restore, but the guest
  kernel keeps the snapshot's MAC, so all replies would be dropped.
- Unprivileged `ping` needs `net.ipv4.ping_group_range` (set in the base image).
  Debian's ping installs without setuid/capabilities when `docker build` already
  has that setting on, and file capabilities wouldn't survive 9p packing anyway.

---

## 5. Extra machines are namespaces, not extra VMs

**Decision.** When a lab needs more than one computer (SSH, lateral movement,
client/server), add **lab machines** with `lab-machine add NAME --ip 10.20.0.N`.
Each is a set of Linux namespaces inside the one v86 guest: own hostname (UTS),
process list (PID), filesystem view (mount: private `/etc`, `/home`, `/root`,
`/var`; shared read-only `/usr`) and network stack (netns on bridge `labnet0`,
`10.20.0.0/24`; the main box is `10.20.0.1`).

**Why.**
- One VM's worth of RAM and CPU. Two real v86 VMs per tab is too heavy for 4 GB
  Chromebooks.
- One snapshot, so instant start and Reset work as for any lab.
- Separate user lists and SSH host keys make `ssh sam@server` behave like
  the real thing.
- The lab network isn't routed anywhere, so machines can't reach the internet.

**Trade-offs.** Same kernel and programs on every machine (can't mix distros
across machines). A curious student can find `/machines` on the main box.

**Alternative kept in reserve.** v86's `inbrowser` network adapter can connect
two real VMs in one page (BroadcastChannel). Revisit if a lab needs different
OSes per machine.

**Conventions.** Machine names: lowercase, ≤12 chars. Addresses: `10.20.0.10`
upward. Every lab README lists every machine, address, user and password.

---

## 6. Allowlists are scoping, not containment

**Decision.** A networked lab may list the sites it's allowed to reach. With
`fetch`, the page answers anything else with an HTTP 403 "out of bounds for this
lab" page. Labs with an allowlist can't be switched to `wisp` or `relay`, which
the page can't filter.

**Why.** Keeps a lab focused and closes the obvious exits. It runs in the
student's browser, which already has the internet, so it's not a security
boundary and isn't presented as one.

---

## 7. Accounts follow `<name>pass`

**Decision.** Lab accounts use the password `<name>pass` (`ta:tapass`)
unless a lab needs otherwise. `add-lab-user` and `lab-machine user` apply it.

**Why.** Predictable for teachers and students, and the predictability is
itself a security lesson. Explained to students in `labs/hello/README.md`.

---

## 8. Every lab has a hostname, a welcome, and two guides

**Decision.** Each lab sets `LAB_HOSTNAME`, has a `motd.txt`, a teacher guide
(`README.md`: accounts, setup, discussion) and student instructions
(`files/home/README.txt`, readable in the terminal). See `docs/LAB-AUTHORING.md`.

---

## 9. Publish from GitHub Actions; the site looks like a terminal

**Decision.** `.github/workflows/pages.yml` builds every lab on GitHub's x86_64
runners, runs `./labkit.sh check`, and deploys `dist/` to GitHub Pages when a
release is published (a full build takes 15+ minutes). Pull requests and pushes
to `main` get a one-minute lint (`checks.yml`), which main's branch protection
requires. The page uses the Dracula palette and terminal idioms (powerline
prompt, `ls` output, `#` comments) with device fonts only.

**Why.** Teachers push a lab and get a public URL without running Docker
themselves. The terminal styling teaches the look of a shell before the lab
even opens, and needs nothing from a CDN.

---

## 10. Terminal-friendly sites are fixed per site, in the URL

**Decision.** Sites that choose text vs HTML by `User-Agent` (wttr.in) get a
per-site URL rewrite in `site/fetch-hooks.js` (`TERMINAL_HINTS`), e.g. wttr.in's
`A` option, which forces terminal output (on every wttr.in URL, including
`?format=`, which is also HTML-wrapped for browsers).

Related: the page decodes guest output with a streaming `TextDecoder` and writes
whole characters to xterm.js, because xterm.js 5.5 drops characters such as
`‘ ’ ―` (UTF-8 `E2 80 xx`) when fed one byte at a time.

**Why.** With `fetch`, the browser makes the request, and browsers don't let a
page set `User-Agent`. Asking the site for its terminal version in the URL is
the only reliable way without running a proxy.

---

## 11. Guided steps follow the shell, not the screen

**Decision.** Every interactive bash in a lab (`/etc/bash.bashrc` sources
`/etc/labkit-hook.bash`) writes two invisible OSC 777 sequences per command:
`run` (the command line, from history) and `prompt` (exit status, user, host,
folder, home). The page reads them from the serial stream it already has, and
`site/steps.js` checks the current step's rules: the command, its output, where
the student is, or a file read directly through v86's 9p filesystem
(`emulator.read_file`). Steps come from `labs/NAME/steps.md`, compiled to
`steps.json` at build time. Only the current step is checked.
`./labkit.sh steps NAME` walks the steps headlessly with each step's `try:`
lines, using the same `steps.js`.

**Why.** The page sees only bytes. Scraping prompts and keystrokes from the
screen would break on every `PS1`, editor and line edit; the shell itself knows
exactly what ran, where, as whom and how it ended. The hook lives in
`bash.bashrc`, so it also reports after `su`, in nested shells, and on lab
machines reached by `ssh` (they copy `/etc`), which is what makes "this step
happens on `server`" nudges possible. Checking only the current step keeps a
practice step that repeats an earlier command from skipping ahead by itself.

**Costs and limits.**
- The hook runs `sync` at every prompt: the guest mounts its root with
  `cache=loose`, and without it new files stay invisible to `read_file` for up
  to ~30 s. About 0.1 s per command in total, with the base64 encoding.
- It owns `PROMPT_COMMAND` and the `DEBUG` trap. A lab about either should
  leave guided steps out (or not source the hook for that user).
- Nothing reports from inside a full-screen program (`nano`, `less`, the
  `python3` REPL); the panel shows a tip on how to leave it instead.
- Progress, not proof: a student can print the same sequences. It isn't grading.

---

## 12. Students type commands; the terminal copies like a terminal

**Decision.** The guided-steps panel can't be selected or copied from;
reaching for a command there shows "type it in yourself" and returns focus to
the terminal. In the terminal itself, Ctrl+Shift+C copies and Ctrl+Shift+V
pastes (Ctrl+C stays "stop the program"), with a toast on every copy and
reminders when someone reaches for Ctrl+C or Ctrl+V. The `hello` lab
introduces these rules; every lab lists them under **keys**.

**Why.** Typing a command is the practice; pasting it skips the part that
sticks. Copying *out* of the terminal (an error message, a flag) is a
legitimate skill, so the terminal behaves like Ghostty or GNOME Terminal
rather than the browser, whose Ctrl+Shift+C opens the developer tools.
Rules that apply everywhere are taught once and then kept out of the way.
