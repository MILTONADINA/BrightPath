"""Pure planning for the initial, unreviewed Blueprint seed domain.

This module grants no canonical matrix authority and never manufactures an
independent-review receipt to enter blueprint_review.derive_subject.
"""
from __future__ import annotations
from collections import defaultdict
import csv
import io
import re
from scripts.masterpiece import blueprint_reconciliation as bp
from scripts.masterpiece import blueprint_review as canonical

DOMAIN = 'BLUEPRINT_INITIAL_CHUNKED_V2'
CONTENT_BOUND = 180_000
PRODUCTION_BOUND = 220_000
SOURCE_CHUNK = 24_000
MAX_UNITS = 32_768
MAX_UNITS_PER_CHUNK = 64
MAX_CHUNKS = 4_096
MAX_PLAN_BYTES = 64 * 1024 * 1024
MAX_JOIN_ITEMS = 32_768
SUMMARY_BYTES = 1_024
SYNTHESIS_FANIN = 8
SEMANTIC_REPORT_BYTES = 16_000


def encoded(value):
    return bp.canonical_bytes(value) + b'\n'


def fail(message):
    raise bp.BlueprintReconciliationError('initial unit protocol: ' + message)


def ranges(data):
    data.decode('utf-8')
    if not data:
        return [(0, 0)]
    result = []
    start = 0
    while start < len(data):
        end = min(start + SOURCE_CHUNK, len(data))
        if end < len(data):
            newline = data.rfind(b'\n', start + 1, end + 1)
            if newline > start:
                end = newline + 1
            else:
                while True:
                    try:
                        data[start:end].decode('utf-8')
                        break
                    except UnicodeDecodeError:
                        end -= 1
        if end <= start:
            fail('non-progressing UTF-8 partition')
        result.append((start, end))
        start = end
    if b''.join(data[a:b] for a, b in result) != data:
        fail('incomplete source partition')
    return result


def declaration_regions(path, data, identifier):
    """Complete syntactic definitions, never clipped declaration snippets.

    Markdown: every identifier-named heading and all its nested content. With
    no named heading, use the entire enclosing section at its first occurrence.
    CSV: complete matching records, including quoted multiline fields; the
    header is supplied separately with every context. Other formats retain the
    explicit bounded-neighborhood fallback and full-file SOURCE coverage.
    """
    marker = identifier.encode('utf-8')
    position = data.find(marker)
    if identifier == '@ENTIRE_BOUND_OWNER_DECISION':
        return [(0, len(data), 'ENTIRE_OWNER_DECISION')], None
    if position < 0:
        fail('declared trace identifier absent')
    if path.endswith('.md'):
        headings, offset, fence = [], 0, None
        for line in data.splitlines(keepends=True):
            fence_match = re.match(rb'^ {0,3}(`{3,}|~{3,})', line)
            if fence_match:
                token = fence_match.group(1)
                if fence is None:
                    fence = token
                elif (token[:1] == fence[:1] and len(token) >= len(fence)
                      and not line[fence_match.end():].strip()):
                    fence = None
            elif fence is None:
                match = re.match(rb'^ {0,3}(#{1,6})[ \t]+', line)
                if match:
                    headings.append((offset, len(match.group(1)), line))
            offset += len(line)
        named = [i for i, (_, _, line) in enumerate(headings)
                 if re.search(rb'(?<![A-Za-z0-9_-])' + re.escape(marker) + rb'(?![A-Za-z0-9_-])', line)]
        if not named:
            enclosing = [i for i, (start, _, _) in enumerate(headings) if start <= position]
            named = enclosing[-1:] if enclosing else []
        regions = []
        for i in named:
            start, level, _ = headings[i]
            end = next((a for a, depth, _ in headings[i + 1:] if depth <= level), len(data))
            regions.append((start, end, 'COMPLETE_MARKDOWN_SECTION'))
        if regions:
            return list(dict.fromkeys(regions)), None
    if path.endswith('.csv'):
        lines = io.StringIO(data.decode('utf-8'), newline='').readlines()
        ends, total = [0], 0
        for line in lines:
            total += len(line.encode('utf-8'))
            ends.append(total)
        reader = csv.reader(io.StringIO(data.decode('utf-8'), newline=''), strict=True)
        records, previous, header = [], 0, None
        for cells in reader:
            start, end = ends[previous], ends[reader.line_num]
            if header is None:
                header = (start, end)
            elif any(identifier == cell or identifier in cell.split('|') for cell in cells):
                records.append((start, end, 'COMPLETE_CSV_RECORD'))
            previous = reader.line_num
        if records:
            return records, header
    # This scope is honestly partial. No claim that a JSON table literal is the
    # complete consuming declaration is made; its whole file remains assigned.
    selected = [(a, max(b, position + len(marker)), 'IDENTIFIER_NEIGHBORHOOD_NOT_COMPLETE_DECLARATION')
                for a, b in ranges(data) if a <= position < b]
    return selected, None


