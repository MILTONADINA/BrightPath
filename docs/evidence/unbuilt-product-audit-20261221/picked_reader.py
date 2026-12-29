"""Delegates picked by a string name, and reviewed traces through them (spec.md W-9)."""
import posixpath
import re

import read_tree

# a database handle indexed by a variable: `(tx as unknown as Record<..>)[name]` or `tx[table]`
PICKS = re.compile(r'\b(?:tx|prisma|db|client)\s+as\s[^;{}]*?\)\s*\[\s*[A-Za-z_]|\b(?:tx|prisma|db|client)\[\s*[A-Za-z_]')
INSERTS = re.compile(r'\b\w+\s*\.\s*(?:create|createMany|upsert)\s*\(')
RESTORE = 'backend/src/backup/'  # re-inserts exported rows; creates nothing new
IMPORT = re.compile(r"""\bfrom\s+['"](\.[^'"]+)['"]""")


def imports(path, code):
    return {posixpath.normpath(posixpath.join(posixpath.dirname(path), target)) + '.ts'
            for target in IMPORT.findall(code)}


def doubts(facts, sources, product):
    """product: path -> comment-free code. Doubt each table named around a picker that inserts."""
    pickers = {p for p, code in product.items()
               if not p.startswith(RESTORE) and PICKS.search(code) and INSERTS.search(code)}
    around = pickers | {p for p, code in product.items() if imports(p, code) & pickers}
    for path in sorted(around):
        for name, model in facts.known.items():
            m = re.search(r"""['"](?:""" + re.escape(name) + '|' + re.escape(model['table']) + r""")['"]""",
                          product[path])
            if m:
                facts.add(name, 'doubts', path, sources[path], m.start(), 'named to a delegate picked by string')


def reviewed(anchors, sources, product):
    """Citations of a hand trace, or None when any traced text is gone."""
    cites = []
    for path, text in anchors:
        code = product.get(path, '')
        if text not in code:
            return None
        cites.append({**read_tree.cite(path, sources[path], code.index(text)), 'why': 'reviewed trace'})
    return cites
