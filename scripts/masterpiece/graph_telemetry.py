"""RED stub: public names exist, nothing is computed."""
SCHEMA_VERSION = 1


class Nulls:
    def miss(self, *a, **k):
        return None

    def out(self):
        return []


def _times(path):
    return (None, None)


def mins(seconds):
    return None


def iso(t):
    return None


def open_ro(db):
    raise NotImplementedError


def load_attempts(db, ev):
    return []


def label_attempts(attempts, as_of):
    return attempts


def check_metrics(attempts, nulls):
    return {}


def failure_metrics(attempts, nulls):
    return {}


def module_metrics(attempts):
    return {}


def load_records(db):
    return []


def record_metrics(records, nulls):
    return {}


def load_rounds(ev):
    return []


def round_metrics(rounds, attempts, records, nulls):
    return {}


def graph_a_metrics(repo):
    return {}


def graph_b_metrics(data, nulls):
    return {}


def fetch_graph_b(repo, run=None):
    return {}


def build(db, ev=None, repo=None, graph_b=None, as_of=None):
    return {}


def render_md(report):
    return ""


def main(argv=None):
    return 1
