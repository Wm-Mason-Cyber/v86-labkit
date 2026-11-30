# A guessing game. Run it:   python3 guess.py
# (Press Ctrl+C to give up. What does Python print when you do?)
import random

secret = random.randint(1, 50)
tries = 0
print("I'm thinking of a number from 1 to 50.")

while True:
    guess = int(input("Your guess: "))
    tries += 1
    if guess < secret:
        print("Higher.")
    elif guess > secret:
        print("Lower.")
    else:
        print(f"Yes! {secret} in {tries} tries.")
        break
