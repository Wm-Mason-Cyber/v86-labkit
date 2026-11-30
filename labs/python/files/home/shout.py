# Reads lines from "standard input" and shouts them back.
# Try:   echo hello | python3 shout.py
#        python3 shout.py < README.txt
import sys

for line in sys.stdin:
    print(line.rstrip().upper() + "!")
