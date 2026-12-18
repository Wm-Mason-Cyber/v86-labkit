# Hello, terminal

Type each command in the terminal. This panel follows along and moves on
when you've done a step.

**Type commands yourself.** The steps can't be copied: typing them is how
they stick. In the terminal, **Ctrl+Shift+C** copies and **Ctrl+Shift+V**
pastes; **Ctrl+C** stops a program. (The **keys** button, top right, keeps
these handy.)

## Where are you?
Every terminal is "standing" in some folder. Ask which one:

    pwd

It prints a *path*: the folders from the top of the machine (`/`) down to here.

done: command ^pwd$
hint: Type the three letters pwd and press Enter.
try: pwd

## What's here?
List the files in this folder:

    ls

where: cwd ~
done: command ^ls$
try: ls

## What's really here?
Plain `ls` skips some files. Ask for **all** of them:

    ls -a

What showed up that wasn't there before?

where: cwd ~
done: command ^ls\s+(-\S*a|--all)
done: output .hidden_note
hint: The -a goes after ls, with a space between: ls -a
try: ls -a

## Read the hidden note
Files whose names start with a dot are hidden. Read this one with `cat`:

    cat .hidden_note

where: cwd ~
done: command ^cat\s+(\./)?\.hidden_note
hint: Don't forget the dot at the start of the name.
try: cat .hidden_note

## Knock on the vault
Something lives in `/srv/vault`. Try to look inside:

    ls /srv/vault

What does the machine say?

done: output Permission denied
hint: The answer is the error message. Read it out loud.
try: ls /srv/vault

## Become ta
You (`student`) can't use `sudo`. The `ta` account can. Switch to it:

    su - ta

The password is `tapass`. Nothing shows while you type a password; that's normal.

done: user ta
hint: Lab passwords are the username plus "pass".
hint: Type su - ta, press Enter, then type tapass and press Enter.
try: su - ta
try: tapass

## Open the vault
As `ta`, run the command with `sudo` in front. It asks for ta's password again.

    sudo cat /srv/vault/flag.txt

What's the flag? Type it below.

where: user ta
answer: FLAG{you_found_the_vault}
hint: The flag starts with FLAG{ and ends with }.
try: sudo cat /srv/vault/flag.txt
try: tapass

## Back to yourself
Leave ta's shell and go back to being `student`:

    exit

Then check who you are with `whoami`.

done: user student
try: exit
try: whoami
