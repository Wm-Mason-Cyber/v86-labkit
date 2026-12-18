// Guided steps: follow what the student does in the terminal and work out which
// step of the lab they're on. Used by the page (index.html) and by the headless
// step tester (toolchain/bin/labkit-run.mjs --steps), so both agree.
//
// The guest's shell reports each command with invisible OSC 777 sequences
// (images/base/labkit-hook.bash):
//
//   ESC ] 777;labkit;run;<b64>     a command line starts      fields: line
//   ESC ] 777;labkit;prompt;<b64>  back at the prompt         fields: status user host cwd home ran
//
// Fields are NUL-separated and base64-encoded. Everything the terminal prints
// between "run" and "prompt" is that command's output.
//
// A lab's steps come from labs/NAME/steps.md, compiled at build time to
// steps.json by toolchain/bin/labkit-steps.mjs (format: docs/LAB-AUTHORING.md).
// Only the current step is checked, so practice that repeats a command can't
// skip ahead by itself.
"use strict";

const OSC_START = "\x1b]777;labkit;";
const OSC_END = "\x07";
const MAX_OUTPUT = 64 * 1024;

// Shown while a program that takes over the terminal is running.
const PROGRAM_TIPS = {
    nano:    "In nano: Ctrl+O then Enter saves, Ctrl+X leaves.",
    less:    "In less: Space pages down, b pages up, /word searches, q quits.",
    man:     "In man: Space pages down, /word searches, q quits.",
    python3: "In the >>> shell: exit() or Ctrl+D leaves.",
    python:  "In the >>> shell: exit() or Ctrl+D leaves.",
    vi:      "In vi: press Esc, then type :q! and Enter to leave without saving.",
    vim:     "In vim: press Esc, then type :q! and Enter to leave without saving.",
    top:     "In top: q quits.",
    sleep:   "Ctrl+C stops it.",
    ping:    "Ctrl+C stops it (ping -c 4 stops by itself).",
    cat:     null,
};

function stripAnsi(s)
{
    return s
        .replace(/\x1b\][^\x07\x1b]*(\x07|\x1b\\)/g, "")       // OSC (titles etc.)
        .replace(/\x1b\[[0-9;?]*[ -\/]*[@-~]/g, "")            // CSI (colours, cursor)
        .replace(/\x1b[()][0-9A-Za-z]|\x1b[=>78]/g, "")
        .replace(/\r/g, "");
}

