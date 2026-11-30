# Example lab. Everything a lab needs is ordinary Dockerfile work on top of
# the base image: accounts, sudo rules, and files with deliberate permissions.

ARG BASE_IMAGE=labkit-base
FROM ${BASE_IMAGE}

# Accounts. `student` (auto-login, no sudo) comes from the base image.
# add-lab-user gives each the conventional password <name>pass (see README.md).
RUN add-lab-user ta --sudo

# Starter files for the student (see files/ next to this Dockerfile).
COPY --chown=student:student files/home/ /home/student/

# Something the student can see but not open without sudo.
RUN mkdir -p /srv/vault \
    && echo 'FLAG{you_found_the_vault}' > /srv/vault/flag.txt \
    && chown -R root:root /srv/vault \
    && chmod 700 /srv/vault && chmod 600 /srv/vault/flag.txt
