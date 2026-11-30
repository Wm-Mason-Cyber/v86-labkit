#!/usr/bin/env node
// Boot a packed lab headlessly in v86, wait until the student's shell is
// ready, and save the machine state. Students load this snapshot instead of
// booting, so every page load starts from the same clean machine.
//
// Based on v86's tools/docker/{alpine,debian}/build-state*.js.
//
//   labkit-snapshot.mjs --fs work/hello/fs.json --flat dist/flat \
//       --out dist/labs/hello/state.bin.zst [--memory 256] [--hostname lab]

import fs from "node:fs";
import path from "node:path";
import zlib from "node:zlib";
import { parseArgs } from "node:util";
import { pathToFileURL } from "node:url";

const { values: opt } = parseArgs({
    options: {
        fs:        { type: "string" },
        flat:      { type: "string" },
        out:       { type: "string" },
        // Page and runner must restore with these exact sizes (recorded in lab.json).
        memory:    { type: "string", default: "256" },
        "vga-memory": { type: "string", default: "2" },
        hostname:  { type: "string", default: "lab" },
        // Invisible OSC 777 sequence printed by /etc/profile.d/zz-v86-lab.sh
        marker:    { type: "string", default: "\x1b]777;v86-ready\x07" },
        settle:    { type: "string", default: "5" },     // seconds after marker
        timeout:   { type: "string", default: "1200" },  // seconds for whole boot
        cmdline:   { type: "string", default: "" },      // extra kernel args
        quiet:     { type: "boolean", default: false },
    },
});

for(const k of ["fs", "flat", "out"])
{
    if(!opt[k]) { console.error(`missing --${k}`); process.exit(2); }
}

const ENGINE = process.env.LABKIT_ENGINE || "/opt/engine";
const { V86 } = await import(pathToFileURL(path.join(ENGINE, "libv86.mjs")).href);

// Kernel args. The first block matches upstream's Debian 9p example.
// init_on_free=on zeroes freed RAM, which roughly halves the compressed state.
const cmdline = [
    "rw", "root=host9p", "init=/bin/systemd", "console=ttyS0",
    "spectre_v2=off", "pti=off", "tsc=reliable", "init_on_free=on",
    "quiet", "loglevel=3", `systemd.hostname=${opt.hostname}`,
    opt.cmdline,
].filter(Boolean).join(" ");

const emulator = new V86({
    wasm_path: path.join(ENGINE, "v86.wasm"),
    bios: { url: path.join(ENGINE, "seabios.bin") },
    vga_bios: { url: path.join(ENGINE, "vgabios.bin") },
    memory_size: Number(opt.memory) * 1024 * 1024,
    vga_memory_size: Number(opt["vga-memory"]) * 1024 * 1024,
    autostart: true,
    bzimage_initrd_from_filesystem: true,
    cmdline,
    filesystem: {
        basefs: { url: path.resolve(opt.fs) },
        baseurl: path.resolve(opt.flat) + "/",
    },
});

const t0 = Date.now();
const secs = () => ((Date.now() - t0) / 1000).toFixed(1);
console.error(`[snapshot] booting (memory ${opt.memory} MB)\n[snapshot] cmdline: ${cmdline}`);

const timer = setTimeout(() => {
    console.error(`\n[snapshot] FAILED: ${ready ? "could not save" : "the shell never became ready"} within ${opt.timeout}s`);
    process.exit(1);
}, Number(opt.timeout) * 1000);

let saving = false;
function maybe_save()
{
    if(saving) return;
    saving = true;
    console.error(`[snapshot] settling ${opt.settle}s`);
    setTimeout(save, Number(opt.settle) * 1000);
}

let tail = "";
let ready = false;
emulator.add_listener("serial0-output-byte", (byte) => {
    if(!opt.quiet) process.stderr.write(String.fromCharCode(byte));
    if(ready) return;
    tail = (tail + String.fromCharCode(byte)).slice(-64);
    if(tail.includes(opt.marker))
    {
        ready = true;
        console.error(`\n[snapshot] shell ready after ${secs()}s`);
        maybe_save();
    }
});

async function save()
{
    const state = new Uint8Array(await emulator.save_state());
    const packed = zlib.zstdCompressSync(state, {
        params: { [zlib.constants.ZSTD_c_compressionLevel]: 19 },
    });
    fs.mkdirSync(path.dirname(opt.out), { recursive: true });
    fs.writeFileSync(opt.out, packed);
    const mb = (n) => (n / 1048576).toFixed(1) + " MB";
    console.error(`[snapshot] saved ${opt.out}: ${mb(state.length)} raw, ${mb(packed.length)} zstd`);
    clearTimeout(timer);
    await emulator.destroy();
    process.exit(0);
}
