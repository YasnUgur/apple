"""App Store Connect TestFlight durum raporu (yalnızca okuma).

Repo herkese açık olduğu için loglar da herkese açıktır: e-posta adresleri maskelenir,
telefon numarası ve isim gibi kişisel bilgiler hiç yazdırılmaz.
"""
import json
import os
import sys
import time
import urllib.error
import urllib.parse
import urllib.request

import jwt  # PyJWT

BUNDLE_ID = 'com.yasnugur.tudar'
API = 'https://api.appstoreconnect.apple.com'


def token() -> str:
    with open(os.environ['ASC_KEY_PATH']) as f:
        key = f.read()
    now = int(time.time())
    return jwt.encode(
        {'iss': os.environ['ASC_ISSUER_ID'], 'iat': now, 'exp': now + 1200, 'aud': 'appstoreconnect-v1'},
        key,
        algorithm='ES256',
        headers={'kid': os.environ['ASC_KEY_ID'], 'typ': 'JWT'},
    )


TOKEN = token()


def get(path: str, params: dict | None = None) -> dict:
    url = API + path + ('?' + urllib.parse.urlencode(params) if params else '')
    req = urllib.request.Request(url, headers={'Authorization': f'Bearer {TOKEN}'})
    try:
        with urllib.request.urlopen(req) as r:
            return json.load(r)
    except urllib.error.HTTPError as e:
        body = e.read().decode(errors='replace')
        try:
            errs = json.loads(body).get('errors', [])
            detail = '; '.join(f"{x.get('code')}: {x.get('detail')}" for x in errs)
        except ValueError:
            detail = body[:300]
        return {'_error': f'HTTP {e.code} {detail}'}


def mask(email: str | None) -> str:
    if not email or '@' not in email:
        return '(yok)'
    name, domain = email.split('@', 1)
    return name[:2] + '***@' + domain


out: list[str] = []


def p(line: str = '') -> None:
    print(line)
    out.append(line)


apps = get('/v1/apps', {'filter[bundleId]': BUNDLE_ID})
if '_error' in apps or not apps.get('data'):
    p(f'::error::Uygulama bulunamadı: {apps.get("_error", "kayıt yok")}')
    sys.exit(1)
app = apps['data'][0]
app_id = app['id']
p(f"## Uygulama: {app['attributes']['name']} · {BUNDLE_ID} · birincil dil {app['attributes'].get('primaryLocale')}")

p('\n## Derlemeler')
builds = get('/v1/builds', {'filter[app]': app_id, 'include': 'buildBetaDetail,preReleaseVersion', 'limit': 10, 'sort': '-uploadedDate'})
details = {x['id']: x['attributes'] for x in builds.get('included', []) if x['type'] == 'buildBetaDetails'}
versions = {x['id']: x['attributes'].get('version') for x in builds.get('included', []) if x['type'] == 'preReleaseVersions'}
build_ids = []
for b in builds.get('data', []):
    a = b['attributes']
    rel = b.get('relationships', {})
    d = details.get((rel.get('buildBetaDetail', {}).get('data') or {}).get('id'), {})
    v = versions.get((rel.get('preReleaseVersion', {}).get('data') or {}).get('id'), '?')
    build_ids.append((b['id'], f"{v} ({a.get('version')})"))
    p(f"- {v} ({a.get('version')}): işleme={a.get('processingState')} · süresi doldu={a.get('expired')} · "
      f"şifreleme beyanı={a.get('usesNonExemptEncryption')} · dahili={d.get('internalBuildState')} · "
      f"harici={d.get('externalBuildState')} · minOS={a.get('minOsVersion')}")
if '_error' in builds:
    p(f"  hata: {builds['_error']}")

p('\n## Beta inceleme gönderimleri')
for bid, label in build_ids:
    s = get('/v1/betaAppReviewSubmissions', {'filter[build]': bid})
    states = [x['attributes'].get('betaReviewState') for x in s.get('data', [])]
    p(f"- {label}: {', '.join(states) if states else 'gönderim yok'}{' · ' + s['_error'] if '_error' in s else ''}")

p('\n## Test grupları')
groups = get(f'/v1/apps/{app_id}/betaGroups', {'limit': 50})
if '_error' in groups:
    p(f"hata: {groups['_error']}")
for g in groups.get('data', []):
    a = g['attributes']
    kind = 'Dahili' if a.get('isInternalGroup') else 'Harici'
    p(f"### {a.get('name')} ({kind}) · otomatik dağıtım={a.get('hasAccessToAllBuilds')} · "
      f"herkese açık bağlantı={a.get('publicLinkEnabled')}")
    gb = get(f"/v1/betaGroups/{g['id']}/builds", {'limit': 20})
    p(f"- derlemeler: {', '.join(x['attributes'].get('version') for x in gb.get('data', [])) or 'yok'}")
    testers = get(f"/v1/betaGroups/{g['id']}/betaTesters", {'limit': 50})
    for t in testers.get('data', []):
        ta = t['attributes']
        p(f"- test eden {mask(ta.get('email'))}: davet türü={ta.get('inviteType')} · durum={ta.get('state')}")
    if not testers.get('data'):
        p('- test eden yok')

p('\n## Test Information (beta uygulama bilgileri)')
locs = get(f'/v1/apps/{app_id}/betaAppLocalizations')
for l in locs.get('data', []):
    a = l['attributes']
    p(f"- {a.get('locale')}: açıklama={'var' if a.get('description') else 'YOK'} · "
      f"geri bildirim e-postası={'var' if a.get('feedbackEmail') else 'YOK'} · "
      f"gizlilik URL={'var' if a.get('privacyPolicyUrl') else 'yok'}")
if not locs.get('data'):
    p(f"- kayıt yok {locs.get('_error', '')}")
rd = get(f'/v1/apps/{app_id}/betaAppReviewDetail')
if 'data' in rd:
    a = rd['data']['attributes']
    filled = {k: bool(a.get(k)) for k in ('contactFirstName', 'contactLastName', 'contactPhone', 'contactEmail', 'notes')}
    p(f"- inceleme iletişim bilgileri: {filled} · giriş gerekli={a.get('demoAccountRequired')}")
else:
    p(f"- inceleme bilgileri okunamadı: {rd.get('_error')}")
bal = get(f'/v1/apps/{app_id}/betaLicenseAgreement')
p(f"- beta lisans sözleşmesi: {'var' if bal.get('data', {}).get('attributes', {}).get('agreementText') else 'standart'}")

p('\n## Ekip kullanıcıları (dahili test için kullanıcı olmak gerekir)')
users = get('/v1/users', {'limit': 50})
for u in users.get('data', []):
    a = u['attributes']
    p(f"- {mask(a.get('username'))}: roller={','.join(a.get('roles', []))} · tüm uygulamalar={a.get('allAppsVisible')}")
if '_error' in users:
    p(f"- okunamadı: {users['_error']}")
invs = get('/v1/userInvitations', {'limit': 50})
if invs.get('data'):
    for i in invs['data']:
        p(f"- bekleyen kullanıcı daveti: {mask(i['attributes'].get('email'))}")

with open(os.environ.get('GITHUB_STEP_SUMMARY', os.devnull), 'a') as f:
    f.write('\n'.join(out) + '\n')
