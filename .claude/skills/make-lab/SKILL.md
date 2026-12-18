---
name: make-lab
description: Turn a teacher's idea, lesson goal, or video tutorial transcript into a new labkit lab (labs/NAME/) that students open in the browser. Use when someone wants to make, create, add, draft or design a lab, practice exercise, or follow-along activity for this repo, including "make a lab from this YouTube video/transcript", "I want students to practice X", or a short kernel of an idea like "a lab on ls flags".
---

# Make a labkit lab

You are helping a teacher turn something from their own teaching into a lab:
a folder in `labs/` that becomes a real Debian machine in the student's browser.
Teachers are often not developers. Keep questions short, explain build steps in
plain words, and do the file work yourself.

There are two kinds of input. Work out which one you have:

| Input | Looks like | Mode |
| --- | --- | --- |
| **Idea or goal** | A sentence or paragraph: "the basics of `ls` flags", "students should find files with `find` by size and owner" | **Idea mode**: design a short, focused lab around one goal |
| **Video transcript** | Pasted transcript text, a `.txt`/`.srt`/`.vtt` file, or a YouTube link | **Follow-along mode**: read `references/follow-along.md` now, then continue below |

## 1. Learn the repo (every time)

Read these before designing anything; they are the source of truth and may
have changed since this skill was written:

- `docs/LAB-AUTHORING.md`: folder layout, `lab.env` settings, checklist, extra machines
- The closest existing lab, all of its files: `labs/hello` (single machine,
  permissions), `labs/python` (a tool, starter files), `labs/network`
  (internet), `labs/ssh` (a second machine)
- `README.md` sections "Writing a lab" and "Labs included"

## 2. Ask only what you can't decide

Ask at most a few questions, in one message, and only if the input doesn't
answer them. Good defaults instead of questions:

| Decision | Default |
| --- | --- |
| Audience | High-school students new to the terminal |
| Length | 20 to 40 minutes of student work (idea mode) |
| Network | `NETWORK=none`. Use `fetch` plus an `ALLOW=` list only if the lesson needs the internet |
| Accounts | `student` only; add others (`ta --sudo`, `sam`...) when the lesson is about users, permissions or `sudo` |
| Name | Short, lowercase, letters/digits/hyphens (it becomes a Docker tag and the `?lab=` URL) |
| Hostname | Meaningful to the story (`filelab`, `workstation`, `webbox`), never just `lab` |

Things worth asking about if unclear: what students already know, and whether
there's a "win" they should reach (a flag, a fixed program, a found file).

## 3. Design before building

Write a short plan and show it to the teacher before creating files (skip
the wait only if they said to just build it):

1. **Goal**: one sentence, what students can do afterwards.
2. **Skills**: the discrete commands or ideas, in teaching order. Each skill
   gets an *introduce* step (guided, exact command given) and **two or three
   practice reps** that vary the target (a different file, flag, user or
   directory) so students apply it rather than copy it. Later reps give less
   help: the first says the exact command, the last only says what to find out.
3. **The world**: what's on the machine to make the practice meaningful:
   files with realistic names and contents, a few distractors, deliberate
   permissions, extra users or machines. A good lab has a small story
   (a messy project folder, a server someone left behind, a log to dig through).
4. **Checks**: a question or a findable answer per skill (a word in a file,
   a count, a `FLAG{...}`), so students and the teacher know it worked.
5. **Doesn't fit**: anything the idea or video needs that labkit can't do (see
   limits below) and what you'll do instead.

### What a lab can and can't do

The guest is **32-bit (i386) Debian bookworm** in a browser tab, typically on
a 4 GB Chromebook:

- **Text only.** No desktop, no GUI apps, no browser inside the guest.
  Terminal tools only: `nano`, `vim-tiny`, `less`, `man`, `tree`, `curl` and
  anything else `apt` can install for i386.
- **Already installed in the base:** coreutils, findutils, grep, sed, tar,
  gzip, diffutils, sudo, nano, less, man, tree, file, procps, psmisc,
  bash-completion, vim-tiny, iproute2, ping, curl, wget. Install anything
  else in the Dockerfile (`apt-get install -y --no-install-recommends ...`,
  then `rm -rf /var/lib/apt/lists/*`). Students can't `apt install` themselves
  in an offline lab.
- **Memory:** `MEMORY_MB=256` by default; keep it at or under 256. Heavy
  tools (big compilers, databases, Java) may not fit or may be very slow.
- **Network:** offline by default. `fetch` gives plain HTTP only (no HTTPS
  from inside the guest, site must allow CORS); `wisp` gives real TCP including
  HTTPS but depends on a public server. Most lessons don't need either.
- **More than one computer:** use `lab-machine` (namespaces on a private
  `10.20.0.0/24` network, see `docs/LAB-AUTHORING.md`). Not real separate VMs:
  no separate kernels, no internet on those machines.
- **No Docker, no kernel modules, no systemd services** beyond what
  `lab-machine.rc` starts.
- **Every reload resets the lab.** Nothing students do persists; say so in
  the instructions if the lesson involves saving work.
- **Size matters.** Every distinct file is hosted on the site; don't copy in
  big datasets, videos or images. Generate practice data in the Dockerfile
  with a short `RUN` script when you need lots of it.

## 4. Build the folder

Create `labs/NAME/` with every file the checklist in `docs/LAB-AUTHORING.md`
names. Match the voice and layout of the existing labs.

