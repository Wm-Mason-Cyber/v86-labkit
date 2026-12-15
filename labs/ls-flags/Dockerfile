# ls flags lab: a messy home folder where every question ("what's hidden?",
# "what's biggest?", "what's newest?", "who owns it?") needs a different ls flag.

ARG BASE_IMAGE=labkit-base
FROM ${BASE_IMAGE}

# Other people whose files show up in `ls -l` (nobody logs in as them in this lab;
# passwords follow the usual <name>pass if a teacher wants to extend it).
RUN add-lab-user sam && add-lab-user sarah

# The student's files, plus a shared folder owned by several people.
COPY --chown=student:student files/home/ /home/student/
COPY files/shared/ /srv/shared/

# Sizes, dates and owners are the whole point of this lab, so set them on
# purpose (make-world explains each one). Dates are relative to build time,
# which is when the snapshot's clock starts too.
COPY --chmod=755 make-world /tmp/make-world
RUN /tmp/make-world && rm /tmp/make-world
