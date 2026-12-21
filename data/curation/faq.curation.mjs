// 案内デスクでよく聞かれること（便利情報の「よくある質問」）。
// 出典に書かれている事業所・電話・時間だけを載せる（推測で補わない）。文言は [ja, en, zh-Hant, zh-Hans, ko]。
// 事業所名・住所は日本語のまま表示する（現地の看板・電話で通じる表記）。
const VISITOR = { url: 'https://www.shikaoi.net/contents/visitor/', label: '鹿追町観光協会「観光ビジター&タウン情報」', checked_at: '2026-12-20' };
const ACCESS = { url: 'https://www.town.shikaoi.lg.jp/sightseeing/map_access/', label: '鹿追町「鹿追の地図と交通アクセス」', checked_at: '2026-12-20' };

export const FAQ = [
  {
    id: 'bus', icon: 'route', source: ACCESS,
    q: ['帯広・空港・新得駅へのバスは？', 'Buses to Obihiro, the airport or Shintoku Station?', '往帶廣、機場、新得站的巴士？', '往带广、机场、新得站的巴士？', '오비히로·공항·신토쿠역 가는 버스는?'],
    a: ['帯広駅バスターミナルとの間は拓殖バス「新得・鹿追・然別湖線」で約1時間。とかち帯広空港へは帯広駅で乗り換え（空港〜帯広駅 約50分）。JR新得駅までは拓殖バス・タクシー等で約20分。時刻は拓殖バスでご確認ください。',
      'Takushoku Bus (Shintoku–Shikaoi–Lake Shikaribetsu line) runs to Obihiro Station Bus Terminal in about 1 hour. For Tokachi-Obihiro Airport, change at Obihiro Station (about 50 min). JR Shintoku Station is about 20 min by Takushoku Bus or taxi. Check the timetable with Takushoku Bus.',
      '搭乘拓殖巴士「新得・鹿追・然別湖線」到帶廣站巴士總站約1小時。往十勝帶廣機場請在帶廣站轉乘（約50分鐘）。到JR新得站搭拓殖巴士或計程車約20分鐘。時刻請向拓殖巴士確認。',
      '乘坐拓殖巴士“新得・鹿追・然别湖线”到带广站巴士总站约1小时。去十胜带广机场请在带广站换乘（约50分钟）。到JR新得站乘拓殖巴士或出租车约20分钟。时刻请向拓殖巴士确认。',
      '다쿠쇼쿠 버스 "신토쿠·시카오이·시카리베쓰호선"으로 오비히로역 버스터미널까지 약 1시간. 도카치오비히로 공항은 오비히로역에서 환승(약 50분). JR 신토쿠역까지는 다쿠쇼쿠 버스·택시 등으로 약 20분. 시각은 다쿠쇼쿠 버스에서 확인하세요.'],
    entries: [{ name: '北海道拓殖バス 鹿追営業所', address: '鹿追町バスステーション（JA鹿追町前）', tel: '0156-66-2224', source: VISITOR }],
    links: [{ label: ['拓殖バス（時刻表・路線図）', 'Takushoku Bus (timetable & route map)', '拓殖巴士（時刻表・路線圖）', '拓殖巴士（时刻表・路线图）', '다쿠쇼쿠 버스(시각표·노선도)'], url: 'http://www.takubus.com/' }],
  },
  {
    id: 'taxi', icon: 'car', source: VISITOR,
    q: ['タクシーを呼びたい', 'I need a taxi', '想叫計程車', '想叫出租车', '택시를 부르고 싶어요'],
    a: ['町内のタクシー会社です。電話で呼んでください。', 'The local taxi company. Please call them.', '鎮上的計程車公司，請打電話叫車。', '镇上的出租车公司，请打电话叫车。', '마을의 택시 회사입니다. 전화로 불러 주세요.'],
    entries: [{ name: '鹿追ハイヤー', address: '鹿追町新町2丁目24', tel: '0156-66-2525' }],
  },
  {
    id: 'medical', icon: 'alert', source: VISITOR,
    q: ['病院・薬局は？', 'Hospital or pharmacy?', '醫院、藥局在哪？', '医院、药店在哪？', '병원·약국은?'],
    a: ['急病・けがで緊急のときは 119 へ。', 'In an emergency, call 119.', '緊急傷病請撥 119。', '紧急伤病请拨 119。', '응급 상황에는 119로 전화하세요.'],
    entries: [
      { name: '鹿追町国保病院', address: '鹿追町東町1丁目38', tel: '0156-66-2031' },
      { name: '(有)臼井天光堂（薬局）', address: '鹿追町新町2丁目28番地', tel: '0156-66-2456' },
      { name: 'まつもと薬局しかおい店', address: '鹿追町東町3丁目1番地', tel: '0156-67-9008' },
      { name: 'とりもと調剤薬局', address: '鹿追町新町1丁目5', tel: '0156-69-7780' },
    ],
  },
  {
    id: 'fuel', icon: 'car', source: VISITOR,
    q: ['ガソリンスタンドは？', 'Gas stations?', '加油站在哪？', '加油站在哪？', '주유소는?'],
    a: ['土・日曜に休むスタンドもあります。', 'Some stations close on weekends.', '部分加油站週末休息。', '部分加油站周末休息。', '주말에 쉬는 곳도 있습니다.'],
    entries: [
      { name: 'ホクレン 鹿追SS', address: '鹿追町西町4丁目6', tel: '0156-66-2430', hours: '3〜10月 8:00〜19:00／11〜2月 8:30〜18:30／日曜 9:00〜18:00' },
      { name: 'ENEOS 鹿追SS', address: '鹿追町東町1-2', tel: '0156-66-2423', hours: '8:30〜18:30（土・日曜休み）' },
      { name: 'コスモ石油 笹川SS', address: '鹿追町笹川北8線11-7', tel: '0156-66-2323', hours: '6:00〜18:00（不定休）' },
      { name: 'ホクレン 瓜幕SS', address: '鹿追町瓜幕西1丁目2', tel: '0156-67-2131', hours: '8:30〜17:15（土・日・祝休み）' },
      { name: 'ホクレン 東瓜幕SS', address: '鹿追町東瓜幕西16線25-44', tel: '0156-67-2331', hours: '8:30〜17:15（土・日・祝休み）' },
    ],
  },
  {
    id: 'shop', icon: 'shop', source: VISITOR,
    q: ['コンビニ・スーパーは？', 'Convenience stores & supermarkets?', '便利商店、超市在哪？', '便利店、超市在哪？', '편의점·슈퍼는?'],
    a: ['市街地の南町にコンビニが2軒あります。', 'There are two convenience stores in Minami-machi in town.', '市區南町有2家便利商店。', '市区南町有2家便利店。', '시내 미나미마치에 편의점이 2곳 있습니다.'],
    entries: [
      { name: 'セブン-イレブン鹿追南町店', address: '鹿追町南町2丁目11番地', tel: '0156-69-7800', hours: '24時間・年中無休' },
      { name: 'セイコーマート鹿追店', address: '鹿追町南町3丁目6-10', tel: '0156-66-3800', hours: '6:00〜23:00・年中無休' },
      { name: '鹿追町農協Ａコープ 鹿追店', address: '鹿追町新町4丁目', tel: '0156-66-2250', hours: '9:00〜19:30（閉店時間変更あり）' },
      { name: 'フクハラ鹿追', address: '鹿追町新町4丁目', tel: '0156-66-3575', hours: '9:00〜20:00' },
      { name: '鹿追町農協Ａコープ 瓜幕店', address: '鹿追町瓜幕西1丁目4', tel: '0156-67-2117', hours: '9:00〜17:45' },
    ],
  },
  {
    id: 'laundry', icon: 'info', source: VISITOR,
    q: ['コインランドリーは？', 'Coin laundry?', '投幣洗衣店？', '自助洗衣店？', '코인 세탁소는?'],
    a: ['Ａコープ鹿追店にあります。', 'At A-Coop Shikaoi.', '位於A-Coop鹿追店。', '位于A-Coop鹿追店。', 'A코프 시카오이점에 있습니다.'],
    entries: [{ name: 'コインランドリー Ａコープ鹿追店', address: '鹿追町新町4丁目44-1', tel: '0156-66-2250', hours: '5:00〜23:00・年中無休' }],
  },
  {
    id: 'car-repair', icon: 'car', source: VISITOR,
    q: ['車の故障・パンク', 'Car trouble or a flat tire', '車子故障、爆胎', '车子故障、爆胎', '차 고장·펑크'],
    a: ['町内の自動車修理工場です。', 'Local car repair shops.', '鎮上的汽車修理廠。', '镇上的汽车修理厂。', '마을의 자동차 정비소입니다.'],
    entries: [
      { name: 'カーサービスしかおい（有）佐々木自動車', address: '鹿追町西町3丁目10-33', tel: '0156-66-2547' },
      { name: '（有）日吉鐵工車輛', address: '鹿追町西町4丁目1', tel: '0156-66-2666' },
    ],
  },
];
