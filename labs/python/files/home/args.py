# Run me with some words after my name:   python3 args.py one two three
import sys

print("My name is:", sys.argv[0])
print("You gave me", len(sys.argv) - 1, "argument(s):")
for number, word in enumerate(sys.argv[1:], start=1):
    print(f"  {number}: {word}")
