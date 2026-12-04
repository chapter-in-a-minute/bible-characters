#!/usr/bin/env python3
"""Merge character batches, tag gender, build the two split data sets.
Usage: python3 tools/build.py [batch.json ...]
"""
import json, os, re, secrets, sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
D = lambda *p: os.path.join(ROOT, *p)

FEMALE_MARK = re.compile(r'امرأة|ابنة|بنت |أم |أمه|زوجة|جارية|أخت |ملكة|أرملة|نبية|فتاة|صبية|جدة|حمات|سيدة|خادمة|عذراء|ثكلى')
MALE_MARK = re.compile(r'ابن |ابن\b|بن |أبوه|أبيه|رجل|ملك |نبي |غلام|عبد |رئيس|كاهن|شيخ|صبي|أخو|أخوه')

def load(p):
    with open(p, encoding='utf-8') as f:
        return json.load(f)

def save(p, obj):
    with open(p, 'w', encoding='utf-8') as f:
        f.write(json.dumps(obj, ensure_ascii=False, separators=(',', ':')))

def merge(chars, adds):
    ids = {c['id']: c for c in chars}
    for x in adds:
        x = dict(x)
        after = x.pop('after', None)
        if x['id'] in ids:
            i = next(i for i, c in enumerate(chars) if c['id'] == x['id'])
            chars[i] = x
        else:
            i = next((i for i, c in enumerate(chars) if c['id'] == after), None)
            if i is None:
                print('  ! anchor %s missing for %s, appended' % (after, x['id']))
                chars.append(x)
            else:
                chars.insert(i + 1, x)
        ids[x['id']] = x
    return chars

def text_of(c):
    parts = [c.get('name', ''), c.get('books', '')]
    for k in ('facts', 'paras', 'events', 'lesson', 'aliases'):
        v = c.get(k) or []
        if isinstance(v, list):
            for it in v:
                parts.append(' '.join(it) if isinstance(it, list) else str(it))
        else:
            parts.append(str(v))
    return ' '.join(parts)

def gender_of(c, gmap):
    """Explicit wins: the entry's own gender field, then tools/gender.json.
    Unknown ids default to a man and are listed for review, so a new card is
    never routed silently."""
    cid = c['id']
    g = str(c.get('gender', '')).strip().lower()
    if g in ('f', 'female', 'woman', 'w'):
        return 'f', 'entry'
    if g in ('m', 'male', 'man'):
        return 'm', 'entry'
    if g in ('b', 'both', 'mixed'):
        return 'b', 'entry'
    if cid in gmap['b']:
        return 'b', 'map'
    if cid in gmap['f']:
        return 'f', 'map'
    t = text_of(c)
    return 'm', 'unknown:%d/%d' % (len(FEMALE_MARK.findall(t)), len(MALE_MARK.findall(t)))

def subset(data, keep):
    chars = [c for c in data['characters'] if c['gender'] in keep]
    used = {c['era'] for c in chars}
    eras = [e for e in data['eras'] if e['id'] in used]
    return {'build': data['build'], 'eras': eras, 'characters': chars}

def main():
    data = load(D('data', 'characters.json'))
    chars = data['characters']
    gmap = load(D('tools', 'gender.json'))
    for p in sys.argv[1:]:
        adds = load(p)
        print('merging %d from %s' % (len(adds), os.path.basename(p)))
        chars = merge(chars, adds)
    data['characters'] = chars

    report = {}
    unsure = []
    for c in chars:
        g, how = gender_of(c, gmap)
        c['gender'] = g
        k = how.split(':')[0]
        report[k] = report.get(k, 0) + 1
        if how.startswith('unknown'):
            unsure.append((c['id'], c['name'], how.split(':')[1]))
    data['build'] = secrets.token_hex(6)
    save(D('data', 'characters.json'), data)
    men, women = subset(data, ('m', 'b')), subset(data, ('f', 'b'))
    save(D('data', 'men.json'), men)
    save(D('data', 'women.json'), women)

    print('characters %d (men set %d, women set %d)' % (len(chars), len(men['characters']), len(women['characters'])))
    print('gender source:', report)
    if unsure:
        print('NEW ids (defaulted to men; add women to tools/gender.json) - name | female/male markers:')
        for u in unsure:
            print('  ', u)
    ids = [c['id'] for c in chars]
    assert len(ids) == len(set(ids)), 'duplicate ids'
    print('build', data['build'])

if __name__ == '__main__':
    main()