def derive(manifest, files, subject):
    """Exact initial-only validation, then finite source/span/candidate/trace units.

    Trace contexts retain complete Markdown sections/CSV records where the
    format permits, otherwise explicitly partial identifier neighborhoods.
    Separate SOURCE units cover every byte of every bound file. Exact candidate
    semantic context and Blueprint source accompany each trace join; complete
    candidate trace arrays have their own separately reviewed unit.
    """
    if manifest.get('independent_review') is not None or manifest.get('status') != 'COMPLETE':
        fail('requires COMPLETE unreviewed source; canonical review remains separate')
    raw = files[bp.CANONICAL_MANIFEST_PATH]
    if bp.strict_json(raw, 'initial manifest') != manifest:
        fail('manifest object differs from exact source')
    bound = {p: v for p, v in files.items()
             if p not in {bp.CANONICAL_MANIFEST_PATH, bp.CANONICAL_BLUEPRINT_PATH}}
    checked = bp.validate_manifest_data(manifest, files[bp.CANONICAL_BLUEPRINT_PATH],
                                        mode='structure', bound_file_payloads=bound)
    inventory = [{'path': p, 'sha256': bp.sha256_bytes(b), 'bytes': len(b)}
                 for p, b in sorted(files.items())]
    if (subject['files'] != inventory or subject['subject_sha256'] != bp.sha256_value(bp.review_subject(manifest))
            or set(bound) != {v['path'] for v in checked['bound_files']}):
        fail('whole-subject/source inventory differs')
    units = []
    unit_bytes = 0
    pending_join_bytes = 0
    join_count = 0
    # Reserve deterministic envelope/inventory/chunk-ID overhead up front.
    envelope_budget = len(encoded(inventory)) + MAX_UNITS * 12 + 4096
    def unit(kind, value):
        nonlocal unit_bytes
        if len(units) >= MAX_UNITS:
            fail('unit count exceeds fixed bound before append')
        core = {'domain': DOMAIN, 'kind': kind, **value}
        result = {**core, 'unit_id': 'U' + str(len(units)).zfill(6),
                  'unit_sha256': bp.sha256_value(core)}
        size = len(encoded({'units': [result]}))
        if size > CONTENT_BOUND:
            fail('indivisible semantic unit exceeds initial content bound; no truncation')
        if unit_bytes + size + pending_join_bytes + envelope_budget > MAX_PLAN_BYTES:
            fail('retained plan byte budget exceeded before unit append')
        unit_bytes += size
        units.append(result)
    chunks = {p: ranges(b) for p, b in files.items()}
    def context(path, a, b):
        data = files[path][a:b]
        return {'path': path, 'start': a, 'end': b, 'sha256': bp.sha256_bytes(data),
                'text': data.decode('utf-8')}
    for p in sorted(files):
        for a, b in chunks[p]:
            unit('SOURCE', {'source': context(p, a, b), 'whole_file_sha256': bp.sha256_bytes(files[p]),
                            'scope': 'Exact byte range; other ranges reviewed in their assigned units.'})
    spans = {s['id']: s for g in manifest['segments'] for s in g['spans']}
    for s in spans.values():
        unit('SPAN', {'span': s, 'source': context(bp.CANONICAL_BLUEPRINT_PATH, s['start'], s['end'])})
    # Multiple declarations hitting the same exact chunk are one trace join.
    joins = defaultdict(list)
    for c in manifest['candidates']:
        sources = [context(bp.CANONICAL_BLUEPRINT_PATH, spans[s]['start'], spans[s]['end'])
                   for s in c['source_span_ids']]
        unit('CANDIDATE', {'candidate': c, 'blueprint_sources': sources,
                          'trace_scope': 'Trace joins are separately assigned, never implied read here.'})
        selected = defaultdict(list)
        for binding in canonical._candidate_bindings(c):
            p = binding['path']
            regions, header = declaration_regions(p, files[p], binding['identifier'])
            for start, end, scope in regions:
                for left, right in ranges(files[p][start:end]):
                    a, b = start + left, start + right
                    slice_scope = scope if (a, b) == (start, end) else 'SLICE_OF_' + scope
                    selected[(p, a, b, header)].append({**binding, 'context_scope': slice_scope,
                        'complete_context_start': start, 'complete_context_end': end})
        for key, bindings in selected.items():
            joined = {'candidate_context': {k: v for k, v in c.items() if k not in bp.TRACE_ARRAY_KEYS},
                      'complete_candidate_sha256': bp.sha256_bytes(bp.canonical_bytes(c)),
                      'candidate_scope': 'Exact semantic context and this declared join; full trace arrays are independently reviewed in the complete CANDIDATE unit.',
                      'blueprint_sources': sources, 'declarations': bindings}
            joined_bytes = len(encoded(joined))
            if (join_count >= MAX_JOIN_ITEMS or unit_bytes + pending_join_bytes + joined_bytes
                    + envelope_budget > MAX_PLAN_BYTES):
                fail('retained plan join count/bytes exceeded before append')
            pending_join_bytes += joined_bytes
            join_count += 1
            joins[key].append(joined)
    for (p, a, b, header), candidate_joins in sorted(joins.items()):
        # Share source bytes without splitting any candidate/declaration join.
        selected = []
        header_context = context(p, *header) if header is not None else None
        for join in candidate_joins:
            pending_join_bytes -= len(encoded(join))
            trial = {'source': context(p, a, b), 'csv_header': header_context, 'joins': [*selected, join],
                     'scope': 'Exact declared context and its explicit completeness class; full file has separate SOURCE units.'}
            if selected and len(encoded(trial)) > 65_000:
                unit('TRACE', {'source': context(p, a, b), 'csv_header': header_context, 'joins': selected,
                               'scope': trial['scope']})
                selected = []
            selected.append(join)
        if selected:
            unit('TRACE', {'source': context(p, a, b), 'csv_header': header_context, 'joins': selected,
                           'scope': 'Exact declared context and its explicit completeness class; full file has separate SOURCE units.'})
    if len(units) > MAX_UNITS:
        fail('unit inventory exceeds fixed bound')
    groups = []
    pending = []
    for item in units:
        if pending and (len(pending) == MAX_UNITS_PER_CHUNK
                        or len(encoded({'units': [*pending, item]})) > CONTENT_BOUND):
            if len(groups) >= MAX_CHUNKS:
                fail('chunk count exceeds fixed bound before append')
            groups.append(pending)
            pending = []
        pending.append(item)
    if pending:
        groups.append(pending)
    if len(groups) > MAX_CHUNKS:
        fail('chunk inventory exceeds fixed bound')
    core = {'domain': DOMAIN, 'whole_subject_sha256': subject['subject_sha256'],
            'files': inventory, 'units': units,
            'chunks': [[u['unit_id'] for u in group] for group in groups],
            'span_count': len(spans), 'candidate_count': len(manifest['candidates']),
            'source_coverage': 'Every byte of every exact source file, including manifest and Blueprint.',
            'trace_coverage': 'Every declaration joins exact candidate semantic context, Blueprint sources and target identifier context; complete candidate arrays and every whole-file byte are separately covered.',
            'limits': {'content': CONTENT_BOUND, 'production': PRODUCTION_BOUND,
                       'summary_bytes': SUMMARY_BYTES, 'semantic_report_bytes': SEMANTIC_REPORT_BYTES,
                       'max_units_per_chunk': MAX_UNITS_PER_CHUNK, 'retained_plan_bytes': MAX_PLAN_BYTES,
                       'synthesis_fanin': SYNTHESIS_FANIN}}
    result = {**core, 'plan_sha256': bp.sha256_value(core)}
    if len(encoded(result)) > MAX_PLAN_BYTES:
        fail('exact retained plan exceeds read/publication-history byte bound')
    return result


def validate(plan, manifest, files, subject):
    if plan != derive(manifest, files, subject):
        fail('plan substituted, omitted, reordered, or over bounds')
    return plan


def payload(plan, index):
    if type(index) is not int or index < 0 or index >= len(plan['chunks']):
        fail('chunk index must be an in-range non-boolean integer')
    ids = plan['chunks'][index]
    lookup = {u['unit_id']: u for u in plan['units']}
    result = {'units': [lookup[i] for i in ids]}
    if len(encoded(result)) > CONTENT_BOUND:
        fail('chunk exceeds content budget')
    return result
