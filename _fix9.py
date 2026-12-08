from pathlib import Path
# broad sweep: fix broken template literals like " ? ${...} : " and " ${...} ·  " patterns from earlier bad generation
import re, glob, os
for p in Path('frontend/src').rglob('*.jsx'):
    t = p.read_text(encoding='utf-8')
    orig = t
    # fix ` ? ${...} ... : '...'` missing opening backtick in subtitle cases
    t = t.replace("subtitle={data?.student ? ${data.student.displayName}", "subtitle={data?.student ? `${data.student.displayName}")
    t = t.replace("subtitle={data?.teacher ? ${data.teacher.displayName}", "subtitle={data?.teacher ? `${data.teacher.displayName}")
    # generic: prop={cond ? ${expr} ... 'lit'} -> prop={cond ? `${expr} ... 'lit'`} is risky; do targeted
    if t != orig:
        p.write_text(t,encoding='utf-8')
        print('fixed',p)