| File | What to put in it |
| --- | --- |
| `Dockerfile` | Starts `ARG BASE_IMAGE=labkit-base` / `FROM ${BASE_IMAGE}`. A comment at the top saying what the lab is. Install packages first, then `add-lab-user` / `lab-machine`, then `COPY --chown=student:student files/home/ /home/student/`, then anything that needs special owners or modes. Comment each block |
| `lab.env` | `TITLE`, `DESCRIPTION` (one line for the lab list), `LAB_HOSTNAME`, `MEMORY_MB=256`, `COLS=100`, `ROWS=30`, `NETWORK=none` unless needed. Plain shell syntax: quote values with spaces |
| `motd.txt` | Two to five lines: where they are, the goal, and `Start:  cat README.txt`. Keep within the terminal width |
| `files/home/README.txt` | **Student** instructions. Title with `===` underline, numbered steps grouped in Parts, commands aligned in a right-hand column, a `Questions` section, and the closing line `You are \`student\` (password: studentpass).` Plain ASCII, lines under `COLS` wide |
| `steps.md` | **Guided steps** for the panel beside the terminal: the same steps as `README.txt`, one `## Step` per guided step and per practice rep. Format in `docs/LAB-AUTHORING.md`, "Guided steps" |
| `README.md` | **Teacher** guide: what the lab teaches and for whom, an accounts table (every machine, user, password, sudo), what's installed, what the student does, **answers** to every question and practice rep, discussion points, how anything unusual is set up, and a `Files` list |
| `files/...` | Practice material the Dockerfile copies in |

Conventions that matter:

- Passwords follow `<name>pass`; `add-lab-user` and `lab-machine user` apply
  it automatically. Don't invent other passwords unless the lesson is about
  passwords.
- Hidden answers students must earn (flags, solutions) go where `student`
  can't read them without doing the skill (root-only `700` directory, another
  user's home, another machine), never in `files/home/`.
- Python files under `files/home/` must compile (CI runs `py_compile` on
  `labs/*/files/home/*.py`). Deliberately broken programs should fail at run
  time, not with a `SyntaxError`, unless the lesson is about syntax errors (then
  put them in a subfolder or give them another extension so CI ignores them,
  and note that in the teacher guide).
- Files a `RUN` step creates (with `truncate`, `echo >`, `touch`) belong to
  `root` even inside `/home/student`; `chown` them, or `ls -l` will show
  `root root` where students expect their own name.
- Practice that depends on sizes or dates: set them in a small script the
  Dockerfile copies in and runs (`truncate -s 4300K`, `touch -d "2 days ago"`),
  and see `labs/ls-flags/make-world`. Relative dates stay correct because the
  snapshot's clock starts at build time.
- In `steps.md`, give **every** checked step `try:` lines that complete it
  (the exact solution commands; a password prompt takes the next `try:`).
  Prefer `done: command` for "run this" steps, `done: output` when the proof
  is what appears, `answer:` for practice questions, and `where:` whenever a
  step needs a particular machine, user or folder. Any step whose commands use
  a relative path (`ls club`, `cat notes.txt`) assumes a folder: give it
  `where: cwd ~` (or that folder), so a student who wandered off is told.
  Command regexes should accept flags in any order and separate (`-l -a`) or
  combined (`-la`): use lookaheads as in `labs/ls-flags/steps.md`. Accept the
  same folder written as `~/club` or `./club` too: `\s(~/|\./)?club/?$`. A
  matching command only counts if it succeeded, so a step that expects an
  error needs `done: output` with the error text. For answer steps, the `try:`
  output must contain the answer literally (count with `| wc -l` rather than
  by eye).
- Scripts you add must be executable (`chmod +x` in the Dockerfile or
  `COPY --chmod=755`).

## 5. Check it

Run these from the repo root. Tell the teacher what each one is doing; the
first build downloads Debian packages and boots the lab once, which can take
several minutes.

```sh
bash -c 'set -eu; . labs/NAME/lab.env'          # lab.env parses (same as CI)
python3 -m py_compile labs/NAME/files/home/*.py  # only if the lab has .py files
./labkit.sh build NAME                           # builds just this lab plus the site
./labkit.sh check NAME                           # boots the snapshot, runs a command
./labkit.sh run NAME 'cat README.txt' 'ls -la'   # try the student's steps
./labkit.sh steps NAME                           # every guided step completes with its try: lines
```

`./labkit.sh steps NAME` recompiles `steps.md` without rebuilding, so iterate
on it freely. A failing step prints its rules and the output it saw; fix the
rule or the `try:` lines, not the lab, unless the lab is wrong.

Walk the student's path with `./labkit.sh run NAME 'cmd1' 'cmd2' ...`: every
command in `README.txt` and the answer to every practice rep. Read the output
and fix what's wrong (wrong permissions, missing file, answer doesn't match
the teacher guide, output wider than `COLS`). Interactive programs (`nano`,
`ssh` password prompts, the `python3` REPL, `less`) can't be driven this way;
check a non-interactive equivalent instead (`cat` the file, `sudo -l`,
`python3 -c ...`) and tell the teacher which steps you couldn't run.

If Docker isn't available or the build fails for reasons outside the lab
(network, Docker version), say so plainly and stop; don't claim it was tested.

## 6. Finish

- Add a row to the **Labs included** table in `README.md` (lab, network, what
  it shows).
- Tell the teacher: the lab's name, how to try it (`./labkit.sh serve`, then
  `http://localhost:8000/?lab=NAME`), what you tested and what you couldn't,
  and anything from "doesn't fit" that changed the lesson.
- Don't commit or push unless asked. If they want to share it, suggest a
  branch and a pull request; publishing to the site happens when a release is
  made (see `README.md`, "Hosting").
