"""Read-only chapter review identities; never implementation or semantic authority."""
import copy
import re

from scripts.masterpiece import engineering_graph as graph
from scripts.masterpiece import graph_product_tasks as chapters

KIND = 'BLUEPRINT_CHAPTER_REVIEW_V1'
FIELDS = {'task', 'source', 'candidate_ids', 'requirement_ids', 'acceptance_ids', 'sha256'}


def typed(request):
    return isinstance(request, dict) and request.get('kind') == KIND


def subject(value, task):
    nodes = graph.validate(value)[0]
    chapters.completion_ready(nodes, task, graph.GraphError)
    payload = nodes[task]['payload']
    allocation = {key: copy.deepcopy(payload[key]) for key in
                  ('source', 'candidate_ids', 'requirement_ids', 'acceptance_ids')}
    identifiers = [task, *payload['candidate_ids'], *payload['requirement_ids'],
                   *payload['acceptance_ids']]
    # Complete joined nodes include disposition, trace references and their
    # source hashes. Full graph/check identities remain conjunctive in the caller.
    joined = [nodes[key] for key in identifiers]
    return {'task': task, **allocation, 'sha256': graph.digest(joined)}


def validate(request):
    value = request.get('chapter_subject')
    if (not isinstance(value, dict) or set(value) != FIELDS
            or value['task'] != request.get('task')
            or not isinstance(value['sha256'], str)
            or re.fullmatch(r'[0-9a-f]{64}', value['sha256']) is None
            or request.get('scopes') != []):
        raise graph.GraphError('invalid read-only chapter review subject/history')
    for key in ('candidate_ids', 'requirement_ids', 'acceptance_ids'):
        values = value[key]
        if (not isinstance(values, list) or any(not isinstance(v, str) for v in values)
                or len(values) != len(set(values))):
            raise graph.GraphError('invalid ordered chapter allocation')


def replay(value, request):
    validate(request)
    if request['chapter_subject'] != subject(value, request['task']):
        raise graph.GraphError('read-only chapter review source/allocation changed')
