# Network lab: a few tools plus `net-check`, which tests each layer separately
# so you can see what the current network backend (and school filter) allows.

ARG BASE_IMAGE=labkit-base
FROM ${BASE_IMAGE}

# `dig` makes the fake-vs-real DNS difference visible.
RUN apt-get update \
    && apt-get install -y --no-install-recommends bind9-dnsutils \
    && rm -rf /var/lib/apt/lists/*

COPY net-check /usr/local/bin/net-check
RUN chmod 755 /usr/local/bin/net-check

COPY --chown=student:student files/home/ /home/student/
