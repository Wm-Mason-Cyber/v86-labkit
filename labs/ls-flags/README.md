# Lab: ls flags

For students who know `ls` and `cd` but not what `ls` can tell them. Each
Part asks a question plain `ls` can't answer (what's hidden, who owns it,
what's biggest, what's newest) and introduces the flag that does, with a
guided step and then two or three practice questions on other folders.
Ends with a challenge that needs several flags together. Offline. About
30 minutes.

Story: the student has inherited the files of Sam, president of the
robotics club, and has to make sense of them.

## Accounts

| Machine | User | Password | sudo? | Notes |
| --- | --- | --- | --- | --- |
| `filelab` | `student` | `studentpass` | no | Logged in automatically |
| `filelab` | `sam` | `sampass` | no | Owns files in `/srv/shared` and `~/case`; nobody needs to log in |
| `filelab` | `sarah` | `sarahpass` | no | Same |

## What's on the machine

| Place | For | What's there |
| --- | --- | --- |
| `~/downloads/` | `-h`, `-t`, `-r`, `-S` | 11 files with different sizes and dates, plus hidden `.download-history` |
| `~/club/` | `-a`, `-t` | `agenda.txt`, `members.txt`, hidden `.minutes` (code word) and `.budget` (most recently changed) |
| `~/projects/` | `-R`, `-d` | Nested folders; deepest file is `robot/code/sensors/calibration.txt`; hidden folder `.archive/` |
| `/srv/shared/` | `-l` | Files owned by `sam`, `sarah` and `student` with different permissions |
| `~/case/` | Challenge | Hidden notes, decoys, and files owned by `sam` and `sarah` |

Sizes are made with `truncate` (empty, so they cost nothing to host), and
dates are set relative to when the lab was built (`make-world`). The lab's
clock starts at the build time on every load, so "1 hour ago" stays 1 hour
ago. If the lab is rebuilt from Docker's cache, the dates can be older than
written here, but their **order** never changes, and every answer below
depends only on order.

## Answers

**Part 1.** 4: 11 files in `downloads`. 5: 2 files in `club` (`agenda.txt`, `members.txt`).

**Part 2.** 7: `.budget` and `.minutes`; the code word is **SPROCKET**
(`cat club/.minutes`). 8: yes, `.download-history`. 9: `ls -a projects`
shows `.archive`, which holds `old-ideas.txt`.

**Part 3.** 11: `report.txt` is `sam`'s, `grades.csv` is `sarah`'s.
12: `grades.csv` (`-rw-------`); `cat` gives *Permission denied*.
(`scores.txt` is `-rw-r-----`: sam and his group, not student.)
13: `schedule.txt`: owned by `student` with `rw-`. (`/srv/shared` itself is
`root`'s, so students can change that file but can't create or delete files
there: a good extension question.)

**Part 4.** 15: `setup-tool.deb` is **4.2M**. 16: `IMG_2041.jpg` (2.1M) and
`IMG_2042.jpg` (1.4M); `IMG_2043.jpg` is 860K. 17: `poster.png` is **1.3M**
(1240 KiB; `ls -h` rounds up).

**Part 5.** 20: newest `notes.txt`, oldest `todo.txt`. 21: the final
(`essay-final.docx`, a day after the draft). 22: `.budget`, which only shows
with `ls -lat club` (or `-latr`). Plain `ls -lt club` says `agenda.txt`,
which is the trap. With `-a`, the `.` and `..` folders may list
first; they're the folder itself and its parent, not files (`-A` leaves them out).

**Part 6.** 24: biggest `setup-tool.deb`; smallest `notes.txt` or `todo.txt`
(text files, under 100 bytes). 25: `ls -lSr downloads` (`-r` reverses any sort).

**Part 7.** 28: `projects/robot/code/sensors/calibration.txt`, value **742**.
29: no; `ls -R` skips hidden folders too. `ls -aR projects` (or `-AR`) shows it.

**Part 8.** 32: `ls -lat club` (any order of the letters, e.g. `ls -alt`).
33: `ls -lhS /srv/shared`.

**Challenge.** `ls -lat ~/case` (or `-la` then read dates): the newest
**hidden** file is `.note-b` → `Piece 1 of 2:  FLAG{flags_`. The newest file
overall, `latest.txt`, is a decoy. `ls -lS ~/case`: the biggest file,
`evidence-7.txt`, is `sarah`'s (decoy); the biggest of `sam`'s is
`evidence-3.txt`, whose last line is `Piece 2 of 2:  are_your_friends}`.
Flag: **`FLAG{flags_are_your_friends}`**.

**Questions.** Dot files are usually settings (`.bashrc`, `.nanorc`) that
clutter a listing; hiding is a convention, not security (`-a` shows them,
and `.minutes` was readable). Files older than six months show the **year**
instead of a time (`ls -l ~/projects/.archive`). Sorting: computers are good
at it, people miss things, and it's the same on a folder with 10,000 files.

## Discussion points

- One flag, one question: `-a` *what*, `-l` *details*, `-h` *readable*,
  `-t`/`-S` *order*, `-r` *flip*, `-R` *depth*, `-d` *the folder itself*.
- Flags combine and their order doesn't matter (`-lah` = `-hal`). Some only
  make sense together (`-h` without `-l` does nothing visible).
- Hidden isn't private: compare `.minutes` (hidden, readable) with
  `grades.csv` (visible, unreadable). Permissions protect; dots only tidy.
- `man ls` and `ls --help` list every flag; students won't remember them all,
  and don't need to.

## Files

- `Dockerfile`: adds `sam` and `sarah`, copies the files, runs `make-world`
- `make-world`: sets every size, date, owner and permission the answers depend on
- `lab.env`: hostname `filelab`, `NETWORK=none`
- `motd.txt`: the story and where to start
- `files/home/`: the student's folders and `README.txt` (student instructions)
- `files/shared/`: copied to `/srv/shared`
