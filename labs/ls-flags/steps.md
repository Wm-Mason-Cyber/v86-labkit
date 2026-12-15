# ls flags

`ls` lists a folder. **Flags** (letters after a dash) change *what* it shows
and in *what order*. Each part teaches one flag, then asks you to use it.
This panel follows along as you type.

## Plain ls
List your home folder, then a folder you're not in:

    ls
    ls downloads

where: cwd ~
done: command ^ls\s+(~/|\./)?downloads/?$
try: ls
try: ls downloads

## Count the downloads
How many files are in `downloads`? Type the number below.

where: cwd ~
answer: 11
answer: eleven
hint: Count the names `ls downloads` printed. Two rows, side by side.
try: ls downloads | wc -l

## Count the club
How many files does plain `ls` show in `club`?

where: cwd ~
answer: 2
answer: two
try: ls club | wc -l

## Hidden files (-a)
Names that start with a dot are hidden from plain `ls`. Show everything:

    ls -a club

`.` means "this folder" and `..` means "the folder above".

where: cwd ~
done: command ^ls(?=.*\s-\S*[aA]).*\s(~/|\./)?club/?$
hint: The flag goes between ls and the folder: ls -a club
try: ls -a club

## The code word
One of club's hidden files holds a code word. Read it with `cat`. What is it?

where: cwd ~
answer: SPROCKET
hint: There are two hidden files in club. Try cat on each one: cat club/.minutes
try: cat club/.minutes

## Anything hidden in downloads?
What's the name of the hidden file in `downloads`?

where: cwd ~
answer: .download-history
answer: download-history
try: ls -a downloads

## A hidden folder
There's a hidden **folder** in `projects`. What's it called?

where: cwd ~
answer: .archive
answer: archive
try: ls -a projects

## The long listing (-l)
Show details about each file in the shared folder:

    ls -l /srv/shared

Each line reads: permissions, links, **owner**, group, **size**, **date**, name.
Permissions come in threes (owner, group, everyone else):
`r` read, `w` write, `x` run, `-` not allowed.

done: command ^ls(?=.*\s-\S*l).*\s/srv/shared/?$
try: ls -l /srv/shared

## Who owns it?
Who owns `grades.csv`?

answer: sarah
hint: The owner is the first name after the permissions and the number.
try: ls -l /srv/shared

## Owner only
Which file in `/srv/shared` can **only its owner** read? (Look for `rw-------`.)

answer: grades.csv
try: ls -l /srv/shared

## Try anyway
Try to read that file with `cat`. What happens?

done: command ^cat\s+\S*grades\.csv
done: output Permission denied
try: cat /srv/shared/grades.csv

## Readable sizes (-h)
`-h` turns sizes into K and M. It only matters with `-l`:

    ls -lh downloads

where: cwd ~
done: command ^ls(?=.*\s-\S*l)(?=.*\s-\S*h).*\s(~/|\./)?downloads/?$
hint: Flags combine: -lh is -l and -h together.
try: ls -lh downloads

## How big?
How big is `setup-tool.deb`?

where: cwd ~
answer: 4.2M
answer: 4.2
answer: 4.2 M
try: ls -lh downloads

## The poster
How big is the poster in `/srv/shared`?

answer: 1.3M
answer: 1.3
answer: 1.3 M
try: ls -lh /srv/shared

## Newest first (-t)
Sort by time, newest first. Then add `-r` to reverse it, oldest first:

    ls -lt downloads
    ls -ltr downloads

where: cwd ~
done: command ^ls(?=.*\s-\S*t)(?=.*\s-\S*r).*\s(~/|\./)?downloads/?$
try: ls -lt downloads
try: ls -ltr downloads

## Newest and oldest
Which file in `downloads` is the **newest**?

where: cwd ~
answer: notes.txt
try: ls -lt downloads

## Last change in club
What was the very last thing changed in `club`? Careful: hidden files count.

where: cwd ~
answer: .budget
answer: budget
hint: You need two flags: one to show hidden files, one to sort by time.
hint: ls -lat club. Skip . and .., which are folders, not files.
try: ls -lat club

## Biggest first (-S)
Sort by size, biggest first:

    ls -lS downloads

It's a capital S.

where: cwd ~
done: command ^ls(?=.*\s-\S*S).*\s(~/|\./)?downloads/?$
try: ls -lS downloads

## Biggest
What's the biggest file in `downloads`?

where: cwd ~
answer: setup-tool.deb
try: ls -lS downloads

## Biggest last
Show `downloads` with the biggest file **last** instead of first.

where: cwd ~
done: command ^ls(?=.*\s-\S*S)(?=.*\s-\S*r).*\s(~/|\./)?downloads/?$
hint: Which flag reversed the time order earlier?
try: ls -lSr downloads

## All the way down (-R)
Show every folder inside `projects`, and every folder inside those:

    ls -R projects

(`tree projects` draws the same thing as a picture.)

where: cwd ~
done: command ^(ls(?=.*\s-\S*R)|tree).*\s(~/|\./)?projects/?$
try: ls -R projects

## The deepest file
Which file is buried deepest in `projects`? What number is inside it?

where: cwd ~
answer: 742
hint: It's four folders down. cat it with its whole path.
try: cat projects/robot/code/sensors/calibration.txt

## Hidden, all the way down
`ls -R` skipped the hidden folder. Make it show up too.

where: cwd ~
done: command ^ls(?=.*\s-\S*R)(?=.*\s-\S*[aA]).*\s(~/|\./)?projects/?$
done: output .archive
try: ls -aR projects

## Put flags together
In **one** command: everything in `club`, hidden files too, newest first, with details.

where: cwd ~
done: command ^ls(?=.*\s-\S*l)(?=.*\s-\S*[aA])(?=.*\s-\S*t).*\s(~/|\./)?club/?$
hint: Three flags: details, all, time.
try: ls -lat club

## One more
In one command: `/srv/shared` with details and readable sizes, biggest first.

done: command ^ls(?=.*\s-\S*l)(?=.*\s-\S*h)(?=.*\s-\S*S).*\s/srv/shared/?$
try: ls -lhS /srv/shared

## Challenge: piece 1
The flag is in two pieces in `~/case`. No commands given this time.

Piece 1 is in the **newest hidden** file. Type piece 1 below.

answer: FLAG{flags_
hint: The newest file of all is a trap. You want the newest one whose name starts with a dot.
try: ls -lat ~/case
try: cat ~/case/.note-b

## Challenge: piece 2
Piece 2 is in the **biggest** file owned by **sam**. Type piece 2 below.

answer: are_your_friends}
hint: The biggest file belongs to someone else. Look at the owner column.
try: ls -lS ~/case
try: tail -1 ~/case/evidence-3.txt

## The whole flag
Put the two pieces together and type the whole flag.

answer: FLAG{flags_are_your_friends}
try: printf '%s%s\n' "$(awk '{print $NF}' ~/case/.note-b)" "$(tail -1 ~/case/evidence-3.txt | awk '{print $NF}')"
