#!/usr/bin/env python3
"""鹿追町ふるさと納税サイト（https://shikaoi-furusato.jp/）の特集ページから、
おすすめ返礼品（各事業者ページの「代表返礼品」）を data/curation/gifts.json に書き出し、
返礼品の写真を public/gift-photos/ に縮小保存する。

使い方:
  python3 scripts/import-furusato-gifts.py <特集ページHTMLを保存したディレクトリ> <テキスト化スクリプト>
    ※ HTML は https://shikaoi-furusato.jp/gift/<slug>/ を <slug>.html として保存したもの
    ※ テキスト化スクリプトは HTML を「1行1要素・リンクは [URL] 文字列・画像は {img:URL}」に変換するもの

方針:
- 町が特集ページで紹介している返礼品だけを対象にし、選ぶ品は PICKS で明示する（推測で追加しない）。
- 寄附金額は、特集ページに金額とふるさとチョイスの商品リンクが掲載されている品だけ記載する。
  記載のない品は金額を出さず、QRで町の特集ページへ案内する（金額は変わるため）。
- 返礼品の写真は町サイト掲載の写真を使用し、クレジット「写真：鹿追町ふるさと納税サイト」を表示する。
"""
import io, json, os, re, subprocess, sys, urllib.parse, urllib.request
from datetime import date
from PIL import Image

PAGES, TXT = sys.argv[1], sys.argv[2]
SITE = 'https://shikaoi-furusato.jp'
TODAY = date.today().isoformat()

# (slug, 品名（特集ページの表記の先頭一致）, id, カテゴリ, 事業者名, 施設ID)
# 写真は町サイト（shikaoi-furusato.jp）に置かれたものだけを使う。ポータル側の画像は使わない。
PHOTO_OVERRIDE = {'kamokudo-fusuma-campagne': '1216_焙煎ふすまカンパーニュ大きさ（全体）.jpg'}
PICKS = [
    ('tokachi-shikaoi-beef', 'とかち鹿追牛 ロースステーキ', 'beef-loin-steak', 'meat', 'JA鹿追町（とかち鹿追牛）', None),
    ('tokachi-shikaoi-beef', '鹿追牛ハンバーグ', 'beef-hamburg', 'meat', 'JA鹿追町（とかち鹿追牛）', None),
    ('shikaoi_pork', 'とかち鹿追豚豚丼', 'pork-butadon', 'meat', 'JA鹿追町（とかち鹿追豚）', None),
    ('tokachi_grazing_pork', '黒豚無添加ハンバーグ', 'kurobuta-hamburg-raclette', 'meat', '雪あかり（十勝放牧黒豚）', 'yukiakari-kurobuta'),
    ('shikaoi-sausage-factory', '十勝の3種ソーセージセット', 'sausage-3', 'meat', '鹿追ソーセージファクトリー', 'shikaoi-sausage-factory'),
    ('family_restaurant_hayakawa', '「はやかわ」のトリオでジンギスカンB', 'hayakawa-trio-b', 'meat', 'ファミリーレストランはやかわ', 'hayakawa'),
    ('nikunotaisetsu', '牛タン 500g', 'gyutan-500', 'meat', '肉の大雪', None),
    ('country-home-fukei', 'プレーン 草原のヨーグルト', 'fukei-yogurt-plain', 'dairy', 'カントリーホーム風景', 'country-home-fukei'),
    ('country-home-fukei', '風景の牛乳', 'fukei-milk', 'dairy', 'カントリーホーム風景', 'country-home-fukei'),
    ('shikaoi_cheese_factory', 'チーズ・ソーセージセット', 'cheese-sausage', 'dairy', '鹿追チーズ工房', 'shikaoi-cheese'),
    ('yotsuba', '鹿追よつ葉バター＆チーズAセット', 'yotsuba-butter-cheese-a', 'dairy', 'JA鹿追町・よつ葉乳業', None),
    ('tokachi_takada_farm', 'ジャージー牛乳', 'takada-jersey-milk', 'dairy', '十勝髙田牧場', None),
    ('latte-e-cucina', '牧場のとろふわ贅沢ティラミス', 'tiramisu', 'sweets', '菅原牧場 Latte e cucina', None),
    ('kamokudo', 'とかち産有機「焙煎ふすま」のカンパーニュ', 'kamokudo-fusuma-campagne', 'sweets', '自家製酵母パン カモク堂', 'kamokudo'),
    ('shikaoi_asparagus', '鹿追産アスパラ', 'asparagus-l-1kg', 'vegetable', '鹿追町産アスパラガス', None),
    ('nishikami', '切干大根「だいこんはえらい」', 'kiriboshi-daikon', 'vegetable', '西上経営組合', 'nishikami-keiei-kumiai'),
    ('shikaoi-yamabeen', 'しかりべつ湧き水育成のサーモンルイベ', 'salmon-ruibe', 'other', '鹿追やまべ園', 'yamabe-en'),
    ('shikaoi-caviar', '鹿追キャビア 10g', 'caviar-10g', 'other', '鹿追町（鹿追キャビア）', None),
]


def text_lines(slug):
    out = subprocess.run([sys.executable, '-I', TXT, os.path.join(PAGES, slug + '.html')], capture_output=True, text=True, check=True).stdout
    return [l.strip() for l in out.splitlines() if l.strip()]


