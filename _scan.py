from pathlib import Path
import re
root = Path('frontend/src')
# fix patterns like api.get(/school/...) or api.post(/school/...) missing quotes
def fix_text(t):
    # api.get(/school/classes/) -> api.get('/school/classes')
    # but be careful not to break valid code. Our broken ones look like api.get(/school/classes/...)
    def repl(m):
        inner = m.group(1)
        return "api.get('/school/" + inner + "')"
    t2 = re.sub(r"api\.get\(/school/([^)\s]+)\)", repl, t)
    def repl2(m):
        inner = m.group(1)
        return "api.delete(`/school/" + inner + "`)" if "${" in inner else "api.delete('/school/" + inner + "')"
    # handle delete/post/patch with possible template vars written badly
    # common broken: api.delete(/school/timetable/); (missing id) - need to inspect
    return t2

for p in root.rglob('*.jsx'):
    t = p.read_text(encoding='utf-8')
    # find suspicious /school/...
    bad = re.findall(r"api\.(get|post|delete|patch)\(/school/[^)]*\)", t)
    if bad:
        print('BAD', p, bad[:3])
