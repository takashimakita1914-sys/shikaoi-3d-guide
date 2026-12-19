// イベント・サイネージ・キオスク設定の初期データ。
// 日程は出典で確認できたもののみ確定日として登録する。過年度の日程を翌年へ流用しない（仕様 §11）。
const SRC_EVENT = { id: 'shikaoi-net:eventschedule', url: 'https://www.shikaoi.net/contents/eventschedule/', publisher: '鹿追町観光協会', retrieved_at: '2026-12-19' };
const SRC_LAKE = { id: 'shikaoi-net:shikaribetsu', url: 'https://www.shikaoi.net/contents/shikaribetsu/', publisher: '鹿追町観光協会', retrieved_at: '2026-12-19' };
const SRC_FISH = { id: 'shikaoi-net:2', url: 'https://www.shikaoi.net/detail/2', publisher: '鹿追町観光協会', retrieved_at: '2026-12-19' };

const ed = (event_id, year, extra) => ({
  id: `${event_id}-${year}`, event_id, year, start_date: null, end_date: null, status_override: null, status_note: null,
  details: [], safety: [], source: SRC_EVENT, verified_at: '2026-12-19', publication_status: 'published', ...extra,
});

export const EVENTS = [
  {
    id: 'kotan', venue_photos: true, name: 'しかりべつ湖コタン', name_en: 'Shikaribetsu Kotan (ice village)', place_id: 'kotan-venue', season: 'winter', feature: 'kotan',
    summary: '完全結氷した然別湖の上に、冬の間だけ現れる氷と雪の村。アイスバーや氷上露天風呂などが楽しめる。',
    official_url: 'https://kotan.jp', contact: 'しかりべつ湖コタン実行委員会',
    editions: [
      ed('kotan', 2027, {
        typical_period: '例年1月下旬〜3月下旬（約60日間）',
        status_note: '2027年の開催日程・実施内容は公式発表待ちです（確認日 2026-12-19）。',
        safety: [
          '湖の結氷状況・安全は主催者の発表に従ってください。会場外の湖上には立ち入らないでください。',
          '標高約800mのため厳しい寒さになります。防寒着・滑りにくい靴を用意してください。',
          '冬期の路面凍結・通行規制を出発前に公式の道路情報で確認してください。',
        ],
        source: SRC_LAKE,
      }),
    ],
    publication_status: 'published',
  },
  {
    id: 'fukuhara-sanso', name: '福原山荘の紅葉', name_en: 'Autumn leaves at Fukuhara Sanso', place_id: null, season: 'autumn', feature: 'fukuhara',
    summary: '1年に1度、紅葉の時期だけ庭園を無料で一般公開。植えられた木々と周囲の自然林が調和した紅葉の庭園。',
    official_url: null, contact: '鹿追町観光協会（0156-66-1135 観光インフォメーションデスク）',
    editions: [
      ed('fukuhara-sanso', 2027, {
        typical_period: '例年9月中旬〜10月中旬の約1か月（期間限定公開・無料）',
        status_note: '2027年の公開期間は未発表です。公開期間外は入場できません。',
        safety: ['公開期間外は入場できません。', '園内は指定された散策ルートのみを歩いてください。'],
      }),
    ],
    publication_status: 'published',
  },
  {
    id: 'hakujyahime', name: '白蛇姫まつり', name_en: 'Hakujyahime Festival', place_id: 'lake-shikaribetsu', season: 'summer',
    summary: '然別湖に伝わるアイヌの「白蛇姫伝説」にちなむ祭り。全長13mの親蛇と8mの子蛇が舞う白蛇姫舞やカムイ・ノミ。',
    official_url: 'https://shikaoi-hakujyahimemai.studio.site', contact: '鹿追町観光協会',
    editions: [ed('hakujyahime', 2027, { typical_period: '例年7月第1土曜日', status_note: '2027年の開催日は公式発表を確認してください。' })],
    publication_status: 'published',
  },
  {
    id: 'endurance', name: '北海道エンデュランス馬術大会', name_en: 'Hokkaido Endurance Riding', place_id: 'riding-park', season: 'summer',
    summary: '国内最長120kmの乗馬専用路「馬の道」を舞台に、馬の持久力を競う馬術大会。', contact: '鹿追町役場瓜幕支所',
    editions: [ed('endurance', 2027, { typical_period: '例年6月中旬', status_note: '2027年の日程は未発表です。' })],
    publication_status: 'published',
  },
  {
    id: 'hanabi', name: '鹿追町民花火大会', name_en: 'Shikaoi Fireworks', place_id: null, season: 'summer',
    summary: '然別川河川敷で、至近距離から打ち上がる4000発以上の花火を寝転んで見上げる花火大会。', contact: '鹿追町花火大会実行委員会',
    editions: [ed('hanabi', 2027, { typical_period: '例年7月下旬', status_note: '2027年の日程は未発表です。' })],
    publication_status: 'published',
  },
  {
    id: 'sangyo-matsuri', name: 'ふるさと産業まつり', name_en: 'Furusato Industry Festival', place_id: 'michinoeki-shikaoi', season: 'autumn',
    summary: '道の駅しかおい特設会場で開催される秋の収穫祭。採れたての農産物が並ぶ食の祭典。', contact: 'ふるさと産業まつり実行委員会',
    editions: [ed('sangyo-matsuri', 2027, { typical_period: '例年9月下旬', status_note: '2027年の日程は未発表です。' })],
    publication_status: 'published',
  },
  {
    id: 'great-fishing', venue_photos: true, name: 'グレートフィッシング然別湖', name_en: 'Great Fishing Lake Shikaribetsu', place_id: 'great-fishing-shikaribetsu', season: 'summer',
    summary: '1年のうち約50日間・1日50名限定で然別湖を特別解禁するキャッチアンドリリースの釣り。', official_url: 'https://www.shikaribetsu.com',
    editions: [
      ed('great-fishing', 2026, { id: 'great-fishing-2026-spring', start_date: '2026-05-27', end_date: '2026-06-28', typical_period: '春期', source: SRC_FISH }),
      ed('great-fishing', 2026, { id: 'great-fishing-2026-autumn', start_date: '2026-09-18', end_date: '2026-10-04', typical_period: '秋期', source: SRC_FISH }),
      ed('great-fishing', 2027, { typical_period: '例年 春期（5〜6月）・秋期（9〜10月）', status_note: '2027年の開催期間は公式発表を確認してください。', source: SRC_FISH }),
    ],
    publication_status: 'published',
  },
  {
    id: 'sakura', venue_photos: true, name: '桜並木の遊歩道（エゾヤマザクラ）', name_en: 'Cherry blossoms on the river promenade', place_id: 'sakura-promenade', season: 'spring',
    summary: '然別川の堤防約18kmに続くエゾヤマザクラの並木。見頃は例年5月中旬（開花状況は年により異なる）。',
    editions: [ed('sakura', 2027, { typical_period: '例年5月中旬が見頃', status_note: '開花状況は年により異なります。', source: { id: 'shikaoi-net:65', url: 'https://www.shikaoi.net/detail/65', publisher: '鹿追町観光協会', retrieved_at: '2026-12-19' } })],
    publication_status: 'published',
  },
];

