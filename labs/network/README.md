# Lab: Network check

Basic network tools (`ip`, `getent`, `dig`, `ping`, `curl`, `wget`) plus a
`net-check` command. It's also the quickest way to find out **what a given
school's network allows**: open the lab, run `net-check`, and read which layers
pass.

Accounts: `student` / `studentpass` (no sudo).

## How the network works

v86 gives the guest a virtual network card. What sits on the other end is the
**backend**, chosen when the page loads:

| Backend | What the guest can do | Needs | Filter-friendly? |
| --- | --- | --- | --- |
| `fetch` (default here) | Plain `http://` requests; the browser makes them for real. The target site must allow CORS. No HTTPS from the guest | Nothing extra | **Most likely**: looks like ordinary HTTPS page traffic |
| `wisp` | Real TCP, including `https://`, `git`, etc. Real DNS (over HTTPS) | WebSockets to a WISP server (public one by Mercury Workshop) | Often blocked |
| `relay` | Raw ethernet through a relay | WebSockets to `relay.widgetry.org` (public, throttled) | Often blocked |

Labs can switch between `fetch` and `wisp` for one page load with `&net=wisp`
(this one can't, because its allowlist only works with `fetch`; remove `ALLOW=`
from `lab.env` to try it).
Both use v86's built-in virtual router, so the guest has a fixed address
(`192.168.86.100`, gateway `192.168.86.1`) and no DHCP is involved. `relay` is a
real network with its own DHCP, so a lab has to be *built* with `NETWORK=relay`
to use it. Running your own server
(for example a WISP server or a CORS proxy on a school machine) works too:
`&net=wisps://your.server/` or `&net=fetch:https://your.proxy/?url=`.

### Things that will surprise students (good discussion material)

- **`ping` always works** with `fetch` and `wisp`: the emulator answers ICMP itself.
- **With `fetch`, every DNS name resolves to `192.168.87.1`.** That's a
  placeholder; the real lookup happens in the browser when the HTTP request goes out.
- **`curl https://…` fails with `fetch`**: only port 80 is carried. On an `https://`
  page (GitHub Pages) the browser upgrades the request to HTTPS for you, so
  `curl http://raw.githubusercontent.com/...` is actually fetched securely.
- **wttr.in may fail with `fetch`** if it doesn't send CORS headers;
  `raw.githubusercontent.com` does, so file downloads work. Host lab download
  files in a GitHub repo and fetch them from `raw.githubusercontent.com`.

## wttr.in and other "curl-friendly" sites

Some sites send plain text to `curl` and HTML to browsers, deciding by the
`User-Agent` header. With `fetch`, the browser makes the request and won't let
the page set `User-Agent`, so those sites would answer with HTML. The page
fixes this per site in `site/fetch-hooks.js` (`TERMINAL_HINTS`): for wttr.in it
adds wttr.in's own `A` option ("force ANSI terminal output"), so `curl wttr.in`
shows the usual coloured report. This lab's terminal is 125 columns wide to fit it.

## Allowlist

`lab.env` sets `ALLOW="wttr.in raw.githubusercontent.com"`. Requests anywhere else
get an HTTP 403 page from the lab itself ("out of bounds for this lab"), which
`curl` prints. `net-check` step 7 confirms it. Because the page enforces it,
this lab refuses `?net=wisp`. It's scoping, not security (docs/DECISIONS.md #6).

## Files

- `Dockerfile`: installs `dig`, adds `net-check`
- `net-check`: the layered test script (`net-check [download-url]`)
- `files/home/README.txt`: the student's guided steps
- `motd.txt`: welcome text shown above the prompt when the lab opens
- `lab.env`: hostname `netlab`, `NETWORK=fetch`
