"""Which tables does product code insert into? Not yet implemented."""


def tables(sources, names):
    return {name: {'result': None, 'writers': [], 'doubts': [], 'beside': []} for name in names}
