Network lab
===========

This computer runs inside your browser. Its network is pretend at the
bottom (the emulator invents a network card, a router and DHCP) and real
at the top (your browser makes the actual requests).

1. What is my address?          ip addr
                                ip route
2. Look up a name:              getent hosts wttr.in
                                dig wttr.in
3. Is anyone there?             ping -c 3 google.com
4. Ask a web server something:  curl http://wttr.in/?format=3
                                curl wttr.in            (the full forecast)
5. Download a text file:        curl -O http://raw.githubusercontent.com/copy/v86/master/LICENSE
                                wget http://raw.githubusercontent.com/copy/v86/master/LICENSE
                                ls -l    then    head LICENSE
6. Check everything at once:    net-check
7. Somewhere this lab may not go:  curl http://example.com

Questions
- Why does `ping` work even when a website doesn't?
- Why does every name you look up get the same address? (Hint: who is
  really doing the lookup?)
- Try `curl https://wttr.in/?format=3` (https). What happens, and why?
- Who wrote the "out of bounds" message in step 7: example.com, or someone else?

Accounts: you are `student` (password: studentpass).
