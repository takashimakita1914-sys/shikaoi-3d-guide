#!/usr/bin/env python3
"""鹿追町観光協会サイト（www.shikaoi.net）の施設写真を取り込む。

利用許諾：鹿追町観光協会の写真は使用許諾済み（2026-12-19 発注者確認）。
出典・クレジットは data/import/photos.json に保持し、build-seed.mjs が施設の media に反映する。

使い方: python3 scripts/import-photos.py [施設ID ...]
  - public/data/bundle.json の各施設の source.url（shikaoi.net/detail/N）から写真を取得
  - 長辺1280px（L）と480px（S）の JPEG に縮小して public/photos/<施設ID>/ に保存
  - 取得済みの施設は再取得しない（--force で再取得）
必要: Pillow
"""
import io, json, os, re, sys, time, urllib.request
from PIL import Image, ImageOps

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
BUNDLE = os.path.join(ROOT, 'public/data/bundle.json')
OUT_DIR = os.path.join(ROOT, 'public/photos')
MANIFEST = os.path.join(ROOT, 'data/import/photos.json')
BASE = 'https://www.shikaoi.net'
MAX_PER_PLACE = 6
UA = 'shikaoi-3d-guide-photo-import/1.0'
TODAY = time.strftime('%Y-%m-%d')


def get(url):
    req = urllib.request.Request(url, headers={'User-Agent': UA})
    with urllib.request.urlopen(req, timeout=30) as r:
        return r.read()


def save(img, path, size, quality):
    im = img.copy()
    im.thumbnail((size, size), Image.LANCZOS)
    im.save(path, 'JPEG', quality=quality, optimize=True, progressive=True)


def main():
    args = [a for a in sys.argv[1:] if not a.startswith('--')]
    force = '--force' in sys.argv
    bundle = json.load(open(BUNDLE))
    manifest = json.load(open(MANIFEST)) if os.path.exists(MANIFEST) else {'credit': '写真：鹿追町観光協会', 'rights': 'approved', 'rights_note': '鹿追町観光協会の写真は使用許諾済み（2026-12-19 発注者確認）', 'places': {}}
    for p in bundle['places']:
        if args and p['id'] not in args:
            continue
        src = (p.get('source') or {}).get('url', '')
        m = re.search(r'shikaoi\.net/detail/(\d+)', src)
        if not m:
            continue
        if p['id'] in manifest['places'] and not force:
            continue
        sid = m.group(1)
        try:
            html = get(src).decode('utf-8', 'replace')
        except Exception as e:  # noqa: BLE001
            print('skip page', p['id'], e)
            continue
        # PC用スライド（_mainN.jpg）→ ギャラリー（_N.jpg）の順。スマホ用（…sp.jpg）は除く
        paths = re.findall(r'src="(/files/spot/%s/[^"]+\.(?:jpe?g|png|webp))"' % sid, html, re.I)
        seen, urls = set(), []
        for u in paths:
            if re.search(r'sp\.(jpe?g|png|webp)$', u, re.I) or u in seen:
                continue
            seen.add(u)
            urls.append(u)
        os.makedirs(os.path.join(OUT_DIR, p['id']), exist_ok=True)
        items = []
        for u in urls:
            if len(items) >= MAX_PER_PLACE:
                break
            try:
                img = Image.open(io.BytesIO(get(BASE + u)))
                img = ImageOps.exif_transpose(img).convert('RGB')
            except Exception as e:  # noqa: BLE001
                print('skip image', u, e)
                continue
            if min(img.size) < 200:
                continue
            n = len(items) + 1
            save(img, os.path.join(OUT_DIR, p['id'], f'{n}.jpg'), 1280, 80)
            save(img, os.path.join(OUT_DIR, p['id'], f'{n}-s.jpg'), 480, 74)
            items.append({'file': f'photos/{p["id"]}/{n}.jpg', 'thumb': f'photos/{p["id"]}/{n}-s.jpg', 'source_url': BASE + u, 'page_url': src, 'retrieved_at': TODAY, 'w': img.size[0], 'h': img.size[1]})
            time.sleep(0.3)
        manifest['places'][p['id']] = items
        print(p['id'], len(items))
        json.dump(manifest, open(MANIFEST, 'w'), ensure_ascii=False, indent=1)
    json.dump(manifest, open(MANIFEST, 'w'), ensure_ascii=False, indent=1)


if __name__ == '__main__':
    main()
