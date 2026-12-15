# labkit base: a small i386 Debian that boots in v86 over a 9p root filesystem
# and auto-logs in as `student` on the serial console. Labs build FROM this.
#
# The 9p/initramfs and serial-getty pieces are taken from upstream
# v86 tools/docker/debian/Dockerfile; the rest is for teaching.

FROM i386/debian:bookworm-slim

ENV DEBIAN_FRONTEND=noninteractive

# Slim images strip man pages; a terminal class wants `man ls` to work.
# Keep English pages only, then reinstall core packages so their pages come back.
RUN sed -i 's|^path-exclude /usr/share/man/\*|path-exclude /usr/share/man/??/*\npath-exclude /usr/share/man/??_*/*|' \
        /etc/dpkg/dpkg.cfg.d/docker \
    && apt-get update \
    && apt-get install -y --no-install-recommends --reinstall \
        bash coreutils findutils grep sed tar gzip diffutils util-linux login passwd mount \
    && apt-get install -y --no-install-recommends \
        linux-image-686 systemd-sysv \
        sudo nano less man-db manpages tree file procps psmisc bash-completion vim-tiny \
        iproute2 iputils-ping curl wget ca-certificates netbase \
    && rm -rf /var/lib/apt/lists/*

# ---- 9p root filesystem boot (from upstream) --------------------------------
RUN printf '%s\n' 9p 9pnet 9pnet_virtio virtio virtio_ring virtio_pci \
        >> /etc/initramfs-tools/modules \
    && printf '%s\n' \
        '#!/bin/sh' \
        'case $1 in prereqs) exit 0;; esac' \
        '. /scripts/functions' \
        'if [ "${ROOT}" = "host9p" ]; then' \
        '    mkdir -p ${rootmnt}' \
        '    mount -n -t 9p -o trans=virtio,version=9p2000.L,cache=loose,rw host9p ${rootmnt}' \
        'else' \
        '    . /scripts/local' \
        'fi' \
        > /etc/initramfs-tools/scripts/boot-9p \
    && chmod +x /etc/initramfs-tools/scripts/boot-9p \
    && echo 'BOOT=boot-9p' >> /etc/initramfs-tools/initramfs.conf \
    && update-initramfs -u

# Drop kernel modules for hardware v86 does not emulate. The initramfs above
# already holds what boot needs; this only shrinks what you host.
RUN cd /lib/modules/*/kernel \
    && rm -rf drivers/gpu drivers/media drivers/net/wireless drivers/infiniband \
              drivers/staging drivers/iio drivers/usb drivers/bluetooth drivers/isdn \
              drivers/nfc drivers/thunderbolt drivers/mmc drivers/mtd \
              sound net/bluetooth net/wireless net/mac80211 \
    && depmod -a "$(ls /lib/modules)"

# ---- accounts ----------------------------------------------------------------
# root stays locked. `student` is a normal user with no sudo; labs add more with
#   RUN add-lab-user ta --sudo && add-lab-user sam
# Default passwords follow the class convention <name>pass (student:studentpass).
COPY add-lab-user /usr/local/sbin/add-lab-user
RUN chmod 755 /usr/local/sbin/add-lab-user && add-lab-user student

# ---- extra machines (namespaces; see docs/DECISIONS.md) ---------------------
# Labs add them with:  RUN lab-machine add server --ip 10.20.0.10
#                      RUN lab-machine user server sam
COPY lab-machine /usr/local/sbin/lab-machine
COPY lab-machine@.service /etc/systemd/system/lab-machine@.service
RUN chmod 755 /usr/local/sbin/lab-machine

# ---- network (used only when a lab turns networking on) ---------------------
# v86 always gives the guest an NE2000 card; whether anything answers depends on
# the lab's NETWORK setting. labkit writes /etc/systemd/network/10-labkit.network
# at pack time (static address for fetch/wisp, DHCP for relay, nothing if offline).
# A lab can override it with a lower-numbered .network file of its own.
RUN systemctl enable systemd-networkd \
    && systemctl mask systemd-networkd-wait-online.service

# Let ordinary users ping. Debian's ping has no setuid bit or capability when
# it's installed somewhere this kernel setting is already on (as in docker
# build); it relies on the setting instead. The v86 kernel starts with it off,
# so turn it on at boot (systemd-sysctl applies it before the snapshot).
RUN echo 'net.ipv4.ping_group_range = 0 2147483647' > /etc/sysctl.d/60-labkit-ping.conf

# ---- serial console autologin (from upstream, user + TERM changed) ----------
RUN mkdir -p /etc/systemd/system/serial-getty@ttyS0.service.d \
    && printf '%s\n' \
        '[Service]' \
        'ExecStart=' \
        'ExecStart=-/sbin/agetty --autologin student --noissue --noclear -s %I 115200,38400,9600 xterm-256color' \
        > /etc/systemd/system/serial-getty@ttyS0.service.d/autologin.conf

# Background jobs that would burn emulated CPU for nothing.
RUN for t in apt-daily.timer apt-daily-upgrade.timer man-db.timer e2scrub_all.timer fstrim.timer; do \
        systemctl disable "$t" 2>/dev/null || true; \
    done \
    && mandb -q

# ---- console setup + ready marker -------------------------------------------
# /etc/v86-lab.env is written by labkit at pack time (terminal size, lab name).
# A serial line has no window size, so we set the one the web page uses.
# The OSC 777 sequence is invisible in xterm.js; the snapshot builder waits for it.
RUN printf '%s\n' \
        '# labkit: v86 serial console setup (login shells)' \
        '[ -r /etc/v86-lab.env ] && . /etc/v86-lab.env' \
        'if [ "$(tty 2>/dev/null)" = /dev/ttyS0 ]; then' \
        '    [ -n "$V86_ROWS" ] && stty rows "$V86_ROWS" cols "$V86_COLS" 2>/dev/null' \
        '    # Let extra lab machines finish starting before the snapshot is taken.' \
        '    for c in /etc/lab-machines/*.conf; do' \
        '        [ -e "$c" ] || continue; n=$(basename "$c" .conf); i=0' \
        '        while [ ! -e "/run/lab-machines/$n.ready" ] && [ $i -lt 180 ]; do sleep 1; i=$((i+1)); done' \
        '    done; unset c n i' \
        '    printf "\033]777;v86-ready\007"' \
        'fi' \
        > /etc/profile.d/zz-v86-lab.sh

# Guided steps: every interactive shell reports each command to the page
# (invisible OSC 777 sequences; see labkit-hook.bash and site/steps.js).
COPY labkit-hook.bash /etc/labkit-hook.bash
RUN printf '\n# labkit: report commands to the web page (guided steps)\n[ -r /etc/labkit-hook.bash ] && . /etc/labkit-hook.bash\n' \
        >> /etc/bash.bashrc

# UTF-8 everywhere without generating locales (C.UTF-8 ships with libc).
RUN echo 'LANG=C.UTF-8' > /etc/default/locale
