// モデルコース（案）。掲載中の施設だけで組み、移動時間は道路データで計算する（直線は使わない）。
// status: 'review'＝発注者・観光協会の確認前（案内画面には出さず、?preview=1 のときだけ表示）。確認後に 'published'。
// 2026-12-20：3コースとも発注者の承認により公開。
// 文言は [ja, en, zh-Hant, zh-Hans, ko]。営業日・季節の注意は各施設の営業時間から画面で判定して表示する。
// 作成 2026-12-20
// tags: short（2時間ほど）・rainy（雨の日も）・family（家族向け）・winter（冬）。months：おすすめの月（画面で今の季節のものを上に出す）。省略＝通年。
// 2026-12-20 追加の3コース（town-rainy・winter-kotan・family-urimaku）は確認前（review）。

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
  {
    id: 'town-rainy', status: 'review', mode: 'car', tags: ['short', 'rainy'],
    title: ['2時間 まちなか・雨の日も', '2 hours in town (rainy days too)', '2小時市區漫遊（雨天也OK）', '2小时市区漫游（雨天也OK）', '2시간 시내 둘러보기(비 오는 날도)'],
    summary: ['道の駅で町を知り、美術館で絵画を鑑賞、ギャラリーカフェでひと休み。屋内中心の短いコース。',
      'Get to know the town at the roadside station, see paintings at the art museum, and relax at a gallery café. A short, mostly indoor course.',
      '在道之驛認識小鎮，到美術館欣賞畫作，再到藝廊咖啡館休息。以室內為主的短行程。',
      '在道之驿认识小镇，到美术馆欣赏画作，再到画廊咖啡馆休息。以室内为主的短行程。',
      '휴게소에서 마을을 알아보고, 미술관에서 그림을 감상한 뒤 갤러리 카페에서 휴식. 실내 중심의 짧은 코스.'],
    stops: [
      { place_id: 'michinoeki-shikaoi', stay_min: 30 },
      { place_id: 'fukuhara-art-museum', stay_min: 50 },
      { place_id: 'hareruya', stay_min: 40, note: ['土・日・月曜は定休', 'Closed Sat, Sun and Mon', '週六、日、一公休', '周六、日、一休息', '토·일·월요일 정기휴무'] },
    ],
  },
  {
    id: 'winter-kotan', status: 'review', mode: 'car', tags: ['winter'], months: [1, 2, 3],
    title: ['冬の然別湖・コタンと温泉', 'Winter at Lake Shikaribetsu: Kotan and hot spring', '冬季然別湖・冰上村與溫泉', '冬季然别湖・冰上村与温泉', '겨울 시카리베쓰호・코탄과 온천'],
    summary: ['凍った湖の上にできる氷の村「しかりべつ湖コタン」を歩き、湖畔の温泉で温まる冬だけのコース。',
      'Walk the ice village "Kotan" built on the frozen lake, then warm up at a lakeside hot spring. Winter only.',
      '漫步結冰湖面上的冰之村「然別湖冰上村」，再到湖畔溫泉暖身。冬季限定行程。',
      '漫步结冰湖面上的冰之村“然别湖冰上村”，再到湖畔温泉暖身。冬季限定行程。',
      '얼어붙은 호수 위에 생기는 얼음 마을 "시카리베쓰호 코탄"을 걷고, 호숫가 온천에서 몸을 녹이는 겨울 한정 코스.'],
    stops: [
      { place_id: 'ougigahara-observatory', stay_min: 15 },
      { place_id: 'kotan-venue', stay_min: 90, note: ['開催は例年1月下旬〜3月下旬。日程はイベント情報で確認', 'Usually late Jan to late Mar. Check the event page for dates.', '每年約1月下旬至3月下旬，日期請見活動資訊', '每年约1月下旬至3月下旬，日期请见活动信息', '보통 1월 하순~3월 하순. 일정은 이벤트 정보에서 확인'] },
      { place_id: 'hotel-fusui', stay_min: 60, note: ['日帰り入浴（受付時間を確認）', 'Day-use bath (check reception hours)', '純泡湯（請確認受理時間）', '纯泡汤（请确认受理时间）', '당일 입욕 (접수 시간 확인)'] },
    ],
  },
  {
    id: 'family-urimaku', status: 'review', mode: 'car', tags: ['family'], months: [4, 5, 6, 7, 8, 9, 10, 11],
    title: ['家族で瓜幕 馬・釣り・ソフトクリーム', 'Family day in Urimaku: horses, fishing and soft serve', '親子瓜幕遊：馬・釣魚・霜淇淋', '亲子瓜幕游：马・钓鱼・冰淇淋', '가족과 우리마쿠: 말·낚시·소프트아이스크림'],
    summary: ['ライディングパークで馬とふれあい、やまべ園で釣りと昼食、牧場のレストランでソフトクリーム。',
      'Meet horses at the riding park, fish and have lunch at Yamabe-en, then enjoy soft serve at a farm restaurant.',
      '在騎馬公園親近馬兒，到山女鱒園釣魚、吃午餐，最後在牧場餐廳吃霜淇淋。',
      '在骑马公园亲近马儿，到山女鳟园钓鱼、吃午餐，最后在牧场餐厅吃冰淇淋。',
      '라이딩 파크에서 말과 교감하고, 야마베엔에서 낚시와 점심, 목장 레스토랑에서 소프트아이스크림.'],
    stops: [
      { place_id: 'riding-park', stay_min: 60, note: ['乗馬体験は予約・料金を確認', 'Check booking and fees for riding', '騎馬體驗請確認預約與費用', '骑马体验请确认预约与费用', '승마 체험은 예약·요금 확인'] },
      { place_id: 'yamabe-en', stay_min: 90, note: ['釣りと食事のセットあり', 'Fishing-and-meal sets available', '有釣魚加餐點的套餐', '有钓鱼加餐点的套餐', '낚시와 식사 세트 있음'] },
      { place_id: 'country-home-fukei', stay_min: 40 },
    ],
  },
];
