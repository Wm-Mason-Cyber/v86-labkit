# Lab: Python in the terminal

For students who've written Python in IDLE or an online editor but never run
it from a terminal. The lab maps IDLE's pieces onto terminal tools, then goes
past what IDLE shows: tracebacks and line numbers, arguments, standard input,
`#!` lines and `chmod +x`. Offline.

## Accounts

| Machine | User | Password | sudo? |
| --- | --- | --- | --- |
| `pylab` | `student` | `studentpass` | no |

## What's installed

- Python 3.11 (Debian 12's `python3`); `python` also works (`python-is-python3`)
- `nano` with Python-friendly settings in `~/.nanorc`: line numbers, 4-space
  indents with spaces, auto-indent
- Starter programs in the student's home: `hello.py`, `buggy.py`, `args.py`,
  `shout.py`, `guess.py`
- No IDLE (it needs a graphical desktop), no `pip` (no network in this lab)

## IDLE, translated

| IDLE | Terminal | Notes |
| --- | --- | --- |
| Shell window (`>>>`) | `python3` | Same interactive interpreter. `exit()` or Ctrl+D leaves |
| Editor window | `nano file.py` | Ctrl+O saves, Ctrl+X exits |
| Run > Run Module (F5) | `python3 file.py` | Output and errors appear in the terminal |
| Click the error to jump to it | `nano +6 file.py` | Opens at line 6 |
| Shell > Restart Shell | `exit()`, then `python3` again | |
| (no equivalent) | `python3 file.py ARGS`, `cmd \| python3 file.py`, `./file.py` | What the terminal adds |

## What the student does

`files/home/README.txt` (they `cat README.txt`) walks through seven parts:
the `>>>` shell, running a file, writing `greet.py` in nano, fixing
`buggy.py` from its traceback, arguments (`args.py`) and standard input
(`shout.py`), making `hello.py` executable with a `#!` line, and a guessing game.

`buggy.py` fails on line 6 with `TypeError: can only concatenate str (not "int")
to str`. Fixes: `str(age + 1)` or an f-string.

## Discussion points

- REPL vs program: what persists, and where (`ls` after Part 3).
- Reading a traceback bottom-up: the last line is *what*, the `File ... line N`
  line is *where*.
- `./hello.py` needs both the `#!` line and the execute bit, and `./` because
  the current directory isn't on `PATH`. Ties back to permissions in `hello`.
- Ctrl+C in `guess.py` raises `KeyboardInterrupt`; Ctrl+D at an `input()`
  raises `EOFError`. Both are signals/streams, not Python features.

## Extending

- More starter files: drop them in `files/home/`.
- `pip`/virtual environments need the internet over HTTPS, which the `fetch`
  backend can't do from inside the guest. A `wisp` lab could; not set up here.

## Files

- `Dockerfile`: installs Python, copies the starter files
- `lab.env`: hostname `pylab`, `NETWORK=none`
- `motd.txt`: the IDLE-to-terminal cheat sheet shown when the lab opens
- `files/home/`: `README.txt`, `.nanorc`, starter programs
