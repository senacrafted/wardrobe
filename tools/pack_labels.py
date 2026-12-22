"""Packs tools/labels.json (made by labels.html) into site/data/labels.json as 8-bit numbers. Run from the project folder."""
import base64, json
E = json.load(open('tools/labels.json')); P = json.load(open('tools/labels.prompts.json')); out = {}; v = bytearray()
for k in ('types', 'styles', 'patterns'):
    assert len(E[k]) == len(P[k]), k
    out[k] = [x[0] for x in P[k]]
    for r in E[k]:
        m = max(abs(x) for x in r); v += bytes(round(x / m * 127) & 255 for x in r)
json.dump({**out, 'dim': len(E['types'][0]), 'v': base64.b64encode(bytes(v)).decode()}, open('site/data/labels.json', 'w'), separators=(',', ':'))
print(len(out['types']), 'types packed')