// ふるさと納税：返礼品の個別情報（品名・寄附額・受付状態）は公式ポータル／町公式サイトで確認できていないため登録しない。
// 観光協会サイトで「ふるさと納税出品しています」と記載のある事業者を紹介し、町公式ページへ案内する。
export const FURUSATO_TOWN_URL = 'https://www.town.shikaoi.lg.jp/furusato/';
export const GIFTS = [];

export const SIGNAGE = [
  { id: 'furusato-main', kind: 'furusato', title: '鹿追町のふるさと納税', body: '鹿追の牧場・畑・湖が育てた恵みを、ご自宅へ。寄附のお手続きはお手持ちのスマートフォンで。', target: '#/furusato', qr_url: FURUSATO_TOWN_URL, seconds: 12, weight: 3, priority: 10, visual: 'aerial', focus: [142.9888, 43.099], publication_status: 'published' },
  { id: 'furusato-providers-dairy', kind: 'furusato', title: '牧場と乳製品の町', body: '鹿追チーズ工房、カントリーホーム風景など、町内の事業者がふるさと納税に出品しています（観光協会サイト掲載）。', target: '#/furusato', qr_url: FURUSATO_TOWN_URL, seconds: 12, weight: 2, priority: 5, visual: 'aerial', focus: [143.0238, 43.1647], publication_status: 'published' },
  { id: 'furusato-providers-meat', kind: 'furusato', title: '十勝放牧黒豚・鹿追の食', body: '雪あかり［十勝放牧黒豚］、鹿追ソーセージファクトリーなどの出品事業者を紹介しています。', target: '#/furusato', qr_url: FURUSATO_TOWN_URL, seconds: 12, weight: 2, priority: 5, visual: 'aerial', focus: [142.99, 43.1264], publication_status: 'published' },
  { id: 'tour-shikaribetsu', kind: 'tourism', title: '天空の湖・然別湖', body: '標高約800m、北海道でいちばん高いところにある自然湖。', target: '#/place/lake-shikaribetsu', qr_url: null, seconds: 12, weight: 2, priority: 5, visual: 'map', focus: [143.1159, 43.2771], publication_status: 'published' },
  { id: 'tour-ougigahara', kind: 'tourism', title: '扇ヶ原展望台', body: '十勝平野と日高山脈を一望する絶景ポイント。', target: '#/place/ougigahara-observatory', qr_url: null, seconds: 12, weight: 1, priority: 3, visual: 'map', focus: [143.0769, 43.2433], publication_status: 'published' },
  { id: 'gourmet-jingis', kind: 'gourmet', title: '鹿追に来たら、煮込みジンギスカン', body: '大阪屋の名物。鉄鍋で玉ねぎとラム肉を特製ダレで煮込む。', target: '#/place/osakaya', qr_url: null, seconds: 12, weight: 1, priority: 3, visual: 'map', focus: [142.9871, 43.1004], publication_status: 'published' },
  { id: 'gourmet-soft', kind: 'gourmet', title: '牧場のソフトクリーム', body: '酪農の町・鹿追。料理から探すなら「ソフトクリーム」をタッチ。', target: '#/food/softcream', qr_url: null, seconds: 12, weight: 1, priority: 3, visual: 'map', focus: [143.0963, 43.1874], publication_status: 'published' },
  { id: 'gourmet-soba', kind: 'gourmet', title: '鹿追そば', body: '古くから良質なそば粉の産地。二八そば、牡丹そばの手打ちも。', target: '#/food/soba', qr_url: null, seconds: 12, weight: 1, priority: 3, visual: 'map', focus: [142.983, 43.1084], publication_status: 'published' },
  { id: 'event-kotan', kind: 'event', title: 'しかりべつ湖コタン', body: '例年1月下旬〜3月下旬、凍った湖上に氷の村が現れます。2027年の日程は公式発表をご確認ください。', target: '#/event/kotan', qr_url: 'https://kotan.jp', seconds: 12, weight: 1, priority: 5, visual: 'map', focus: [143.1045, 43.2722], start_at: '2026-11-01T00:00:00+09:00', end_at: '2027-03-31T23:59:59+09:00', publication_status: 'published' },
];

