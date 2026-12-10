# Security

adproof reads ad copy and prints findings. It was built to be safe to run on untrusted files and in CI.

## What it does and does not do

- **Zero dependencies.** Nothing is installed from npm, so there is no supply chain to compromise. Only Node's standard library is used.
- **No network by default.** The only network code is the optional `--landing` check, which fetches landing pages you list. The GitHub Action and the MCP server never fetch anything.
- **`--landing` guard rails:** http and https only; URLs with credentials are refused; localhost, private, link-local, carrier-grade NAT and cloud metadata addresses (such as 169.254.169.254) are refused unless you pass `--allow-private`; every redirect is re-checked; 10 second timeout, 3 MB cap, no cookies, no scripts run. DNS is resolved before the request, so a host that changes its answer between the check and the fetch (DNS rebinding) is a residual risk; run `--landing` only on URLs you trust.
- **No code execution from input.** Ad files are parsed as data. The only child process is `git diff` for `--changed`, run without a shell and with the ref validated.
- **Bounded input.** Files and stdin are capped at 2 MB, values at 20,000 characters, ads at 5,000 per file. Regular expressions avoid nested quantifiers, and a test feeds hostile input to prove checks stay fast.
- **MCP server:** reads files only inside the folder it was started in (symlinks resolved), caps message size, and does not fetch URLs.
- **GitHub Action:** inputs reach the script as environment variables, never interpolated into shell code. CI pins third-party actions by commit SHA and runs with read-only permissions.
- **HTML reports** escape all ad text and carry a Content Security Policy that blocks scripts and external requests.
- **`fix --write`** changes only the exact values it fixed, and only when each value appears once in the file. Anything ambiguous is reported, not guessed.

## Reporting a vulnerability

Please open a private security advisory on GitHub (Security tab, "Report a vulnerability") rather than a public issue.
