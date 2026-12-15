# Lab: Hello, terminal

A first look around a real Linux machine: where am I, what's here, what's
hidden, and why some doors only open with `sudo`. Offline (no network).

## Accounts

| User | Password | sudo? | Notes |
| --- | --- | --- | --- |
| `student` | `studentpass` | no | Logged in automatically when the lab opens |
| `ta` | `tapass` | **yes** | Reach it with `su - ta` |
| `root` | (locked) | n/a | No direct root login; use `sudo` as `ta` |

### About these passwords

Every account in these labs uses the same **expected pattern**:
`<username>:<username>pass` (`ta:tapass`, `sam:sampass`, `sarah:sarahpass`).

**This is deliberately bad practice.** Guessable, patterned passwords are exactly
what real attackers try first. We use them here on purpose so that:

- students (and teachers) can move between accounts without a password sheet, and
- the pattern is itself a lesson: once you know one password, you can guess the
  rest. Ask students how long it would take an attacker to try `<name>pass` for
  every user listed in `/etc/passwd`.

Nothing here leaves the browser tab, and every lab resets to the same snapshot
on reload, so a weak password in a lab can't hurt anything. **Never** reuse this
pattern on a real system.

## Copy and paste

The welcome text introduces the terminal's keys, worth saying out loud on day
one: **Ctrl+Shift+C** copies, **Ctrl+Shift+V** pastes, and **Ctrl+C** stops a
running program (it never copies in a terminal). The page shows a reminder
whenever a student reaches for Ctrl+C or Ctrl+V, and the **keys** button (top
right) lists them in every lab.

## What the student does

1. `pwd`, `ls`, then `ls -a` to find `.hidden_note`.
2. `cat .hidden_note`, which points them at the `ta` account.
3. Try `ls /srv/vault` as `student`: *Permission denied*.
4. `su - ta` (password `tapass`), then `sudo cat /srv/vault/flag.txt`.

Good discussion points: why `ta` still needs `sudo` (the vault is `root`-only,
mode `700`), and what `id` shows for each account (`ta` is in group `sudo`).

## Files

- `Dockerfile`: accounts, starter files, the vault
- `lab.env`: title, hostname (`hello`), RAM, terminal size, `NETWORK=none`
- `motd.txt`: welcome text shown above the prompt when the lab opens
- `files/home/`: copied into `/home/student/`
