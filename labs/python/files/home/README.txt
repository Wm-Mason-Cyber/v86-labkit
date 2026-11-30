Python in the terminal
======================

If you've used IDLE, you already know the pieces. Here they're separate tools:

    IDLE                        here
    ----                        ----
    the Shell window (>>>)      python3
    the editor window           nano FILE.py
    Run > Run Module (F5)       python3 FILE.py

Part 1: the >>> shell
  1. Start it:                 python3
  2. Try a few lines:          2 ** 100
                               name = "Ada"
                               print("Hi,", name)
  3. Leave:                    exit()      (or press Ctrl+D)

Part 2: run a program
  4. Look at it, then run it:  cat hello.py
                               python3 hello.py

Part 3: write your own
  5. Open a new file:          nano greet.py
     Type this program:
         name = input("What's your name? ")
         print("Nice to meet you,", name)
     Save with Ctrl+O then Enter. Leave nano with Ctrl+X.
  6. Run it:                   python3 greet.py

Part 4: read an error
  7. Run the broken program:   python3 buggy.py
     The last lines say WHAT went wrong; "line 6" says WHERE.
  8. Jump straight to line 6:  nano +6 buggy.py
     Fix it (hint: str(age + 1), or an f-string), save, and run it again.

Part 5: give a program information
  9. Arguments:                python3 args.py one two three
 10. Read what's piped in:     echo hello | python3 shout.py
                               python3 shout.py < README.txt

Part 6: make it a command
 11. Add this as the very first line of hello.py (nano hello.py):
         #!/usr/bin/env python3
 12. Make it runnable:         chmod +x hello.py
 13. Run it like a program:    ./hello.py

Part 7: play
 14.                           python3 guess.py
     Give up with Ctrl+C. What does Python print?

Questions
- In Part 1 nothing was saved. In Part 3 something was. Where is it? (ls)
- What's the difference between `python3 greet.py` and typing the same
  lines into the >>> shell?
- After Part 6, why does ./hello.py work but hello.py on its own doesn't?

You are `student` (password: studentpass).
