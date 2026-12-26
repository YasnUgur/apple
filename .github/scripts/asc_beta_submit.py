"""Harici test grubu "Aile"yi hazırlar ve son derlemeyi beta incelemesine gönderir.

Tekrar çalıştırılabilir: var olan grubu, eklenmiş derlemeyi ve yapılmış gönderimi atlar.
Herkese açık bağlantı loglara yazılmaz (loglar herkese açık); App Store Connect'ten kopyalanır.
"""
import sys

from asc_api import app_id, call, get

GROUP = 'Aile'
PRIVACY_URL = 'https://yasnugur.github.io/apple/gizlilik.html'
PUBLIC_LINK_LIMIT = 30
WHAT_TO_TEST = ('İlk sürüm: tüm sekmeleri deneyin, kayıt ekleyip silin, '
                'yedekten geri yüklemeyi test edin.')
REVIEW_NOTES = ('Uygulama giriş gerektirmez. Veriler yalnızca cihazda saklanır ve bir sunucuya '
                'gönderilmez. Piyasa fiyatları için herkese açık bir döviz/altın fiyat servisi okunur. '
                'Test için Aylık sekmesinden gelir-gider, Varlıklar sekmesinden varlık eklenebilir.')

failed = False


def step(name: str, res: dict) -> dict:
    global failed
    if '_error' in res:
        failed = True
        print(f'::error title={name}::{res["_error"]}')
    else:
        print(f'✓ {name}')
    return res


aid = app_id()

builds = get('/v1/builds', {'filter[app]': aid, 'filter[processingState]': 'VALID',
                            'filter[expired]': 'false', 'sort': '-uploadedDate', 'limit': 1})
if not builds.get('data'):
    sys.exit(f'::error::Geçerli derleme yok {builds.get("_error", "")}')
build = builds['data'][0]
bid = build['id']
print(f"Derleme: {build['attributes']['version']}")

# 1. İnceleme notu (formda boş kalmıştı)
rd = get(f'/v1/apps/{aid}/betaAppReviewDetail')
if 'data' in rd and not rd['data']['attributes'].get('notes'):
    step('İnceleme notu', call('PATCH', f"/v1/betaAppReviewDetails/{rd['data']['id']}", body={
        'data': {'type': 'betaAppReviewDetails', 'id': rd['data']['id'],
                 'attributes': {'notes': REVIEW_NOTES, 'demoAccountRequired': False}}}))

# 1b. Gizlilik politikası adresi (Test Information)
for loc in get(f'/v1/apps/{aid}/betaAppLocalizations').get('data', []):
    if not loc['attributes'].get('privacyPolicyUrl'):
        step(f"Gizlilik politikası adresi ({loc['attributes'].get('locale')})",
             call('PATCH', f"/v1/betaAppLocalizations/{loc['id']}", body={'data': {
                 'type': 'betaAppLocalizations', 'id': loc['id'],
                 'attributes': {'privacyPolicyUrl': PRIVACY_URL}}}))

# 2. "What to Test" (tr)
locs = get(f'/v1/builds/{bid}/betaBuildLocalizations')
tr = next((l for l in locs.get('data', []) if l['attributes'].get('locale') == 'tr'), None)
if tr is None:
    step('What to Test', call('POST', '/v1/betaBuildLocalizations', body={'data': {
        'type': 'betaBuildLocalizations', 'attributes': {'locale': 'tr', 'whatsNew': WHAT_TO_TEST},
        'relationships': {'build': {'data': {'type': 'builds', 'id': bid}}}}}))
elif not tr['attributes'].get('whatsNew'):
    step('What to Test', call('PATCH', f"/v1/betaBuildLocalizations/{tr['id']}", body={'data': {
        'type': 'betaBuildLocalizations', 'id': tr['id'], 'attributes': {'whatsNew': WHAT_TO_TEST}}}))
else:
    print('✓ What to Test zaten dolu')

# 3. Harici grup + herkese açık bağlantı
groups = get(f'/v1/apps/{aid}/betaGroups', {'limit': 50})
group = next((g for g in groups.get('data', []) if g['attributes']['name'] == GROUP
              and not g['attributes'].get('isInternalGroup')), None)
link_attrs = {'publicLinkEnabled': True, 'publicLinkLimitEnabled': True,
              'publicLinkLimit': PUBLIC_LINK_LIMIT, 'feedbackEnabled': True}
if group is None:
    res = step(f'"{GROUP}" grubu oluşturuldu', call('POST', '/v1/betaGroups', body={'data': {
        'type': 'betaGroups', 'attributes': {'name': GROUP, **link_attrs},
        'relationships': {'app': {'data': {'type': 'apps', 'id': aid}}}}}))
    group = res.get('data')
else:
    res = step(f'"{GROUP}" grubu güncellendi', call('PATCH', f"/v1/betaGroups/{group['id']}", body={
        'data': {'type': 'betaGroups', 'id': group['id'], 'attributes': link_attrs}}))
    group = res.get('data', group)
if not group:
    sys.exit(1)
print(f"  herkese açık bağlantı açık={group['attributes'].get('publicLinkEnabled')} · "
      f"sınır={group['attributes'].get('publicLinkLimit')} kişi")

# 4. Derlemeyi gruba ekle
step('Derleme gruba eklendi', call('POST', f"/v1/betaGroups/{group['id']}/relationships/builds",
                                   body={'data': [{'type': 'builds', 'id': bid}]}))

# 5. Beta incelemesine gönder
subs = get('/v1/betaAppReviewSubmissions', {'filter[build]': bid})
if subs.get('data'):
    print(f"✓ Zaten gönderilmiş: {subs['data'][0]['attributes'].get('betaReviewState')}")
else:
    res = step('Beta incelemesine gönderildi', call('POST', '/v1/betaAppReviewSubmissions', body={
        'data': {'type': 'betaAppReviewSubmissions',
                 'relationships': {'build': {'data': {'type': 'builds', 'id': bid}}}}}))
    if 'data' in res:
        print(f"  inceleme durumu: {res['data']['attributes'].get('betaReviewState')}")

sys.exit(1 if failed else 0)
