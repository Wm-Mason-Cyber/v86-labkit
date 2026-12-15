#!/usr/bin/env node
// Compile a lab's steps.md into steps.json for the page's guided-steps panel.
// Fails (exit 1) with a line number on anything it can't understand, so a typo
// shows up at build time instead of in front of a class.
//
//   labkit-steps.mjs labs/NAME/steps.md OUT.json
//
// Format (docs/LAB-AUTHORING.md, "Guided steps"):
//
//   # Title (ignored; the lab's TITLE is used)
//   Optional intro text, shown above the first step.
//
//   ## Step title
//   Instructions in Markdown: paragraphs, `code`, **bold**, *italics*,
//   [links](https://...), lists, and code blocks (indented or ```).
//
//   done: command ^ls -a\b         rules, all must hold after one command
//   answer: SPROCKET               an answer box; any answer line is accepted
//   hint: Hidden files start with a dot.     shown one at a time on request
//   where: host server             nudge if the student is somewhere else
//   try: ls -a club                commands for ./labkit.sh steps (not shown)

import fs from "node:fs";

const [src, out] = process.argv.slice(2);
if(!src || !out) { console.error("usage: labkit-steps.mjs steps.md out.json"); process.exit(2); }

const lines = fs.readFileSync(src, "utf8").replace(/\r\n?/g, "\n").split("\n");
const errors = [];
const fail = (n, msg) => errors.push(`${src}:${n}: ${msg}`);

// ---- Markdown (a small, safe subset) ------------------------------------------
const esc = (s) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

function inline(text)
{
    // Split out `code` first so nothing inside it is touched.
    return text.split(/(`[^`]+`)/).map((part) => {
        if(/^`[^`]+`$/.test(part)) return "<code>" + esc(part.slice(1, -1)) + "</code>";
        let h = esc(part);
        h = h.replace(/\[([^\]]+)\]\((https?:\/\/[^)\s]+)\)/g,
            (_, t, u) => `<a href="${u}" target="_blank" rel="noopener">${t}</a>`);
        h = h.replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>");
        h = h.replace(/(^|[^*\w])\*([^*\s][^*]*)\*/g, "$1<em>$2</em>");
        return h;
    }).join("");
}

function markdown(block)
{
    const html = [];
    let i = 0;
    const isBlank = (l) => /^\s*$/.test(l);
    while(i < block.length)
    {
        const l = block[i];
        if(isBlank(l)) { i++; continue; }
        if(/^```/.test(l))
        {
            const code = [];
            for(i++; i < block.length && !/^```/.test(block[i]); i++) code.push(block[i]);
            i++;
            html.push("<pre><code>" + esc(code.join("\n")) + "</code></pre>");
            continue;
        }
        if(/^( {4}|\t)/.test(l))
        {
            const code = [];
            while(i < block.length && (/^( {4}|\t)/.test(block[i]) || (isBlank(block[i]) && /^( {4}|\t)/.test(block[i + 1] || ""))))
                code.push(block[i++].replace(/^( {4}|\t)/, ""));
            html.push("<pre><code>" + esc(code.join("\n")) + "</code></pre>");
            continue;
        }
        const list = l.match(/^\s*([-*]|\d+\.)\s+/);
        if(list)
        {
            const tag = /\d/.test(list[1]) ? "ol" : "ul";
            const items = [];
            while(i < block.length && /^\s*([-*]|\d+\.)\s+/.test(block[i]))
            {
                let item = block[i++].replace(/^\s*([-*]|\d+\.)\s+/, "");
                while(i < block.length && /^\s{2,}\S/.test(block[i]) && !/^\s*([-*]|\d+\.)\s+/.test(block[i]))
                    item += " " + block[i++].trim();
                items.push("<li>" + inline(item) + "</li>");
            }
            html.push(`<${tag}>` + items.join("") + `</${tag}>`);
            continue;
        }
        const para = [];
        while(i < block.length && !isBlank(block[i]) && !/^```/.test(block[i]) && !/^( {4}|\t)/.test(block[i])
              && !/^\s*([-*]|\d+\.)\s+/.test(block[i]))
            para.push(block[i++].trim());
        html.push("<p>" + inline(para.join(" ")) + "</p>");
    }
    return html.join("\n");
}

// ---- rules ----------------------------------------------------------------------
function parseDone(arg, n)
{
    const m = arg.match(/^(\S+)\s*(.*)$/);
    if(!m) { fail(n, "done: needs a rule, e.g. 'done: command ^pwd$'"); return null; }
    const [, kind, rest] = m;
    switch(kind)
    {
        case "command":
            if(!rest) { fail(n, "done: command needs a pattern"); return null; }
            try { new RegExp(rest); } catch(e) { fail(n, `done: command pattern doesn't work: ${e.message}`); return null; }
            return { kind, pattern: rest };
        case "output":
            if(!rest) { fail(n, "done: output needs the text to look for"); return null; }
            return { kind, text: rest };
        case "success":
            if(rest) { fail(n, "done: success takes nothing after it"); return null; }
            return { kind };
        case "cwd":
            if(!rest) { fail(n, "done: cwd needs a folder, e.g. ~/club"); return null; }
            return { kind, path: rest.replace(/\/+$/, "") || "/" };
        case "user": case "host":
            if(!/^[a-z0-9_-]+$/i.test(rest)) { fail(n, `done: ${kind} needs one name`); return null; }
            return { kind, name: rest };
        case "file":
        {
            const f = rest.match(/^(\S+)(?:\s+contains\s+(.+))?$/);
            if(!f || !/^(\/|~)/.test(f[1])) { fail(n, "done: file needs a path starting with / or ~ (optionally: contains TEXT)"); return null; }
            return { kind, path: f[1], contains: f[2] ?? null };
        }
    }
    fail(n, `done: unknown rule '${kind}' (use command, output, success, cwd, user, host or file)`);
    return null;
}

