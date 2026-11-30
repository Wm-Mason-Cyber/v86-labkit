SSH lab
=======

You are `student` on the machine `workstation`. A second machine, `server`,
sits on the same private network.

1. Who is on the network?            cat /etc/hosts
                                     ping -c 2 server
2. Log in to server as sam:          ssh sam@server
   The first time, ssh asks whether you trust server's "fingerprint".
   Type  yes  (and think about why it asks). Password: sampass
3. Where are you now?                hostname
                                     whoami
                                     ls
                                     cat welcome.txt
4. Go back to workstation:           exit
5. Copy a file from server to here:  scp sam@server:welcome.txt .
                                     ls
6. Log in as sarah (password: sarahpass), who may use sudo on server:
                                     ssh sarah@server
                                     sudo cat /root/flag.txt

Questions
- After step 2, why does `ls` show different files than on workstation?
- Run  ssh sam@server  again. Why doesn't it ask about the fingerprint now?
  (Look in ~/.ssh/known_hosts.)
- Does `student` have an account on server? How could you check?
