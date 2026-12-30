#!/usr/bin/env python3
"""Read only public upstream image tags/manifests; never use Docker credentials."""
import argparse
import json
import re
import urllib.request

ACCEPT = ', '.join([
    'application/vnd.oci.image.index.v1+json',
    'application/vnd.docker.distribution.manifest.list.v2+json',
    'application/vnd.oci.image.manifest.v1+json',
    'application/vnd.docker.distribution.manifest.v2+json',
])


def request(repository, endpoint, token):
    url = f'https://registry-1.docker.io/v2/{repository}/{endpoint}'
    req = urllib.request.Request(url, headers={'Authorization': f'Bearer {token}', 'Accept': ACCEPT})
    with urllib.request.urlopen(req, timeout=60) as response:
        return json.load(response), response.headers


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('repository')
    parser.add_argument('--tag')
    parser.add_argument('--after', default='')
    parser.add_argument('--major', default='')
    parser.add_argument('--suffix', default='')
    args = parser.parse_args()
    auth = f'https://auth.docker.io/token?service=registry.docker.io&scope=repository:{args.repository}:pull'
    with urllib.request.urlopen(auth, timeout=30) as response:
        token = json.load(response)['token']
    if args.tag:
        doc, headers = request(args.repository, f'manifests/{args.tag}', token)
        manifests = [{
            'digest': item['digest'], 'platform': item.get('platform', {})
        } for item in doc.get('manifests', [])]
        print(json.dumps({'repository': args.repository, 'tag': args.tag,
                          'digest': headers.get('Docker-Content-Digest'), 'manifests': manifests}))
        return
    # Registry tags are lexicographically ordered. Starting just before stable
    # v-tags avoids tens of thousands of Envoy development/contrib tags.
    endpoint = 'tags/list?n=10000' + ('&last=v' if args.repository == 'envoyproxy/envoy' else '')
    tags = []
    pages = 0
    while endpoint:
        doc, headers = request(args.repository, endpoint, token)
        tags.extend(doc['tags'])
        pages += 1
        link = headers.get('Link', '')
        endpoint = link.split('>', 1)[0].split(f'/v2/{args.repository}/', 1)[1] if link else ''
    def version(tag):
        return tuple(int(n) for n in re.findall(r'\d+', tag))
    stable = [t for t in tags if re.fullmatch(r'v?\d+(?:\.\d+)+(?:-alpine)?', t)
              and (not args.major or t.removeprefix('v').startswith(args.major + '.'))
              and (not args.suffix or t.endswith(args.suffix))
              and (not args.after or version(t) > version(args.after))]
    stable.sort(key=version)
    print(json.dumps({'repository': args.repository, 'pages': pages,
                      'tag_count': len(tags), 'newer_same_major': stable}))


if __name__ == '__main__':
    main()