function parseWhere(arg, n)
{
    const m = arg.match(/^(host|user|cwd)\s+(\S+)$/);
    if(!m) { fail(n, "where: use 'where: host NAME', 'where: user NAME' or 'where: cwd ~/folder'"); return null; }
    return { kind: m[1], value: m[1] === "cwd" ? (m[2].replace(/\/+$/, "") || "/") : m[2] };
}

// ---- document -------------------------------------------------------------------
const steps = [];
const intro = [];
let step = null, fence = false;
lines.forEach((line, idx) => {
    const n = idx + 1;
    if(/^```/.test(line)) fence = !fence;
    if(!fence)
    {
        if(/^# /.test(line) && !step) return;
        const h = line.match(/^## +(.+?)\s*#*\s*$/);
        if(h)
        {
            step = { title: h[1], body: [], rules: [], answers: [], hints: [], where: [], try: [], line: n };
            steps.push(step);
            return;
        }
        const d = line.match(/^(done|answer|hint|where|try):\s*(.*?)\s*$/);
        if(d)
        {
            if(!step) { fail(n, `${d[1]}: comes before the first '## Step' heading`); return; }
            const [, key, arg] = d;
            if(!arg) { fail(n, `${key}: is empty`); return; }
            if(key === "done") { const r = parseDone(arg, n); if(r) step.rules.push(r); }
            else if(key === "answer") step.answers.push(arg);
            else if(key === "hint") step.hints.push(arg);
            else if(key === "where") { const w = parseWhere(arg, n); if(w) step.where.push(w); }
            else step.try.push(arg);
            return;
        }
    }
    (step ? step.body : intro).push(line);
});
if(fence) fail(lines.length, "a ``` code block is never closed");
if(!steps.length) fail(1, "no steps: each step starts with a '## Title' line");

if(errors.length) { console.error(errors.join("\n")); process.exit(1); }

const json = {
    intro: markdown(intro),
    steps: steps.map((s) => ({
        title: s.title,
        html: markdown(s.body),
        rules: s.rules,
        answers: s.answers,
        hints: s.hints.map(inline),
        where: s.where,
        try: s.try,
    })),
};
fs.writeFileSync(out, JSON.stringify(json, null, 1));
const checked = steps.filter((s) => s.rules.length || s.answers.length).length;
const untested = steps.filter((s) => (s.rules.length || s.answers.length) && !s.try.length).map((s) => s.title);
console.log(`steps: ${steps.length} step(s), ${checked} checked automatically` +
    (untested.length ? `; no try: line (./labkit.sh steps can't test): ${untested.join(" | ")}` : ""));
