"""iPhone'u (IPHONE_UDID secret'ı) Apple geliştirici hesabına kaydeder; Ad Hoc profili için gerekir.

UDID herkese açık loglara yazdırılmaz. Zaten kayıtlıysa yeniden kaydetmez (tekrar çalıştırılabilir).
"""
import os
import re
import sys

from asc_api import call, get

raw = re.sub(r'\s', '', os.environ.get('IPHONE_UDID', '')).upper()
# Aygıt Yöneticisi UDID'yi tiresiz gösterir (24 karakter); Apple tireli biçimi bekler.
if re.fullmatch(r'[0-9A-F]{24}', raw):
    raw = raw[:8] + '-' + raw[8:]
if not (re.fullmatch(r'[0-9A-F]{8}-[0-9A-F]{16}', raw) or re.fullmatch(r'[0-9A-F]{40}', raw)):
    sys.exit(f'::error title=IPHONE_UDID::UDID biçimi geçersiz (uzunluk {len(raw)}). '
             'Beklenen: 00008110-XXXXXXXXXXXXXXXX (25 karakter).')
print(f'::add-mask::{raw}')

found = get('/v1/devices', {'filter[udid]': raw, 'filter[platform]': 'IOS', 'limit': 5})
if '_error' in found:
    sys.exit(f'::error title=Cihaz::Cihaz listesi okunamadı: {found["_error"]}')
devices = found.get('data', [])
if devices:
    d = devices[0]
    if d['attributes'].get('status') != 'ENABLED':
        r = call('PATCH', f'/v1/devices/{d["id"]}',
                 body={'data': {'type': 'devices', 'id': d['id'], 'attributes': {'status': 'ENABLED'}}})
        if '_error' in r:
            sys.exit(f'::error title=Cihaz::Cihaz etkinleştirilemedi: {r["_error"]}')
        print('✓ Kayıtlı cihaz yeniden etkinleştirildi')
    else:
        print(f'✓ Cihaz zaten kayıtlı ({d["attributes"].get("model") or d["attributes"].get("name")})')
else:
    r = call('POST', '/v1/devices', body={'data': {'type': 'devices', 'attributes': {
        'name': 'TUDAR test iPhone', 'udid': raw, 'platform': 'IOS'}}})
    if '_error' in r:
        sys.exit(f'::error title=Cihaz::Cihaz kaydedilemedi: {r["_error"]}')
    print('✓ Cihaz Apple hesabına kaydedildi')
