#!/usr/bin/env node
// Restore a lab snapshot headlessly, type commands into the student's shell,
// and print what comes back. Used to smoke-test a built lab.
//
//   labkit-run.mjs --lab hello -- 'whoami' 'sudo -n true || echo no-sudo'
//   labkit-run.mjs --state S.bin.zst --flat dist/flat --memory 256 -- 'ls'

import fs from "node:fs";
import path from "node:path";
import { parseArgs } from "node:util";
import { pathToFileURL } from "node:url";
import { createRequire } from "node:module";

const { values: opt, positionals: commands } = parseArgs({
    allowPositionals: true,
    options: {
        lab:     { type: "string" },                  // reads dist/labs/LAB/lab.json
        root:    { type: "string", default: process.env.LABKIT_ROOT || "/work" },
        state:   { type: "string" },
        flat:    { type: "string" },
        memory:  { type: "string" },
        "vga-memory": { type: "string" },
        // none | fetch. Defaults to fetch for networked labs. Note: Node has no
        // CORS, so sites that fail in a browser may still work here.
        net:     { type: "string" },
        // A command is done when the shell shows a prompt again (output ends in "$ ",
        // "# ", "% " or "> ") and then stays quiet briefly. --idle is only a backstop for
        // commands that never return to a prompt.
        idle:    { type: "string", default: "60" },
        // Fail (exit 1) unless the guest's output contains this text.
        expect:  { type: "string" },
        timeout: { type: "string", default: "300" },
    },
});
if(opt.lab)
{
    const dir = path.join(opt.root, "dist/labs", opt.lab);
    const manifest = JSON.parse(fs.readFileSync(path.join(dir, "lab.json"), "utf8"));
    opt.state ??= path.join(dir, manifest.state);
    opt.flat ??= path.join(opt.root, "dist/flat");
    opt.memory ??= String(manifest.memory_mb);
    opt["vga-memory"] ??= String(manifest.vga_memory_mb ?? 2);
    opt.net ??= (manifest.network && manifest.network !== "none") ? "fetch" : "none";
    opt.allow = manifest.allow;
}
// Must equal the values the snapshot was made with, or restore fails.
opt.memory ??= "256";
opt["vga-memory"] ??= "2";
if(!opt.state || !opt.flat) { console.error("need --lab, or --state and --flat"); process.exit(2); }

const ENGINE = process.env.LABKIT_ENGINE || "/opt/engine";
const { V86 } = await import(pathToFileURL(path.join(ENGINE, "libv86.mjs")).href);

const emulator = new V86({
    wasm_path: path.join(ENGINE, "v86.wasm"),
    memory_size: Number(opt.memory) * 1024 * 1024,
    vga_memory_size: Number(opt["vga-memory"]) * 1024 * 1024,
    initial_state: { url: path.resolve(opt.state) },
    filesystem: { baseurl: path.resolve(opt.flat) + "/" },
    net_device: opt.net === "fetch" ? { relay_url: "fetch" } : undefined,
    // Keep the snapshot's MAC; otherwise v86 picks a new one the guest doesn't know.
    preserve_mac_from_state_image: true,
    autostart: true,
});

// Same fetch hooks as the page (site/fetch-hooks.js): terminal hints + allowlist.
if(opt.net === "fetch")
{
    const { wrapAdapterWhenCreated, hookFetch } =
        createRequire(import.meta.url)(path.join(opt.root, "site/fetch-hooks.js"));
    wrapAdapterWhenCreated(emulator, (a) => hookFetch(a, { allow: opt.allow }));
}

const t0 = Date.now();
setTimeout(() => { console.error("\n[run] timeout"); process.exit(1); },
           Number(opt.timeout) * 1000);

let last = Date.now();
let tail = "";
let all = "";
emulator.add_listener("serial0-output-byte", (b) => {
    process.stdout.write(Uint8Array.of(b));   // raw bytes, so UTF-8 stays intact
    tail = (tail + String.fromCharCode(b)).slice(-16);
    if(opt.expect) all += String.fromCharCode(b);
    last = Date.now();
});

emulator.add_listener("emulator-ready", async () => {
    console.error(`[run] restored in ${((Date.now() - t0) / 1000).toFixed(1)}s`);
    const utf8 = new TextEncoder();
    // Same start-up as the page: Enter for a fresh prompt, then a NUL (a no-op
    // in bash) because v86 holds the first byte after a restore until another
    // one arrives.
    tail = "";
    emulator.serial_send_bytes(0, utf8.encode("\r"));
    setTimeout(() => emulator.serial_send_bytes(0, Uint8Array.of(0)), 300);
    await waitDone();
    for(const command of commands)
    {
        tail = "";
        emulator.serial_send_bytes(0, utf8.encode(command + "\n"));
        await waitDone();
    }
    await emulator.destroy();
    process.stdout.write("\n");
    if(opt.expect && !all.includes(opt.expect))
    {
        console.error(`[run] FAILED: output did not contain '${opt.expect}'`);
        process.exit(1);
    }
    if(opt.expect) console.error(`[run] ok: found '${opt.expect}'`);
    process.exit(0);
});

function waitDone()
{
    return new Promise((resolve) => {
        last = Date.now();
        const iv = setInterval(() => {
            const quiet = Date.now() - last;
            const at_prompt = /[$#%>] $/.test(tail.replace(/\x1b\[[0-9;?]*[A-Za-z]/g, ""));
            if((at_prompt && quiet > 400) || quiet > Number(opt.idle) * 1000)
            {
                clearInterval(iv);
                resolve();
            }
        }, 100);
    });
}