export const ALERTS = [
  { id: 'kanda-nissho-closure', level: 'info', title: '神田日勝記念美術館は長期休館中', body: '施設改修のため2027年3月31日まで（予定）休館しています。敷地内には立ち入れません。', source_url: 'https://www.shikaoi.net/detail/31', start_at: '2026-04-01T00:00:00+09:00', end_at: '2027-03-31T23:59:59+09:00', publication_status: 'published' },
];

// 道路規制：公式情報で区間・期間を確認できたものはないため、公開データには登録しない（管理画面から登録する）。
export const RESTRICTIONS = [];

export const KIOSK = {
  location_name: '鹿追町観光インフォメーションデスク（道の駅しかおい）',
  origin: { lng: 142.988527, lat: 43.098062, accuracy: 'source_pin', note: '道の駅しかおいの建物（発注者が位置調整画面で指定。旧掲載座標は役場の建物上だったため 2026-12-19 補正）。デスク入口の座標は現地確認後に管理画面で更新してください。' },
  idle_seconds: 90,
  idle_warning_seconds: 15,
  default_locale: 'ja',
  signage_mix: { furusato: 50, tourism: 20, gourmet: 20, event: 10, alert: 0 },
  public_base_url: 'http://localhost:5173',
  freshness_days: 180,
};
