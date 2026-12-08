from pathlib import Path
# Scan for remaining obvious broken template-literal artifacts
import re
for p in Path('frontend/src').rglob('*.jsx'):
    t=p.read_text(encoding='utf-8')
    # lines with setSuccess/setError containing ) but no backtick and has ${ or looks broken
    for i,line in enumerate(t.split('\n'),1):
        if ('setSuccess(' in line or 'setError(' in line) and '${' not in line and ('admitted' in line.lower() or 'saved' in line.lower() or 'created' in line.lower()):
            if '`' not in line:
                print(p, i, line.strip()[:120])
        if 'className={grid ' in line or 'className={flex ' in line:
            print('CLASS', p, i, line.strip()[:120])
        if re.search(r"subtitle=\{[^`]*\$\{", line) and '`' not in line:
            print('SUB', p, i, line.strip()[:120])
