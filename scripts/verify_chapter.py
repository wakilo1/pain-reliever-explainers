#!/usr/bin/env python3
"""Verify one or more PEBC lesson chapters for JS syntax, TIMINGS/beat sync, Atelier v4 hygiene, and Impeccable cleanliness."""
import sys, os, re, json, subprocess, tempfile

REPO = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
IMPECCABLE = "/home/ubuntu/.agents/skills/impeccable/scripts/impeccable"

FORBIDDEN_SVG_EMOJI = ["🚨", "⚠", "★", "✗"]

def verify_chapter(slug, atelier=False):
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
    script_all = "\n".join(scripts)
    for code in scripts:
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
        for bid in timings.keys():
            if f"'{bid}'" not in script_all and f'"{bid}"' not in script_all:
                return False, f"{slug}: TIMINGS beat '{bid}' missing from chapter script!"
        all_marks = set()
        for v in timings.values():
            all_marks.update(v.get("marks", {}).keys())
        used_marks = set(re.findall(r"\bm\(\s*['\"]([^'\"]+)['\"]", script_all))
        missing = used_marks - all_marks
        if missing:
            return False, f"{slug}: unknown m() marks not in timings.js: {sorted(missing)}"

    # 3. Strict Clinical Atelier v4 checks (when --atelier is passed)
    if atelier:
        if "studioCard(" in script_all:
            return False, f"{slug}: legacy studioCard() still present (replace with AT.* helpers)"
        if "AT.mood" not in script_all and "AT.moodTrack" not in script_all and "setMood(" not in script_all:
            return False, f"{slug}: missing AT.mood / AT.moodTrack atmospheric mood declarations"
        # Check for forbidden emoji glyphs in SVG text arguments
        svg_strings = re.findall(r"(?:AT\.(?:text|fitText|header|caption|twoCol|table|steps|summary2x2)|medFitBoxText|medLabel|\bT\()\s*[^\n]*", script_all)
        for line in svg_strings:
            for em in FORBIDDEN_SVG_EMOJI:
                if em in line:
                    return False, f"{slug}: forbidden Unicode/emoji glyph '{em}' in SVG UI text (use AT.icon instead)"
        # Verify 100% pebcMcq IDs preserved against main branch
        try:
            main_html = subprocess.check_output(
                ["git", "-C", REPO, "show", f"main:{slug}/index.html"],
                stderr=subprocess.DEVNULL
            ).decode("utf-8", errors="replace")
            main_mcqs = sorted(re.findall(r"pebcMcq\(\s*['\"]([^'\"]+)['\"]\s*\)", main_html))
            curr_mcqs = sorted(re.findall(r"pebcMcq\(\s*['\"]([^'\"]+)['\"]\s*\)", script_all))
            if main_mcqs != curr_mcqs:
                return False, f"{slug}: pebcMcq() IDs changed! main={len(main_mcqs)} vs current={len(curr_mcqs)}"
        except Exception:
            pass

    # 4. Impeccable detector check
    if os.path.isfile(IMPECCABLE):
        r = subprocess.run([IMPECCABLE, "detect", "--json", idx], capture_output=True, text=True)
        if r.returncode not in (0,):
            return False, f"{slug}: impeccable findings:\n{r.stdout.strip()}"

    return True, f"{slug}: PASS"

if __name__ == "__main__":
    args = sys.argv[1:]
    atelier = False
    if "--atelier" in args:
        atelier = True
        args = [a for a in args if a != "--atelier"]
    if not args:
        print("Usage: verify_chapter.py [--atelier] <slug1> [slug2 ...]")
        sys.exit(2)
    failed = 0
    for s in args:
        ok, msg = verify_chapter(s.strip("/"), atelier=atelier)
        print(msg)
        if not ok:
            failed += 1
    sys.exit(1 if failed else 0)
