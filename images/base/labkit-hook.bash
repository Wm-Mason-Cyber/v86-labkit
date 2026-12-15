# labkit: tell the web page what the student just did, for guided steps.
# Sourced from /etc/bash.bashrc, so every interactive bash runs it: the
# autologin shell, `su - ta`, `bash`, and shells on lab machines reached by ssh.
#
# It writes invisible OSC 777 sequences to the terminal; the page reads them
# (site/steps.js) and xterm.js ignores them. Fields are NUL-separated, base64:
#
#   ESC ] 777;labkit;run;<command line>                         a command starts
#   ESC ] 777;labkit;prompt;<status user host cwd home ran>     back at the prompt
#
# This reports progress, it doesn't prove it: a student can print these too.
# It sets PROMPT_COMMAND and a DEBUG trap; a lab that needs either for itself
# should leave guided steps out (see docs/DECISIONS.md #11).

case $- in *i*) ;; *) return ;; esac

__labkit_b64() { printf '%s\0' "$@" | base64 -w0; }

# Before each command line runs (DEBUG trap): report it once, with the whole
# line from history (BASH_COMMAND would only give the first simple command).
__labkit_preexec() {
    [ -n "${COMP_LINE:-}" ] && return               # Tab completion, not a command
    [ "$BASH_COMMAND" = __labkit_prompt ] && return  # the prompt hook itself
    [ -n "${__labkit_armed:-}" ] || return           # only the first command of a line
    __labkit_armed=
    __labkit_ran=1
    local line
    line=$(HISTTIMEFORMAT='' history 1)
    line=${line#*[0-9]  }
    printf '\033]777;labkit;run;%s\007' "$(__labkit_b64 "$line")"
}

# Back at the prompt: flush writes (so the page can read the student's files
# through v86's 9p filesystem), then report where the student is.
__labkit_prompt() {
    local status=$?
    sync 2>/dev/null
    printf '\033]777;labkit;prompt;%s\007' \
        "$(__labkit_b64 "$status" "${USER:-$(id -un)}" "$HOSTNAME" "$PWD" "$HOME" "${__labkit_ran:-0}")"
    __labkit_ran=0
    __labkit_armed=1
}

PROMPT_COMMAND=__labkit_prompt
trap __labkit_preexec DEBUG
