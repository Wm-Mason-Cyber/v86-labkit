# Writing a lab

A lab is a folder in `labs/`. Copy the closest existing one (`hello` for a
single machine, `python` for a tool-focused lab, `network` for internet
access, `ssh` for several machines),
rename it, and edit. `./labkit.sh build NAME` builds just that lab.

Or let Claude Code draft it: the `make-lab` skill (`.claude/skills/make-lab/`)
turns an idea or a video transcript into a lab that follows this guide. See
"Make a lab with Claude" in the top-level README.

## Folder layout

```
labs/NAME/
  Dockerfile           what's on the machine(s): accounts, files, permissions
  lab.env              title, hostname, network, RAM, terminal size
  motd.txt             welcome text above the prompt when the lab opens
  README.md            TEACHER guide: machines, accounts, steps, discussion, setup notes
  files/home/README.txt  STUDENT instructions (they `cat README.txt` in the terminal)
  files/...            anything else the Dockerfile copies in
```

## Checklist

- [ ] **Hostname** set in `lab.env` (`LAB_HOSTNAME=`), meaningful to the story
      (`workstation`, `netlab`), not just `lab`.
- [ ] **Accounts** via helpers, following `<name>pass` unless the lab needs otherwise:
      `RUN add-lab-user ta --sudo` (main box) / `RUN lab-machine user server sam` (other machines).
- [ ] **Network** decided: `NETWORK=none` unless the lab needs the internet; then `fetch`
      and, if it should stay on topic, an `ALLOW=` list.
- [ ] **Welcome** (`motd.txt`): one or two lines of context, then where to start.
- [ ] **Student instructions** (`files/home/README.txt`): numbered steps + questions.
- [ ] **Teacher guide** (`README.md`): table of every machine/address/user/password,
      what students do, discussion points, and how anything unusual is set up.
- [ ] Smoke test: `./labkit.sh check NAME`, then try the steps with `./labkit.sh run NAME 'command' ...`

## `lab.env`

| Setting | Default | Notes |
| --- | --- | --- |
| `TITLE` | folder name | Shown in the page header and lab list |
| `DESCRIPTION` | | Lab list subtitle |
| `LAB_HOSTNAME` | folder name | Letters, digits, hyphens |
| `NETWORK` | `none` | `none`, `fetch`, `wisp`, `relay`, or a URL (top-level README) |
| `ALLOW` | (everything) | `fetch` only. Space-separated sites the lab may reach, see below |
| `MEMORY_MB` | `256` | Keep ≤ 256 for 4 GB Chromebooks |
| `COLS` / `ROWS` | `100` / `30` | Terminal size; the page shrinks the font to fit. Up to ~125 columns still fits a 1366-px Chromebook screen at full size |

### `ALLOW` patterns

```sh
ALLOW="wttr.in raw.githubusercontent.com/Wm-Mason-Cyber/ *.debian.org"
```

- `host`: that host, any path
- `*.example.org`: any subdomain (and `example.org` itself)
- `host/path/`: only URLs under that path

Anything else gets an HTTP 403 page saying it's out of bounds for this lab.
Remember this is scoping, not security (docs/DECISIONS.md #6).

## Extra machines (namespaces)

Use these when the lesson needs "another computer" (SSH, client/server, pivoting).
Each machine is Linux namespaces inside the one VM: its own hostname, users,
home directories, process list and IP on the private lab network
`10.20.0.0/24` (the main box is `10.20.0.1`). Why: docs/DECISIONS.md #5.

```dockerfile
# 1. Install any service software FIRST (machines copy /etc when added)
RUN apt-get update && apt-get install -y --no-install-recommends openssh-server \
    && rm -rf /var/lib/apt/lists/* && systemctl disable ssh

# 2. Add machines and their users
RUN lab-machine add server --ip 10.20.0.10 \
    && lab-machine user server sam \
    && lab-machine user server sarah --sudo

# 3. Files on a machine live under /machines/NAME/ (set owners with lab-machine own)
COPY files/server/sam/ /machines/server/home/sam/
RUN lab-machine own server sam /home/sam

# 4. Optional: more services at startup (default starts sshd if installed)
RUN echo '/usr/sbin/some-daemon --background' >> /machines/server/etc/lab-machine.rc
```

| Command | Does |
| --- | --- |
| `lab-machine add NAME --ip 10.20.0.N` | Create the machine (name: lowercase, ≤12 chars), start it at boot |
| `lab-machine user NAME USER [--sudo] [--groups g] [--password PW]` | Account on that machine only |
| `lab-machine own NAME USER PATH...` | `chown -R` paths inside the machine to its user |
| `lab-machine list` | (in the running lab, as root) machines and addresses |

Conventions: addresses from `10.20.0.10` upward; names everyone can say aloud
(`server`, `web`, `db`, `fileshare`); list every machine in the teacher guide.
Lab machines have no internet access by design.
