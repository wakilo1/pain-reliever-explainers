#!/usr/bin/env python3
"""Verify one or more PEBC lesson chapters for JS syntax, TIMINGS/beat sync, and Impeccable cleanliness."""
import sys, os, re, json, subprocess, tempfile

REPO = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
IMPECCABLE = "/home/ubuntu/.agents/skills/impeccable/scripts/impeccable"

def verify_chapter(slug):
    ch_dir = os.path.join(REPO, slug)
    idx = os.path.join(ch_dir, "index.html")
    tim = os.path.join(ch_dir, "audio", "fr", "timings.js")
    if not os.path.isfile(idx):
        return False, f"{slug}: missing index.html"
    html = open(idx, encoding="utf-8").read()

    # 1. JS syntax check on inline <script> blocks
    scripts = [s for s in re.findall(r'<script(?![^>]*\bsrc=)[^>]*>(.*?)</script>', html, flags=re.S) if s.strip()]
    if not scripts:
        return False, f"{slug}: no inline chapter script found"
    for i, code in enumerate(scripts):
        with tempfile.NamedTemporaryFile("w", suffix=".js", delete=False, encoding="utf-8") as f:
            f.write(code)
            tmp = f.name
        try:
            r = subprocess.run(["node", "--check", tmp], capture_output=True, text=True)
            if r.returncode != 0:
                return False, f"{slug}: JS syntax error:\n{r.stderr.strip()}"
        finally:
            os.unlink(tmp)

    # 2. Verify TIMINGS beat IDs and marks referenced in m('...')
    if os.path.isfile(tim):
        t_raw = open(tim, encoding="utf-8").read()
        t_json_str = re.sub(r'^.*?window\.TIMINGS\s*=\s*', '', t_raw, flags=re.S).rstrip().rstrip(';')
        timings = json.loads(t_json_str)
        script_all = "\n".join(scripts)
        # Every timed beat ID must still exist in BEATS
        for bid in timings.keys():
            if f"'{bid}'" not in script_all and f'"{bid}"' not in script_all:
                return False, f"{slug}: TIMINGS beat '{bid}' missing from chapter script!"
        # Every m('mark') call must exist in at least one TIMINGS beat's marks
        all_marks = set()
        for v in timings.values():
            all_marks.update(v.get("marks", {}).keys())
        used_marks = set(re.findall(r"\bm\(\s*['\"]([^'\"]+)['\"]", script_all))
        missing = used_marks - all_marks
        if missing:
            return False, f"{slug}: unknown m() marks not in timings.js: {sorted(missing)}"

    # 3. Impeccable detector check
    if os.path.isfile(IMPECCABLE):
        r = subprocess.run([IMPECCABLE, "detect", "--json", idx], capture_output=True, text=True)
        if r.returncode not in (0,):
            return False, f"{slug}: impeccable findings:\n{r.stdout.strip()}"

    return True, f"{slug}: PASS"

if __name__ == "__main__":
    slugs = sys.argv[1:]
    if not slugs:
        print("Usage: verify_chapter.py <slug1> [slug2 ...]")
        sys.exit(2)
    failed = 0
    for s in slugs:
        ok, msg = verify_chapter(s.strip("/"))
        print(msg)
        if not ok:
            failed += 1
    sys.exit(1 if failed else 0)