function decodeFields(b64)
{
    const bin = atob(b64);
    const bytes = new Uint8Array(bin.length);
    for(let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    const fields = new TextDecoder().decode(bytes).split("\0");
    if(fields[fields.length - 1] === "") fields.pop();
    return fields;
}

// "~/club" for /home/student/club when home is /home/student
function tildePath(path, home)
{
    if(home && (path === home || path.startsWith(home + "/"))) return "~" + path.slice(home.length);
    return path;
}
function expandTilde(path, home)
{
    if(path === "~" || path.startsWith("~/")) return home + path.slice(1);
    return path;
}

// The first word of a command line that names a program, skipping sudo/env/time.
function programOf(line)
{
    const words = line.trim().split(/\s+/);
    while(words.length && /^(sudo|env|time|nice|exec|[A-Za-z_][A-Za-z0-9_]*=.*)$/.test(words[0])) words.shift();
    return (words[0] || "").replace(/^.*\//, "");
}

class Tracker
{
    // spec: steps.json. options:
    //   readFile(path) -> Promise<string|null>   (guest file, null if missing)
    //   mainHost: the lab's hostname; other hosts are lab machines under /machines/NAME
    //   onChange(): called whenever something the panel shows changes
    constructor(spec, options = {})
    {
        this.spec = spec;
        // command / answer: what finished the step (the page echoes it back)
        this.steps = spec.steps.map(() => ({ done: false, rulesMet: false, answered: false, skipped: false,
                                             command: null, answer: null }));
        this.readFile = options.readFile || (async () => null);
        this.mainHost = options.mainHost || null;
        this.onChange = options.onChange || (() => {});
        this.current = 0;       // first step not yet done
        this.where = null;      // "you're in the wrong place" message for the current step
        this.tip = null;        // tip for the program now running
        this.running = null;    // command line now running
        this.here = null;       // last prompt: { status, user, host, cwd, home }
        this.lastDone = null;   // index of the step that just finished (for a flash)
        this._pending = "";     // text that may hold the start of an OSC sequence
        this._output = "";
        this._capturing = false;
        this._queue = Promise.resolve();
    }

    get finished() { return this.current >= this.steps.length; }

    // Feed text the guest printed (already UTF-8 decoded). Returns nothing; the
    // terminal gets the same text unchanged (xterm.js ignores OSC 777).
    feed(text)
    {
        let s = this._pending + text;
        this._pending = "";
        for(;;)
        {
            const start = s.indexOf(OSC_START);
            if(start < 0)
            {
                // Keep a trailing partial "ESC ] 777;labkit;" for the next chunk.
                const esc = s.lastIndexOf("\x1b");
                if(esc >= 0 && OSC_START.startsWith(s.slice(esc))) { this._pending = s.slice(esc); s = s.slice(0, esc); }
                this._addOutput(s);
                return;
            }
            const end = s.indexOf(OSC_END, start);
            if(end < 0) { this._addOutput(s.slice(0, start)); this._pending = s.slice(start); return; }
            this._addOutput(s.slice(0, start));
            const body = s.slice(start + OSC_START.length, end);
            s = s.slice(end + 1);
            const semi = body.indexOf(";");
            const kind = semi < 0 ? body : body.slice(0, semi);
            let fields;
            try { fields = decodeFields(semi < 0 ? "" : body.slice(semi + 1)); }
            catch(e) { continue; }   // not ours, or mangled: ignore
            // Which output belongs to which command is decided here, in stream
            // order; checking the rules (which may read files) happens after.
            let output = null;
            if(kind === "run") { this._capturing = true; this._output = ""; }
            else if(kind === "prompt") { output = this._output; this._capturing = false; this._output = ""; }
            this._queue = this._queue.then(() => this._event(kind, fields, output)).catch((e) => console.error("steps:", e));
        }
    }

    // Wait until every event fed so far has been handled (for the tester).
    settled() { return this._queue; }

    _addOutput(text)
    {
        if(!this._capturing || !text) return;
        if(this._output.length < MAX_OUTPUT) this._output += text;
    }

    async _event(kind, fields, output)
    {
        if(kind === "run")
        {
            this.running = fields[0] || "";
            const prog = programOf(this.running);
            this.tip = /&\s*$/.test(this.running) ? null : (PROGRAM_TIPS[prog] || null);
            this.onChange();
            return;
        }
        if(kind !== "prompt") return;
        const [status, user, host, cwd, home, ran] = fields;
        this.here = { status: Number(status), user, host, cwd, home };
        const last = ran === "1" && this.running !== null
            ? { line: this.running, output: stripAnsi(output || ""), status: Number(status) }
            : null;
        this.running = null;
        this.tip = null;
        this.lastDone = null;
        if(!this.finished)
        {
            const st = this.steps[this.current];
            const step = this.spec.steps[this.current];
            if(!st.rulesMet && step.rules.length && await this._rulesHold(step.rules, last))
            {
                st.rulesMet = true;
                st.command = last ? last.line : null;
            }
            this._maybeFinish();
        }
        this.where = this.finished ? null : this._whereMessage(this.spec.steps[this.current].where);
        this.onChange();
    }

    async _rulesHold(rules, last)
    {
        const here = this.here;
        // A command that matches but fails (ls -a club from the wrong folder)
        // doesn't count, unless an output rule says what to see: that's how a
        // step asks for an expected failure ("Permission denied").
        if(last && last.status !== 0 && rules.some(r => r.kind === "command")
           && !rules.some(r => r.kind === "output"))
            return false;
        for(const r of rules)
        {
            let ok = false;
            switch(r.kind)
            {
                case "command": ok = !!last && new RegExp(r.pattern).test(last.line.trim()); break;
                case "output":  ok = !!last && last.output.includes(r.text); break;
                case "success": ok = !!last && last.status === 0; break;
                case "cwd":     ok = here.cwd === expandTilde(r.path, here.home); break;
                case "user":    ok = here.user === r.name; break;
                case "host":    ok = here.host === r.name; break;
                case "file":
                {
                    const content = await this.readFile(this._guestPath(expandTilde(r.path, here.home)));
                    ok = content !== null && (r.contains == null || content.includes(r.contains));
                    break;
                }
            }
            if(!ok) return false;
        }
        return true;
    }

    // Lab machines are namespaces whose files live under /machines/NAME in the
    // one filesystem the page can read.
    _guestPath(path)
    {
        const h = this.here && this.here.host;
        if(this.mainHost && h && h !== this.mainHost) return "/machines/" + h + path;
        return path;
    }

    _whereMessage(where)
    {
        if(!where || !where.length || !this.here) return null;
        const here = this.here, parts = [];
        for(const w of where)
        {
            if(w.kind === "host" && here.host !== w.value)
                parts.push(`on ${w.value} (you're on ${here.host})`);
            if(w.kind === "user" && here.user !== w.value)
                parts.push(`as ${w.value} (you're ${here.user})`);
            if(w.kind === "cwd" && here.cwd !== expandTilde(w.value, here.home))
                parts.push(`in ${w.value} (you're in ${tildePath(here.cwd, here.home)})`);
        }
        return parts.length ? "This step happens " + parts.join(", ") + "." : null;
    }

    _maybeFinish()
    {
        const i = this.current;
        const st = this.steps[i], step = this.spec.steps[i];
        const rulesOk = !step.rules.length || st.rulesMet;
        const answerOk = !step.answers.length || st.answered;
        // A step with nothing to check is finished with the Next button.
        if(!step.rules.length && !step.answers.length) return;
        if(rulesOk && answerOk) this._complete(i);
    }

    _complete(i, skipped)
    {
        this.steps[i].done = true;
        this.steps[i].skipped = !!skipped;
        this.lastDone = i;
        while(this.current < this.steps.length && this.steps[this.current].done) this.current++;
        this.where = this.finished ? null : this._whereMessage(this.spec.steps[this.current].where);
    }

    // The student typed an answer for the current step. Returns true if right.
    answer(text)
    {
        if(this.finished) return false;
        const step = this.spec.steps[this.current];
        const norm = (s) => s.trim().replace(/\s+/g, " ").toLowerCase();
        if(!step.answers.some((a) => norm(a) === norm(text))) return false;
        this.steps[this.current].answered = true;
        this.steps[this.current].answer = text.trim();
        this._maybeFinish();
        this.onChange();
        return true;
    }

    // Next on a reading step, or Skip on any step.
    next(skip)
    {
        if(this.finished) return;
        const step = this.spec.steps[this.current];
        const reading = !step.rules.length && !step.answers.length;
        if(!reading && !skip) return;
        this._complete(this.current, skip && !reading);
        this.onChange();
    }
}

var LabkitSteps = { Tracker, stripAnsi, programOf, tildePath, PROGRAM_TIPS };
if(typeof module !== "undefined") module.exports = LabkitSteps;
