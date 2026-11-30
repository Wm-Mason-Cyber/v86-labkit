#!/usr/bin/env python3
"""Repair a `docker export` tarball so it boots well as a v86 guest.

`docker export` leaves Docker's runtime mount points in the tarball:
/.dockerenv plus empty /etc/hosts, /etc/hostname and /etc/resolv.conf
(whatever a Dockerfile writes there is hidden). An empty /etc/hosts makes
`sudo` print "unable to resolve host" on every call, which is a confusing
thing to show students in a lesson about sudo.

This rewrites those few entries and adds /etc/v86-lab.env (terminal size,
lab name) for the guest's login scripts. Every other entry is copied
untouched, keeping owners, modes, setuid bits and hard links.

usage: labkit-fixup-rootfs.py IN.tar OUT.tar --hostname lab --lab hello \
           --cols 100 --rows 30 --network none
"""
import argparse
import io
import tarfile
import time

NETWORK_FILE = "etc/systemd/network/10-labkit.network"
DROPPED = {".dockerenv"}   # plus every file we generate below


def norm(name):
    while name.startswith("./"):
        name = name[2:]
    return name.lstrip("/")


def text_member(name, text, mode=0o644):
    data = text.encode()
    info = tarfile.TarInfo(name)
    info.size = len(data)
    info.mode = mode
    info.mtime = int(time.time())
    info.uid = info.gid = 0
    info.uname = info.gname = "root"
    return info, io.BytesIO(data)


def network_family(network):
    """How the guest gets an address for a lab's NETWORK setting.

    v86's fetch and wisp backends emulate a router at fixed addresses (guest
    192.168.86.100, router .1), so a static address works and nothing has to
    wait for DHCP. (v86's DHCP offer also lacks a lease time, which makes
    systemd-networkd ignore it.) A relay is a real network with real DHCP.
    """
    if network == "none":
        return "none"
    if network == "relay" or network.startswith(("ws://", "wss://")):
        return "dhcp"
    return "virtual"          # fetch, wisp, fetch:PROXY, wisp(s)://...


def network_config(family):
    # Match the v86 network card only (enp0s5 / eth0), never lab-machine veths (lm-*).
    head = "# Written by labkit (labkit-fixup-rootfs.py)\n[Match]\nType=ether\nName=en* eth*\n\n[Network]\n"
    quiet = "LinkLocalAddressing=no\nIPv6AcceptRA=no\n"
    if family == "none":
        return head + quiet
    if family == "virtual":
        return (head + "Address=192.168.86.100/24\nGateway=192.168.86.1\n"
                "DNS=192.168.86.1\n" + quiet)
    return head + "DHCP=ipv4\n" + quiet + "\n[DHCPv4]\nFallbackLeaseLifetimeSec=infinity\n"


def main():
    p = argparse.ArgumentParser()
    p.add_argument("src")
    p.add_argument("dst")
    p.add_argument("--hostname", default="lab")
    p.add_argument("--lab", default="lab")
    p.add_argument("--cols", type=int, default=100)
    p.add_argument("--rows", type=int, default=30)
    p.add_argument("--network", default="none")
    p.add_argument("--motd", help="text file to install as /etc/motd")
    p.add_argument("--allow", default="", help="space-separated allowlist (fetch)")
    a = p.parse_args()

    family = network_family(a.network)
    resolv = {
        "none": "# no network in this lab\n",
        # v86's fetch and wisp backends answer DNS at the virtual router.
        "virtual": "nameserver 192.168.86.1\n",
        # a relay's real DHCP server hands out DNS; networkd can't write this
        # file without systemd-resolved, so use a public resolver.
        "dhcp": "nameserver 1.1.1.1\n",
    }[family]
    generated = {
        "etc/hostname": f"{a.hostname}\n",
        "etc/hosts": (f"127.0.0.1\tlocalhost\n127.0.1.1\t{a.hostname}\n"
                      "::1\tlocalhost ip6-localhost ip6-loopback\n"),
        "etc/resolv.conf": resolv,
        "etc/v86-lab.env": (f"V86_LAB={a.lab}\nV86_COLS={a.cols}\n"
                            f"V86_ROWS={a.rows}\nV86_NETWORK={a.network}\n"
                            f"V86_ALLOW=\"{a.allow}\"\n"),
        NETWORK_FILE: network_config(family),
    }
    if a.motd:
        generated["etc/motd"] = open(a.motd).read()

    kept = 0
    with tarfile.open(a.src, "r:*") as src, \
            tarfile.open(a.dst, "w", format=tarfile.GNU_FORMAT) as dst:
        for m in src:
            # One naming style throughout ("etc/hosts", never "./etc/hosts"),
            # or fs2json files our additions under the wrong directory.
            m.name = norm(m.name)
            if m.islnk():
                m.linkname = norm(m.linkname)
            if m.name in ("", ".") or m.name in DROPPED or m.name in generated:
                continue
            if m.isreg():
                dst.addfile(m, src.extractfile(m))
            else:
                dst.addfile(m)
            kept += 1
        for name, text in generated.items():
            dst.addfile(*text_member(name, text))
    print(f"fixup: {kept} entries kept, {len(generated)} written -> {a.dst}")


if __name__ == "__main__":
    main()
