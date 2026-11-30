// Hooks on v86's fetch network backend. Used by the page (index.html) and by the
// headless runner (toolchain/bin/labkit-run.mjs), so both behave alike.
//
// v86's fetch adapter sends every guest HTTP request through adapter.fetch(url,
// opts). hookFetch wraps it to:
//
//   1. Keep terminal-friendly sites terminal-friendly. A browser won't let a
//      page set User-Agent, so curl's "curl/8.x" never reaches the site and
//      sites that pick text vs HTML by User-Agent send HTML. For those sites we
//      ask for the terminal version in the URL instead (TERMINAL_HINTS).
//   2. Enforce a lab's allowlist (lab.env ALLOW=...): anything else, including
//      a redirect that ends somewhere not allowed, gets a 403 the student sees
//      in curl. Scoping, not security: see docs/DECISIONS.md #6.
//
// Allowlist patterns: "host", "*.example.org" (subdomains and the domain),
// "host/path/" (only URLs under that path).
"use strict";

// ---- 1. terminal hints --------------------------------------------------------
// Each hint: which hosts, and how to rewrite a URL so the site answers as it
// would to curl. Add sites here as labs need them.
const TERMINAL_HINTS = [
    {
        // wttr.in documents "A: ignores the User-Agent and forces ANSI terminal
        // output". Options are letters in the query: /Paris?0q, /?0q&lang=fr.
        hosts: /(^|\.)wttr\.in$/,
        rewrite(u)
        {
            // Everything except images: even ?format=3 and /:help come wrapped in
            // HTML when the request looks like it came from a browser.
            if(u.pathname.endsWith(".png")) return;
            const parts = u.search ? u.search.slice(1).split("&") : [];
            const letters = parts.findIndex((p) => /^[0-9A-Za-z]+$/.test(p));
            if(letters >= 0) { if(!parts[letters].includes("A")) parts[letters] += "A"; }
            else parts.unshift("A");
            u.search = "?" + parts.join("&");
        },
    },
];

function terminalUrl(url)
{
    let u;
    try { u = new URL(url); } catch(e) { return url; }
    const hint = TERMINAL_HINTS.find((h) => h.hosts.test(u.hostname.toLowerCase()));
    if(!hint) return url;
    hint.rewrite(u);
    return u.href;
}

// ---- 2. allowlist ---------------------------------------------------------------
function allowMatcher(patterns)
{
    const rules = patterns.map((p) => {
        const slash = p.indexOf("/");
        const host = (slash < 0 ? p : p.slice(0, slash)).toLowerCase();
        const path = slash < 0 ? "/" : p.slice(slash);
        return host.startsWith("*.")
            ? { path, test: (h) => h === host.slice(2) || h.endsWith(host.slice(1)) }
            : { path, test: (h) => h === host };
    });
    return (url) => {
        let u;
        try { u = new URL(url); } catch(e) { return false; }
        return rules.some((r) => r.test(u.hostname.toLowerCase()) && u.pathname.startsWith(r.path));
    };
}

// ---- wiring ------------------------------------------------------------------------
// v86 assigns emulator.network_adapter during its async start-up. Intercept the
// assignment so the wrapper is in place before the guest runs a single instruction.
function wrapAdapterWhenCreated(emulator, wrap)
{
    let adapter = emulator.network_adapter;
    if(adapter) { wrap(adapter); return; }
    Object.defineProperty(emulator, "network_adapter", {
        configurable: true, enumerable: true,
        get: () => adapter,
        set: (a) => { adapter = a; if(a) wrap(a); },
    });
}

// options: { allow: [patterns] | null, corsProxy: "https://proxy/?url=" | undefined }
function hookFetch(adapter, options = {})
{
    const { allow, corsProxy } = options;
    const allowed = allow && allow.length ? allowMatcher(allow) : () => true;
    const realFetch = adapter.fetch;
    // With a CORS proxy, v86 asks for corsProxy + encodeURIComponent(target).
    const unwrap = (url) => corsProxy && url.startsWith(corsProxy)
        ? decodeURIComponent(url.slice(corsProxy.length)) : url;
    const wrap = (target) => corsProxy ? corsProxy + encodeURIComponent(target) : target;
    const refuse = (url) => new Response(
        "That page is out of bounds for this lab:\n\n    " + url + "\n\n" +
        "This lab can reach:\n" + allow.map((p) => "    " + p + "\n").join(""),
        { status: 403, statusText: "Out of bounds for this lab",
          headers: { "Content-Type": "text/plain; charset=utf-8" } });

    adapter.fetch = async (url, opts) => {
        const wanted = unwrap(url);
        if(!allowed(wanted)) return refuse(wanted);
        const resp = await realFetch(wrap(terminalUrl(wanted)), opts);
        if(resp.redirected && resp.url && !allowed(unwrap(resp.url))) return refuse(unwrap(resp.url));
        return resp;
    };
}

var LabkitFetch = { hookFetch, wrapAdapterWhenCreated, allowMatcher, terminalUrl, TERMINAL_HINTS };
if(typeof module !== "undefined") module.exports = LabkitFetch;
