"""Safe, build-only exclusion of published photos served by exact Cloudflare redirects."""
from concurrent.futures import ThreadPoolExecutor
from hashlib import sha256
from pathlib import Path, PurePosixPath
from urllib.parse import quote
from urllib.request import HTTPRedirectHandler, Request, build_opener
from urllib.error import HTTPError
import json
import re
import os
import time

ORIGIN = 'https://www.axis-jp.net/'
MEDIA = 'https://media.axis-jp.net/'


class NoFollow(HTTPRedirectHandler):
    def redirect_request(self, *args):
        return None


def request(url, limit):
    for attempt in range(3):
        try:
            response = _get(url, limit)
            if response[0] not in (429, 500, 502, 503, 504) or attempt == 2:
                return response
        except OSError:
            if attempt == 2:
                raise
        time.sleep(2 ** attempt)


def _get(url, limit):
    try:
        with build_opener(NoFollow).open(Request(url, headers={'Accept-Encoding':'identity', 'User-Agent':'RobuPhotoVerifier/1.0 (+https://www.axis-jp.net/)', 'Accept':'image/jpeg,image/webp'}), timeout=20) as r:
            return r.status, r.headers, r.read(limit + 1)
    except HTTPError as e:
        with e:
            return e.code, e.headers, b''


def verify(row, get=request):
    src, key = row['src'], row['object_key']
    url = ORIGIN + quote(src, safe='/')
    new = MEDIA + key
    code, headers, _ = get(url, 0)
    if code != 302 or headers.get('Location') != new:
        raise ValueError('Missing exact redirect: ' + src)
    code, headers, data = get(new, row['bytes'])
    if (code != 200 or headers.get('Content-Type','').split(';')[0] != row['type']
            or len(data) != row['bytes'] or sha256(data).hexdigest() != row['sha256']):
        raise ValueError('R2 object mismatch: ' + src)
    return src


def validate(root, rows):
    seen = set()
    for r in rows:
        src = r['src']
        if (not re.fullmatch(r'(?:assets/images/articles|articles)/[A-Za-z0-9_-]+/[\w.-]+\.(jpg|webp)', src)
                or src in seen or r['source_sha256'] is None):
            raise ValueError('Invalid photo path: ' + src)
        ext = PurePosixPath(src).suffix
        key = r['object_key']
        if not (re.fullmatch(r'[0-9a-f]{64}',r['sha256'])
                and re.fullmatch(r'(?:(?:photos-v[1-9][0-9]*/)?v1-' + r['sha256'] + '|p-' + r['sha256'][:24] + ')' + re.escape(ext),key)
                and 0 < r['bytes'] <= 20_000_000
                and r['type'] == {'.jpg':'image/jpeg','.webp':'image/webp'}[ext]):
            raise ValueError('Invalid object: ' + src)
        file = root / src
        if (file.is_symlink() or not file.resolve().is_relative_to(root.resolve())
                or sha256(file.read_bytes()).hexdigest() != r['source_sha256']):
            raise ValueError('Source changed: ' + src)
        seen.add(src)


def exclusions(root, get=request):
    if os.environ.get('ROBU_R2_MODE','off') != 'verified':
        return frozenset()
    rows = json.loads((Path(root)/'scripts/social/r2_photos.json').read_text(encoding='utf-8'))
    if not isinstance(rows, list) or not rows:
        raise ValueError('No approved photos')
    validate(root, rows)
    with ThreadPoolExecutor(max_workers=4) as pool:
        return frozenset(pool.map(lambda row: verify(row, get), rows))
