"""Does a capability have a grant path? Not yet implemented."""


def grants(sources, capabilities, research_store):
    return [{'capability': c, 'result': None, 'cites': []} for c in capabilities]
