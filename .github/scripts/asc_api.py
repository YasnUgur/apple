"""App Store Connect API için küçük yardımcılar. Anahtar dosyası ASC_KEY_PATH'ten okunur."""
import json
import os
import time
import urllib.error
import urllib.parse
import urllib.request

import jwt  # PyJWT

API = 'https://api.appstoreconnect.apple.com'
BUNDLE_ID = 'com.yasnugur.tudar'


def _token() -> str:
    with open(os.environ['ASC_KEY_PATH']) as f:
        key = f.read()
    now = int(time.time())
    return jwt.encode(
        {'iss': os.environ['ASC_ISSUER_ID'], 'iat': now, 'exp': now + 1200, 'aud': 'appstoreconnect-v1'},
        key,
        algorithm='ES256',
        headers={'kid': os.environ['ASC_KEY_ID'], 'typ': 'JWT'},
    )


_TOKEN: str | None = None


def call(method: str, path: str, params: dict | None = None, body: dict | None = None) -> dict:
    """İsteği yapar; hata olursa {'_error': ...} döner (istisna fırlatmaz)."""
    global _TOKEN
    _TOKEN = _TOKEN or _token()
    url = API + path + ('?' + urllib.parse.urlencode(params) if params else '')
    data = json.dumps(body).encode() if body is not None else None
    req = urllib.request.Request(url, data=data, method=method, headers={
        'Authorization': f'Bearer {_TOKEN}', 'Content-Type': 'application/json'})
    try:
        with urllib.request.urlopen(req) as r:
            raw = r.read()
            return json.loads(raw) if raw else {}
    except urllib.error.HTTPError as e:
        text = e.read().decode(errors='replace')
        try:
            errs = json.loads(text).get('errors', [])
            detail = '; '.join(f"{x.get('code')}: {x.get('detail')}" for x in errs)
        except ValueError:
            detail = text[:300]
        return {'_error': f'HTTP {e.code} {detail}'}


def get(path: str, params: dict | None = None) -> dict:
    return call('GET', path, params)


def app_id() -> str:
    apps = get('/v1/apps', {'filter[bundleId]': BUNDLE_ID})
    if '_error' in apps or not apps.get('data'):
        raise SystemExit(f'::error::Uygulama bulunamadı: {apps.get("_error", "kayıt yok")}')
    return apps['data'][0]['id']


def mask(email: str | None) -> str:
    if not email or '@' not in email:
        return '(yok)'
    name, domain = email.split('@', 1)
    return name[:2] + '***@' + domain
