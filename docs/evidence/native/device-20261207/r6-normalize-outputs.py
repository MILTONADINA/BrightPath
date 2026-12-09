"""Archive exact pre-normalization output, then trim horizontal line-end padding.

The archive preserves the captured bytes after credential redaction. No command,
identifier, measurement, message, line order or exit code is changed. This is
output formatting, never a relaxation of a checker or a test assertion.
"""
import base64
import hashlib
import json
from pathlib import Path
import re

EV = Path(__file__).resolve().parent
ARCHIVE = EV / 'r6-output-whitespace-originals.json'
NOTICE = 'NORMALIZATION: trailing horizontal whitespace removed; exact pre-normalization bytes are archived in r6-output-whitespace-originals.json.\n'


def normalize(text):
    trimmed = re.sub(r'[ \t]+(?=\r?$)', '', text, flags=re.MULTILINE)
    header = trimmed.split('\n', 3)
    assert len(header) == 4 and header[2].startswith('OWNED_PID: ')
    return '\n'.join(header[:3]) + '\n' + NOTICE + header[3]


def main():
    assert not ARCHIVE.exists(), 'refuse to overwrite pre-normalization evidence'
    originals = {}
    updates = {}
    for file in sorted(EV.glob('r6-*.txt')):
        raw = file.read_bytes()
        text = raw.decode('utf-8')
        if not re.search(r'[ \t]+(?=\r?$)', text, flags=re.MULTILINE):
            continue
        clean = normalize(text)
        assert clean.split('\n', 3)[:3] == text.split('\n', 3)[:3]
        originals[file.name] = dict(sha256=hashlib.sha256(raw).hexdigest(),
                                    base64=base64.b64encode(raw).decode('ascii'))
        updates[file] = clean
    archive = dict(format='exact captured bytes after credential redaction, before line-end whitespace normalization',
                   transformation='trim only horizontal line-end padding and add the NORMALIZATION notice after the PID header',
                   files=originals)
    ARCHIVE.write_text(json.dumps(archive, indent=2) + '\n')
    for file, text in updates.items():
        file.write_text(text)
    for name, record in originals.items():
        raw = base64.b64decode(record['base64'], validate=True)
        assert hashlib.sha256(raw).hexdigest() == record['sha256']
        assert (EV / name).read_text() == normalize(raw.decode('utf-8'))
    print(f'OUTPUT_NORMALIZATION: {len(originals)} text captures trimmed; exact pre-normalization bytes and SHA-256 retained in {ARCHIVE.name}.')
    print('OUTPUT_NORMALIZATION: command headers, values, line order and result/exit records are unchanged; no checker floor was weakened.')


if __name__ == '__main__':
    main()
