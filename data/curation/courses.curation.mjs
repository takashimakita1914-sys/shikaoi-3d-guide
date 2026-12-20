// モデルコース（案）。掲載中の施設だけで組み、移動時間は道路データで計算する（直線は使わない）。
// status: 'review'＝発注者・観光協会の確認前（案内画面には出さず、?preview=1 のときだけ表示）。確認後に 'published'。
// 2026-12-21：3コースとも発注者の承認により公開。
// 文言は [ja, en, zh-Hant, zh-Hans, ko]。営業日・季節の注意は各施設の営業時間から画面で判定して表示する。
// 作成 2026-12-20

export const COURSES = [
  {
    id: 'lake-drive', status: 'published', mode: 'car',
    title: ['天空の湖・然別湖ドライブ', 'Drive to Lake Shikaribetsu, the "lake in the sky"', '天空之湖・然別湖自駕', '天空之湖・然别湖自驾', '하늘의 호수・시카리베쓰호 드라이브'],
    summary: ['展望台で十勝平野を見下ろし、標高約800mの然別湖へ。湖畔の温泉で日帰り入浴。',
      'See the Tokachi Plain from a lookout, then head up to Lake Shikaribetsu (about 800 m). Finish with a day-use lakeside hot spring.',
      '在展望台俯瞰十勝平原，前往標高約800公尺的然別湖，最後在湖畔溫泉泡湯。',
      '在展望台俯瞰十胜平原，前往海拔约800米的然别湖，最后在湖畔温泉泡汤。',
      '전망대에서 도카치 평야를 내려다보고 해발 약 800m의 시카리베쓰호로. 호숫가 온천에서 당일 입욕.'],
    stops: [
      { place_id: 'ougigahara-observatory', stay_min: 20 },
      { place_id: 'lake-shikaribetsu', stay_min: 60 },
      { place_id: 'hotel-fusui', stay_min: 60, note: ['日帰り入浴（受付時間を確認）', 'Day-use bath (check reception hours)', '純泡湯（請確認受理時間）', '纯泡汤（请确认受理时间）', '당일 입욕 (접수 시간 확인)'] },
    ],
  },
  {
    id: 'town-art-sweets', status: 'published', mode: 'car',
    title: ['まちなかアートとスイーツ', 'Art and sweets in town', '市區藝術與甜點', '市区艺术与甜点', '시내 아트와 디저트'],
    summary: ['美術館で絵画を鑑賞し、併設のカフェでランチ。十勝の素材のケーキを味わい、道の駅でおみやげを。',
      'Enjoy paintings at the art museum and lunch at its café, taste cakes made with Tokachi ingredients, then shop for souvenirs at the roadside station.',
      '在美術館欣賞畫作，於附設咖啡廳享用午餐，品嚐十勝食材蛋糕，再到道之驛買伴手禮。',
      '在美术馆欣赏画作，于附设咖啡厅享用午餐，品尝十胜食材蛋糕，再到道之驿买伴手礼。',
      '미술관에서 그림을 감상하고 병설 카페에서 점심. 도카치 식재료 케이크를 맛보고 휴게소에서 기념품 쇼핑.'],
    stops: [
      { place_id: 'fukuhara-art-museum', stay_min: 60 },
      { place_id: 'cafe-enju', stay_min: 50, note: ['美術館と同じ建物', 'In the same building as the museum', '與美術館同一棟建築', '与美术馆同一栋建筑', '미술관과 같은 건물'] },
      { place_id: 'shikaoi-roku', stay_min: 30 },
      { place_id: 'michinoeki-shikaoi', stay_min: 30 },
    ],
  },
  {
    id: 'urimaku-horse-farm', status: 'published', mode: 'car',
    title: ['瓜幕 馬と牧場めぐり', 'Horses and farms of Urimaku', '瓜幕 馬與牧場之旅', '瓜幕 马与牧场之旅', '우리마쿠 말과 목장 둘러보기'],
    summary: ['馬の道の駅とライディングパーク、酪農家のファームレストラン、湧き水のチーズ工房をめぐる。',
      "Visit the horse-themed roadside station and riding park, a dairy farm's restaurant, and a cheese workshop using spring water.",
      '造訪以馬為主題的道之驛與騎馬公園、酪農家的農場餐廳，以及使用湧泉的起司工房。',
      '造访以马为主题的道之驿与骑马公园、酪农家的农场餐厅，以及使用涌泉的芝士工房。',
      '말을 테마로 한 휴게소와 승마 공원, 낙농가의 팜 레스토랑, 용천수를 쓰는 치즈 공방을 둘러본다.'],
    stops: [
      { place_id: 'riding-park', stay_min: 60, note: ['乗馬体験は日によって異なります（要確認）', 'Riding sessions vary by day (please check)', '騎馬體驗依日期而異（請確認）', '骑马体验依日期而异（请确认）', '승마 체험은 날짜에 따라 다름 (확인 필요)'] },
      { place_id: 'michinoeki-urimaku', stay_min: 20 },
      { place_id: 'country-home-fukei', stay_min: 60 },
      { place_id: 'shikaoi-cheese', stay_min: 20 },
    ],
  },
];
