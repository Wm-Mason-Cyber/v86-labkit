ls flags: really see a folder
=============================

`ls` lists a folder. Flags (letters after a dash) change WHAT it shows and in
WHAT ORDER. Each Part teaches one flag, then gives you a few to try yourself.
Write down your answers; your teacher has the key.

Part 1: plain ls
  1. What's in your home folder?        ls
  2. What's in a folder you're not in:  ls downloads
  3. Every flag ls knows:               ls --help | less     (q to quit)
  Your turn:
  4. How many files are in downloads?
  5. How many files are in club?

Part 2: hidden files (-a)
  Names that start with a dot are hidden from plain ls.
  6. Show everything:                   ls -a club
     ( .  means "this folder" and  ..  means "the folder above". -A hides those two.)
  Your turn:
  7. What hidden files are in club? One holds a code word. What is it?
  8. Is anything hidden in downloads?
  9. There's a hidden FOLDER somewhere in projects. What's it called, and what's inside?

Part 3: the long listing (-l)
 10. Details about each file:           ls -l /srv/shared
     -rw-r--r-- 1 sam sam 51 Dec 6 10:15 report.txt
     |permissions |owner     |size |date   |name
     The permissions come in threes: owner, group, everyone else.
     r = read, w = write, x = run, - = not allowed.
  Your turn:
 11. Who owns report.txt? Who owns grades.csv?
 12. Which file in /srv/shared can ONLY its owner read? Try to cat it. What happens?
 13. Which file there could you (student) change?

Part 4: sizes people can read (-h)
 14. Sizes in bytes vs. human sizes:    ls -l downloads
                                        ls -lh downloads
     (-h only changes sizes, so it goes with -l.)
  Your turn:
 15. How big is setup-tool.deb, in M?
 16. Which photos (IMG_...) are bigger than 1M?
 17. How big is the poster in /srv/shared?

Part 5: newest first (-t), and reversed (-r)
 18. Newest first:                      ls -lt downloads
 19. Oldest first:                      ls -ltr downloads
  Your turn:
 20. Which file in downloads is the newest? The oldest?
 21. Which essay was saved last, the draft or the final?
 22. What was the very last thing changed in club? (Careful: hidden files count.)

Part 6: biggest first (-S)
 23. Biggest first:                     ls -lS downloads
  Your turn:
 24. Biggest file in downloads? Smallest?
 25. Show the biggest LAST instead of first. Which extra flag did you need?

Part 7: folders inside folders (-R, -d)
 26. Everything, all the way down:      ls -R projects
     (Compare:                          tree projects)
 27. A folder itself, not what's in it: ls -ld projects
  Your turn:
 28. Which file is buried deepest in projects? What number is in it?
 29. Did ls -R show the hidden folder from step 9? What would make it show up?

Part 8: put flags together
  Flags combine: ls -l -a -h  is the same as  ls -lah
 30.                                    ls -lah club
 31.                                    ls -lhS downloads
  Your turn:
 32. One command: every file in club, hidden ones too, newest first, with details.
 33. One command: /srv/shared with details and readable sizes, biggest first.

Challenge: the case folder
  The flag is in two pieces in ~/case. No commands given this time.
  - Piece 1 is in the NEWEST HIDDEN file.
  - Piece 2 is in the BIGGEST file owned by SAM.
  (Some files are traps. Use ls to find the right ones, then cat them.)

Questions
- Why do you think Linux hides files that start with a dot? What kinds of
  files would you want hidden?
- ls -l shows times for recent files. What does it show for files from long ago?
  (man ls, or look at ~/projects/.archive with -l.)
- You could find the biggest file by reading every size yourself. Why let ls sort?

You are `student` (password: studentpass).
