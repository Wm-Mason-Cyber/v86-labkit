# SSH lab: the student's workstation plus a second machine, `server`, that they
# reach with ssh. `server` is a lab-machine (Linux namespaces inside this one VM;
# see docs/DECISIONS.md), with its own hostname, users, files and IP address.

ARG BASE_IMAGE=labkit-base
FROM ${BASE_IMAGE}

# Install sshd BEFORE adding machines: each machine copies /etc (sshd config)
# and gets its own host keys. The workstation itself doesn't run sshd.
RUN apt-get update \
    && apt-get install -y --no-install-recommends openssh-server \
    && rm -rf /var/lib/apt/lists/* \
    && systemctl disable ssh

# The second machine and its accounts (passwords follow <name>pass).
RUN lab-machine add server --ip 10.20.0.10 \
    && lab-machine user server sam \
    && lab-machine user server sarah --sudo

# Files on `server`. `lab-machine own` sets the owner using server's own users.
COPY files/server/sam/ /machines/server/home/sam/
COPY files/server/root/ /machines/server/root/
RUN lab-machine own server sam /home/sam \
    && chown -R root:root /machines/server/root \
    && chmod 700 /machines/server/root && chmod 600 /machines/server/root/flag.txt

# Starter files on the workstation.
COPY --chown=student:student files/home/ /home/student/
