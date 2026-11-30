# Python lab: write, run and fix Python programs in a real terminal.

ARG BASE_IMAGE=labkit-base
FROM ${BASE_IMAGE}

# python3 (3.11 on Debian 12); python-is-python3 makes plain `python` work too.
RUN apt-get update \
    && apt-get install -y --no-install-recommends python3 python-is-python3 \
    && rm -rf /var/lib/apt/lists/*

# Starter programs, plus nano settings that suit Python: line numbers (tracebacks
# point at line numbers), 4-space indents with spaces, auto-indent.
COPY --chown=student:student files/home/ /home/student/
