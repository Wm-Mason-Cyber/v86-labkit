# syntax=docker/dockerfile:1
#
# The labkit toolchain: everything needed to turn a Debian rootfs tarball
# into a static v86 site. Build-time only; nothing here is served to students
# except the engine files and xterm.js it collects.
#
#   docker build -t labkit-toolchain --build-arg ENGINE=npm toolchain/

ARG ENGINE=npm

# ---------------------------------------------------------------- common base
FROM node:22-bookworm-slim AS base
RUN apt-get update && apt-get install -y --no-install-recommends \
        ca-certificates git python3 python3-zstandard zstd \
    && rm -rf /var/lib/apt/lists/*

# Stock v86 source at the pinned commit: tools/ (fs2json, copy-to-sha256) and bios/.
ARG V86_COMMIT
RUN test -n "$V86_COMMIT" \
    && git init -q /opt/v86-src && cd /opt/v86-src \
    && git remote add origin https://github.com/copy/v86.git \
    && git fetch -q --depth 1 origin "$V86_COMMIT" \
    && git checkout -q FETCH_HEAD

# ------------------------------------------------- engine option 1: npm build
FROM base AS engine-npm
ARG V86_VERSION
RUN mkdir -p /opt/engine /tmp/pkg && cd /tmp/pkg \
    && npm pack --silent "v86@${V86_VERSION}" \
    && tar xzf v86-*.tgz \
    && cp package/build/libv86.js package/build/libv86.mjs \
          package/build/v86.wasm package/build/v86-fallback.wasm /opt/engine/ \
    && rm -rf /tmp/pkg

# ---------------------------------------------- engine option 2: from source
FROM base AS engine-source
RUN apt-get update && apt-get install -y --no-install-recommends \
        clang make wget curl default-jre-headless \
    && rm -rf /var/lib/apt/lists/*
ENV RUSTUP_HOME=/opt/rustup CARGO_HOME=/opt/cargo PATH=/opt/cargo/bin:$PATH
RUN curl --proto '=https' --tlsv1.2 -sSf https://sh.rustup.rs \
        | sh -s -- -y --profile minimal --target wasm32-unknown-unknown
RUN cd /opt/v86-src && make all \
    && mkdir -p /opt/engine \
    && cp build/libv86.js build/libv86.mjs build/v86.wasm /opt/engine/ \
    && (cp build/v86-fallback.wasm /opt/engine/ 2>/dev/null || true)

# ------------------------------------------------------------ chosen engine
FROM engine-${ENGINE} AS engine

# ------------------------------------------------------------- final image
FROM base AS toolchain
COPY --from=engine /opt/engine /opt/engine
RUN cp /opt/v86-src/bios/seabios.bin /opt/v86-src/bios/vgabios.bin /opt/engine/

# xterm.js, vendored so the site has no runtime CDN dependency.
ARG XTERM_VERSION
RUN mkdir -p /opt/vendor/xterm /tmp/x && cd /tmp/x \
    && npm pack --silent "@xterm/xterm@${XTERM_VERSION}" \
    && tar xzf xterm-xterm-*.tgz \
    && cp package/lib/xterm.js package/css/xterm.css package/LICENSE /opt/vendor/xterm/ \
    && rm -rf /tmp/x

COPY bin/ /opt/labkit/bin/
RUN chmod +x /opt/labkit/bin/*
ENV PATH=/opt/labkit/bin:$PATH \
    LABKIT_ENGINE=/opt/engine \
    LABKIT_V86_SRC=/opt/v86-src \
    LABKIT_VENDOR=/opt/vendor
WORKDIR /work
