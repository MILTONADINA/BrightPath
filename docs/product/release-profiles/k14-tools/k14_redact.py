"""Build the K14 reviewer's redacted R5 extract: only the parts brief v2 section 5 allows."""
import re, sys
src, brief, out = sys.argv[1:4]
text = open(src).read()
b = open(brief).read()
sec3 = b.split('## 3. Decided amendments', 1)[1].split('\n## 4', 1)[0]
anchors = set(re.findall(r'#([a-z0-9-]+)', sec3)) | {'lb-06-k14', 'lb-06-f14', 'owner-doc-001-q4'}
lines = text.split('\n')
def slug(h): return re.sub(r'[^a-z0-9-]', '', h.strip().lower().replace(' ', '-'))
# split into blocks by headings
blocks, cur = [], None
for ln in lines:
    m = re.match(r'^(#{2,4}) (.*)$', ln)
    if m:
        cur = {'level': len(m.group(1)), 'title': m.group(2), 'body': []}; blocks.append(cur)
    elif cur is not None:
        cur['body'].append(ln)
def paras(body):
    out, buf = [], []
    for ln in body:
        if ln.strip() == '':
            if buf: out.append('\n'.join(buf)); buf = []
        else: buf.append(ln)
    if buf: out.append('\n'.join(buf))
    return out
DROP = ('**Rationale.**', '**Problem found.**', '**Owner action.**')
res = ['# OWNER_DECISIONS_2026-10-07.md — K14 redacted extract (R5)', '',
       'Built mechanically by k14_redact.py from the full record. It contains only the parts brief v2 section 5 allows.',
       'Rationale, Problem found and Owner action paragraphs, the Start here, Mandate, Contents and judge Problem-found text,',
       'the LB-06-F01 draft-row sentences, the counts in the LB-06-F03 Decision and PENDING-BOUND-EDITS item (5) are removed.', '']
found = set()
for blk in blocks:
    t, s = blk['title'], slug(blk['title'])
    if blk['level'] == 2 and t in ('How to read this record', 'Calendar vocabulary'):
        res += ['## ' + t] + blk['body']; continue
    if blk['level'] in (3, 4) and s in anchors:
        found.add(s)
        keep = []
        for p in paras(blk['body']):
            if p.startswith(DROP): continue
            if s == 'lb-06-f01':
                p = ' '.join(x for x in re.split(r'(?<=\.)\s+', p) if "draft rows" not in x and "draft batch row" not in x)
            if s == 'pending-bound-edits' and p.startswith('**Decision.**'):
                p = re.sub(r'\(5\).*?(?=\(6\)|$)', '(5) [redacted for K14 blindness] ', p, flags=re.S)
            if s == 'lb-06-f03' and p.startswith('**Decision.**'):
                p = re.sub(r'(?<![\w-])\d[\d,]*(?![\w-])', '[count redacted]', p)
            keep.append(p)
        res += ['#' * blk['level'] + ' ' + t, ''] + [k + '\n' for k in keep]
open(out, 'w').write('\n'.join(res) + '\n')
missing = sorted(anchors - found)
print('anchors', len(anchors), 'found', len(found), 'missing', missing)
