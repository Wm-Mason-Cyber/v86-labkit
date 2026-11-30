# Lab: SSH, log in to another machine

Students use `ssh` and `scp` to reach a second computer, `server`, on a private
lab network. Offline: no internet involved.

## Machines and accounts

| Machine | Address | User | Password | sudo? |
| --- | --- | --- | --- | --- |
| `workstation` (student's) | 10.20.0.1 | `student` | `studentpass` | no |
| `server` | 10.20.0.10 | `sam` | `sampass` | no |
| `server` | 10.20.0.10 | `sarah` | `sarahpass` | **yes** |

Passwords follow the class pattern `<name>pass` (see `labs/hello/README.md`).
`student` has no account on `server`, and `sam`/`sarah` have none on
`workstation`: the machines really do have separate user lists.

## What the student does

1. `cat /etc/hosts`, `ping -c 2 server`: the other machine exists.
2. `ssh sam@server`: answer `yes` to the fingerprint question, password `sampass`.
3. `hostname`, `whoami`, `ls`, `cat welcome.txt`: different machine, different files.
4. `exit`, then `scp sam@server:welcome.txt .`
5. `ssh sarah@server`, then `sudo cat /root/flag.txt`

Discussion: host-key fingerprints and `~/.ssh/known_hosts`; why `student` can't
log in to `server`; what `sudo` means on a machine you reached remotely.

## How `server` works (teacher setup notes)

`server` is not a second VM. It's a **lab machine**: Linux namespaces inside the
one v86 guest, the same building blocks containers use. It has its own
hostname, process list, users (`/etc/passwd`), home directories, SSH host keys
and IP address, and shares the workstation's installed programs (read-only
`/usr`). This keeps memory use at one VM's worth, which matters on Chromebooks.
The reasons are recorded in `docs/DECISIONS.md`.

Everything is set up in this lab's `Dockerfile` with the `lab-machine` helper
from the base image:

```dockerfile
RUN apt-get install -y openssh-server && systemctl disable ssh   # before adding machines
RUN lab-machine add server --ip 10.20.0.10 \
    && lab-machine user server sam \
    && lab-machine user server sarah --sudo
COPY files/server/sam/ /machines/server/home/sam/
RUN lab-machine own server sam /home/sam
```

- A machine's files live under `/machines/NAME/` on the workstation (so
  `/machines/server/home/sam` is sam's home on `server`).
- What a machine runs at startup is `/machines/NAME/etc/lab-machine.rc`
  (default: `sshd`). Append lines to start other services.
- More machines: add more `lab-machine add NAME --ip 10.20.0.N` lines. They can
  all reach each other and the workstation, but **nothing outside** (no routing
  or internet from inside lab machines).
- Students can spot the trick if they look (`ls /machines` on the workstation,
  or `mount` inside `server`). That's fine for this lab, and a good conversation
  about containers later.

## Files

- `Dockerfile`: sshd, the `server` machine, its users and files
- `lab.env`: hostname `workstation`, `NETWORK=none`
- `motd.txt`: welcome text shown when the lab opens
- `files/home/README.txt`: the student's steps (on workstation)
- `files/server/`: files placed on `server`
