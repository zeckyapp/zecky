#!/usr/bin/env python3
"""Check that every inline script on the site is allowed by its page's CSP.

Each page carries its Content-Security-Policy in a meta tag, with the SHA-256
of its inline script. If a script is edited and the hash is not updated, the
browser silently blocks the script. This check fails instead, so the mistake
is caught before it goes live.

Usage: python3 scripts/check-csp.py        (check, exit 1 on a mismatch)
       python3 scripts/check-csp.py --fix  (rewrite the hashes in place)
"""
import base64, glob, hashlib, re, sys

FIX = "--fix" in sys.argv
SCRIPT = re.compile(r"<script(?![^>]*\bsrc=)[^>]*>(.*?)</script>", re.S)
CSP = re.compile(r'(<meta http-equiv="Content-Security-Policy" content=")([^"]*)(")')

def digest(code):
    return base64.b64encode(hashlib.sha256(code.encode("utf-8")).digest()).decode()

bad = 0
for path in sorted(glob.glob("**/*.html", recursive=True)):
    text = open(path, encoding="utf-8").read()
    scripts = SCRIPT.findall(text)
    m = CSP.search(text)
    if not scripts:
        continue
    if not m:
        print(f"{path}: inline script but no CSP meta tag")
        bad += 1
        continue
    policy = m.group(2)
    src = re.search(r"script-src([^;]*)", policy)
    allowed = set(re.findall(r"'sha256-([^']+)'", src.group(1) if src else ""))
    need = [digest(s) for s in scripts]
    missing = [h for h in need if h not in allowed]
    if not missing:
        continue
    if FIX and src:
        kept = re.sub(r"\s*'sha256-[^']+'", "", src.group(1))
        new_src = "script-src" + kept + "".join(f" 'sha256-{h}'" for h in need)
        policy = policy.replace(src.group(0), new_src)
        text = text[: m.start(2)] + policy + text[m.end(2):]
        open(path, "w", encoding="utf-8").write(text)
        print(f"{path}: hashes updated")
    else:
        print(f"{path}: script hash not in CSP: {', '.join(missing)}")
        bad += 1

if bad:
    print(f"\n{bad} page(s) would have their script blocked. Run: python3 scripts/check-csp.py --fix")
    sys.exit(1)
print("CSP check: every inline script is allowed.")
