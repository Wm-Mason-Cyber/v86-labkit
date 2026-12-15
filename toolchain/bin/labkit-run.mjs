#!/usr/bin/env node
// Restore a lab snapshot headlessly, type commands into the student's shell,
// and print what comes back. Used to smoke-test a built lab.
//
//   labkit-run.mjs --lab hello -- 'whoami' 'sudo -n true || echo no-sudo'
//   labkit-run.mjs --state S.bin.zst --flat dist/flat --memory 256 -- 'ls'
//   labkit-run.mjs --lab hello --steps    test the lab's guided steps (steps.json):
//       types each step's try: commands and checks the step completes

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
        steps:   { type: "boolean", default: false },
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
    opt.hostname = manifest.hostname;
    if(opt.steps)
    {
        if(!manifest.steps) { console.error(`[steps] lab '${opt.lab}' has no steps.md`); process.exit(1); }
        opt.stepsSpec = JSON.parse(fs.readFileSync(path.join(dir, manifest.steps), "utf8"));
    }
}
if(opt.steps && !opt.stepsSpec) { console.error("--steps needs --lab"); process.exit(2); }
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

// Guided steps: the same tracker the page uses, fed the same output.
let tracker = null, stepOutput = "", stepsLib = null;
const fromGuest = new TextDecoder("utf-8");
if(opt.steps)
{
    stepsLib = createRequire(import.meta.url)(path.join(opt.root, "site/steps.js"));
    tracker = new stepsLib.Tracker(opt.stepsSpec, {
        mainHost: opt.hostname,
        readFile: async (p) => { try { return new TextDecoder().decode(await emulator.read_file(p)); } catch(e) { return null; } },
    });
}

let last = Date.now();
let tail = "";
let all = "";
emulator.add_listener("serial0-output-byte", (b) => {
    // raw bytes, so UTF-8 stays intact (--steps prints only a failed step's output)
    if(!tracker) process.stdout.write(Uint8Array.of(b));
    if(tracker)
    {
        const text = fromGuest.decode(Uint8Array.of(b), { stream: true });
        if(text) { tracker.feed(text); stepOutput += text; }
    }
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
    if(tracker) { await testSteps(utf8); return; }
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
            const plain = tail.replace(/\x1b\[[0-9;?]*[A-Za-z]/g, "");
            // A password prompt also waits for the next line (try: su - ta, then try: tapass).
            const at_prompt = /[$#%>] $/.test(plain) || /[Pp]assword[^\n]*: $/.test(plain);
            if((at_prompt && quiet > 400) || quiet > Number(opt.idle) * 1000)
            {
                clearInterval(iv);
                resolve();
            }
        }, 100);
    });
}

// ---- --steps: walk the lab's guided steps the way a student would ---------------
async function testSteps(utf8)
{
    const { steps } = opt.stepsSpec;
    let failed = 0, untested = 0;
    await tracker.settled();
    for(let i = 0; i < steps.length; i++)
    {
        const step = steps[i];
        const label = `${String(i + 1).padStart(2)}. ${step.title}`;
        if(tracker.current !== i) { console.error(`[steps] ${label}: SKIPPED (tracker is on step ${tracker.current + 1})`); failed++; continue; }
        const checked = step.rules.length || step.answers.length;
        if(!checked) { tracker.next(); console.error(`[steps] ${label}: reading step`); continue; }
        if(!step.try.length) { untested++; tracker.next(true); console.error(`[steps] ${label}: UNTESTED (no try: lines)`); continue; }
        stepOutput = "";
        for(const command of step.try)
        {
            tail = "";
            emulator.serial_send_bytes(0, utf8.encode(command + "\n"));
            await waitDone();
            await tracker.settled();
        }
        // An answer step passes if the try: commands printed one of the answers.
        if(step.answers.length)
        {
            const plain = stepsLib.stripAnsi(stepOutput).toLowerCase();
            const found = step.answers.find((a) => plain.includes(a.toLowerCase()));
            if(found) tracker.answer(found);
            else console.error(`[steps]     none of the answers (${step.answers.join(", ")}) appeared in the output`);
        }
        if(tracker.steps[i].done) console.error(`[steps] ${label}: ok`);
        else
        {
            failed++;
            const why = tracker.where ? ` (${tracker.where})` : "";
            console.error(`[steps] ${label}: FAILED${why}\n[steps]     rules: ${JSON.stringify(step.rules)}`);
            const out = stepsLib.stripAnsi(stepOutput).trimEnd().split("\n").slice(-25);
            console.error(out.map((l) => "[steps]     | " + l).join("\n"));
            tracker.next(true);
        }
    }
    await emulator.destroy();
    console.error(`[steps] ${steps.length - failed - untested} ok, ${failed} failed, ${untested} untested`);
    process.exit(failed ? 1 : 0);
}
