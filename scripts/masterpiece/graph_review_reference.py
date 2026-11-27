"""Explicit canonical replay locations, never retained approval authority."""
from pathlib import Path
import re

from scripts.masterpiece import engineering_graph as graph
from scripts.masterpiece import engineering_graph_runtime as runtime
from scripts.masterpiece import graph_handoffs as handoffs


KEY = 'blueprint_review_reference'


def normalize(round_dir):
    """Resolve an explicit input once; persisted paths must already be canonical."""
    path = Path(round_dir).resolve(strict=True)
    return str(runtime.safe_directory(path))


def validate(reference):
    if (not isinstance(reference, dict) or set(reference) != {'round_dir', 'receipt_sha256'}
            or not isinstance(reference['round_dir'], str)
            or not isinstance(reference['receipt_sha256'], str)
            or re.fullmatch(r'[0-9a-f]{64}', reference['receipt_sha256']) is None):
        raise graph.GraphError('malformed explicit Blueprint review reference')
    path = runtime.safe_directory(reference['round_dir'])
    if str(path.resolve(strict=True)) != reference['round_dir']:
        raise graph.GraphError('retained Blueprint review path is not normalized')
    return dict(reference)


def retained(directory):
    """Replay fixed handoff tables, including released history, in append order.

    A missing key is legacy absence. An explicit null/malformed value remains
    the latest reference and must fail validation; never search backward for PASS.
    No schema discovery result is interpolated into SQL or treated as authority.
    """
    with runtime.connect(directory) as db:
        owned = not db.in_transaction
        if owned:
            db.execute('BEGIN')
        try:
            return _retained_snapshot(db)
        finally:
            if owned:
                db.rollback()


def _retained_snapshot(db):
    latest = None
    if not handoffs.schema_ready(db):
        return None
    active = handoffs.current_record(db)
    headers = list(db.execute('SELECT id,base FROM graph_handoffs ORDER BY rowid'))
    unreleased = []
    for index, header in enumerate(headers):
        record = handoffs.read_record(db, header['id'])
        if not record['released']:
            unreleased.append(record['id'])
            if index != len(headers) - 1:
                raise graph.GraphError('nonterminal handoff precedes later ownership')
        selections = [graph.strict_json(header['base'])['selection']]
        selections.extend(graph.strict_json(event['payload'])['selection'] for event in
                          db.execute("SELECT payload FROM graph_handoff_events WHERE handoff=? AND kind='REBOUND' ORDER BY seq",
                                     (header['id'],)))
        for selection in selections:
            if KEY in selection:
                # Preserve presence independently from value, including null.
                latest = {KEY: selection[KEY]}
    if unreleased != ([active['id']] if active else []):
        raise graph.GraphError('handoff cursor disagrees with retained ownership history')
    return latest