def items_of(slug):
    L = text_lines(slug)
    i0 = next((i for i, l in enumerate(L) if l.startswith('RETURN GIFT')), None)
    if i0 is None:
        return []
    items, i = [], i0
    stop = re.compile(r'^(HOW TO ENJOY|MESSAGE|SHIKAOI FURUSATO TAX|返礼品のラインナップ|お好きなふるさと納税|各ふるさと納税|牛タンの商品情報|鹿追産アスパラの返礼品詳細)')
    while i < len(L):
        l = L[i]
        if stop.match(l):
            break
        m = re.match(r'^\[(https://www\.furusato-tax\.jp/product/detail/01634/(\d+)/[^\]]*)\] (.+?) \{img:(https://[^}]+)\}\s*(定期便あり)?', l)
        if m:
            it = {'name': m.group(3).strip(), 'img': m.group(4).strip(), 'choice_id': m.group(2), 'subscription': bool(m.group(5)), 'desc': ''}
            for j in range(i + 1, min(i + 12, len(L))):
                mm = re.match(r'^寄附金額([\d,]+)円', L[j])
                if mm:
                    it['amount'] = int(mm.group(1).replace(',', ''))
                    break
            items.append(it)
            i += 1
            continue
        m = re.match(r'^\{img:(https?://shikaoi-furusato\.jp/wp-content/uploads/[^}]+)\}$', l)
        if m and i + 2 < len(L) and not L[i + 1].startswith('{img'):
            name, j = L[i + 2], i + 3
            if len(name) <= 8 and j < len(L) and not L[j].startswith('{img') and len(L[j]) < 30:
                name, j = name + L[j], j + 1
            desc = []
            while j < len(L) and not L[j].startswith('{img') and not L[j].startswith('[') and len(desc) < 4:
                desc.append(L[j])
                j += 1
            items.append({'name': name, 'img': m.group(1).replace('http://', 'https://'), 'desc': ''.join(desc)})
            i = j
            continue
        i += 1
    return items


def photo_url(slug, gid, img):
    if gid in PHOTO_OVERRIDE:
        imgs = re.findall(r'\{img:(https?://shikaoi-furusato\.jp/[^}]+)\}', '\n'.join(text_lines(slug)))
        img = next(u for u in imgs if u.endswith(PHOTO_OVERRIDE[gid])).replace('http://', 'https://')
    if not img.startswith(SITE + '/'):
        raise SystemExit(f'町サイト以外の画像は使わない: {gid} {img}')
    return img


def first_sentence(s, limit=80):
    s = re.sub(r'ふるさとチョイスでは.*$', '', s)
    m = re.match(r'^(.+?。)', s)
    s = m.group(1) if m else s
    return s if len(s) <= limit else s[:limit - 1] + '…'


def save_photo(url, gid):
    os.makedirs('public/gift-photos', exist_ok=True)
    req = urllib.request.Request(urllib.parse.quote(url, safe=':/%?=&'), headers={'User-Agent': 'shikaoi-3d-guide-import'})
    raw = urllib.request.urlopen(req, timeout=30).read()
    im = Image.open(io.BytesIO(raw)).convert('RGB')
    w, h = im.size
    big = im.copy(); big.thumbnail((1200, 1200)); big.save(f'public/gift-photos/{gid}.jpg', quality=80, optimize=True)
    sm = im.copy(); sm.thumbnail((520, 520)); sm.save(f'public/gift-photos/{gid}-s.jpg', quality=74, optimize=True)
    return {'file': f'gift-photos/{gid}.jpg', 'thumb': f'gift-photos/{gid}-s.jpg', 'source_url': url, 'w': w, 'h': h}


def main():
    cache, gifts = {}, []
    for slug, prefix, gid, cat, provider, place in PICKS:
        items = cache.setdefault(slug, items_of(slug))
        it = next((x for x in items if x['name'].startswith(prefix)), None)
        if not it:
            raise SystemExit(f'not found: {slug} / {prefix}')
        name = it['name']
        if slug == 'tokachi_takada_farm':
            name = 'ジャージー牛乳'  # 見出しと説明が1行に連結されるページのため品名を整える
        g = {
            'id': gid, 'name': name, 'category': cat, 'provider_name': provider, 'provider_place_id': place,
            'description': first_sentence(it['desc']) if it.get('desc') else '',
            'amount_yen': it.get('amount'), 'choice_id': it.get('choice_id'), 'subscription': it.get('subscription', False),
            'page_url': f'{SITE}/gift/{slug}/',
            'photo': save_photo(photo_url(slug, gid, it['img']), gid),
        }
        gifts.append(g)
        print(gid, name, g['amount_yen'], g['choice_id'])
    doc = {
        '_note': '鹿追町ふるさと納税サイト（町公式）の特集ページで紹介されている返礼品から選んだおすすめ。寄附金額は特集ページに金額が掲載されている品のみ（変わることがあるため画面で最新はポータルで確認と表示）。写真は同サイト掲載の返礼品写真。',
        'source': {'publisher': '鹿追町ふるさと納税サイト', 'url': SITE + '/', 'retrieved_at': TODAY},
        'photo_credit': '写真：鹿追町ふるさと納税サイト',
        'approved': True,
        'approved_note': '発注者の公開指示（2026-12-19）。返礼品情報は町公式ふるさと納税サイトを参照するよう指示あり。',
        'gifts': gifts,
    }
    with open('data/curation/gifts.json', 'w', encoding='utf-8') as f:
        json.dump(doc, f, ensure_ascii=False, indent=1)
        f.write('\n')


if __name__ == '__main__':
    main()
