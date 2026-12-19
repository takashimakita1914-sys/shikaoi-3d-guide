// メニューの多言語訳（英語 en／繁体字 zh-Hant／簡体字 zh-Hans／韓国語 ko）。
// 日本語の品名・説明（出典の掲載どおり）から作成した下書きで、店舗・ネイティブ確認前（status: 'draft'）。
// 画面では日本語の品名を必ず併記し、「翻訳は確認前」と表示する。価格・数量は日本語原文が正。
// 作成日：2026-12-19
// 形式：[en, zh-Hant, zh-Hans, ko]

export const MENU_TR_META = { status: 'draft', created_at: '2026-12-19' };

/** 区分名 */
export const SECTION_TR = {
  'デザート': ['Desserts', '甜點', '甜点', '디저트'],
  'ギフト': ['Gifts', '禮盒', '礼盒', '선물 세트'],
  '喫茶スペース（前日までの予約制）': ['Café space (reservation by the day before)', '咖啡空間（需前一天預約）', '咖啡空间（需前一天预约）', '카페 공간 (전날까지 예약제)'],
  '定食': ['Set meals', '定食套餐', '定食套餐', '정식'],
  '一品定食': ['Single-dish set meals', '單品定食', '单品定食', '단품 정식'],
  'やまべ（山女）料理': ['Yamabe (masu trout) dishes', 'Yamabe（山女鱒）料理', 'Yamabe（山女鳟）料理', '야마베(산천어) 요리'],
  '然別湖産おしょろこま（岩魚）料理': ['Oshorokoma (Dolly Varden char) from Lake Shikaribetsu', '然別湖產花羔紅點鮭（岩魚）料理', '然别湖产花羔红点鲑（岩鱼）料理', '시카리베쓰호산 오쇼로코마(곤들매기) 요리'],
  'しかりべつサーモン（虹鱒）料理': ['Shikaribetsu salmon (rainbow trout) dishes', '然別鮭魚（虹鱒）料理', '然别鲑鱼（虹鳟）料理', '시카리베쓰 연어(무지개송어) 요리'],
  'そのほか': ['Others', '其他', '其他', '기타'],
  '釣り堀': ['Fishing pond', '釣魚池', '钓鱼池', '낚시터'],
  'おすすめ': ['Recommended', '推薦', '推荐', '추천'],
};

/** 品目（キーは公開データの menu item id） */
export const ITEM_TR = {
  'daisougen-no-chiisana-ie--buffet': { name: ['All-you-can-eat plan (local side dishes, meat dishes, homemade sweets)', '吃到飽方案（在地食材小菜・肉料理・自製甜點）', '自助餐方案（本地食材小菜・肉料理・自制甜点）', '뷔페 플랜 (지역 식재료 반찬・고기 요리・수제 디저트)'] },

  'shikaoi-roku--cut-cake': { name: ['Cake slices (about 25 kinds)', '切片蛋糕（約25種）', '切块蛋糕（约25种）', '조각 케이크 (약 25종)'], note: ['About 25 kinds at 10:00 opening; until sold out', '10點開店時約有25種，售完為止', '10点开店时约有25种，售完为止', '10시 개점 시 약 25종, 품절 시 종료'] },
  'shikaoi-roku--roll-cake': { name: ['Roll cake', '蛋糕捲', '蛋糕卷', '롤케이크'] },
  'shikaoi-roku--macaron': { name: ['Macarons (10 kinds)', '馬卡龍（10種）', '马卡龙（10种）', '마카롱 (10종)'], note: ['Gift box of 5: ¥1,050 / 10: ¥1,980', '禮盒5入 1,050日圓・10入 1,980日圓', '礼盒5个装 1,050日元・10个装 1,980日元', '선물용 5개입 1,050엔・10개입 1,980엔'] },
  'shikaoi-roku--caramel': { name: ['Caramels (vanilla, salt, chocolate, strawberry, raspberry)', '牛奶糖（香草・鹽味・巧克力・草莓・覆盆子）', '牛奶糖（香草・盐味・巧克力・草莓・覆盆子）', '캐러멜 (바닐라・소금・초콜릿・딸기・라즈베리)'] },
  'shikaoi-roku--roku-gift': { name: ['Roku Gift (baked sweets and cookies), 7 pieces', 'Roku禮盒（烘焙點心與餅乾組合）7入', 'Roku礼盒（烘焙点心与饼干组合）7个装', '로쿠 기프트 (구움과자・쿠키 세트) 7개입'], note: ['10 pcs ¥2,000 / 15 pcs ¥3,000 / 18 pcs ¥3,500 / 20 pcs ¥4,000. Reservations accepted', '10入 2,000日圓／15入 3,000日圓／18入 3,500日圓／20入 4,000日圓。可預約', '10个装 2,000日元／15个装 3,000日元／18个装 3,500日元／20个装 4,000日元。可预约', '10개입 2,000엔／15개입 3,000엔／18개입 3,500엔／20개입 4,000엔. 예약 가능'] },
  'shikaoi-roku--cookie-gift': { name: ['Cookie gift, 2 pieces', '餅乾禮盒 2入', '饼干礼盒 2个装', '쿠키 기프트 2개입'], note: ['3 pcs ¥460 / ¥680, 5 pcs ¥1,000, 7 pcs ¥1,350', '3入 460日圓・680日圓／5入 1,000日圓／7入 1,350日圓', '3个装 460日元・680日元／5个装 1,000日元／7个装 1,350日元', '3개입 460엔・680엔／5개입 1,000엔／7개입 1,350엔'] },
  'shikaoi-roku--pancake': { name: ['Pancakes', '鬆餅', '松饼', '팬케이크'] },
  'shikaoi-roku--pancake-cream': { name: ['Pancakes with whipped cream', '鬆餅（附鮮奶油）', '松饼（配鲜奶油）', '팬케이크 (생크림 포함)'] },

  'torisei-shikaoi--yakitori': { name: ['Charcoal-grilled chicken yakitori', '炭烤嫩雞串燒', '炭烤嫩鸡串烧', '영계 숯불 꼬치구이'] },
  'torisei-shikaoi--karaage': { name: ['Fried chicken (karaage)', '日式炸雞', '日式炸鸡', '가라아게 (닭튀김)'] },

  'bikkuri-sushi--nigiri': { name: ['Nigiri sushi', '握壽司', '握寿司', '니기리 초밥'] },
  'bikkuri-sushi--chirashi': { name: ['Raw fish chirashi sushi', '生魚散壽司', '生鱼散寿司', '나마 지라시 (회덮밥 초밥)'] },

  'osakaya--nikomi-jingis': { name: ['Simmered Genghis Khan (lamb hot pot)', '燉煮成吉思汗烤羊肉', '炖煮成吉思汗烤羊肉', '니코미 징기스칸 (양고기 전골)'] },
  'hayakawa--shikajin': { name: ['Venison Genghis Khan (“Shika-jin”)', '鹿肉成吉思汗烤肉（鹿Jin）', '鹿肉成吉思汗烤肉（鹿Jin）', '사슴고기 징기스칸 (시카진)'] },

  'shokujidokoro-spot--katsudon': { name: ['Katsudon (Shikaoi pork loin cutlet on rice)', '豬排丼（鹿追產豬里肌）', '猪排盖饭（鹿追产猪里脊）', '가쓰동 (시카오이산 돼지 등심)'] },
  'shokujidokoro-spot--misoyaki': { name: ['Miso-grilled pork', '味噌燒', '味噌烧', '된장구이'] },
  'shokujidokoro-spot--butadon': { name: ['Butadon (grilled pork on rice)', '豬肉丼', '猪肉盖饭', '부타동 (돼지고기 덮밥)'] },
  'shokujidokoro-spot--tonkatsu': { name: ['Tonkatsu (pork cutlet)', '炸豬排', '炸猪排', '돈가스'] },
  'shokujidokoro-spot--shogayaki': { name: ['Ginger pork', '薑燒豬肉', '姜烧猪肉', '생강구이 (쇼가야키)'] },

  'yamabe-en--teishoku-5': { name: ['5-dish set meal', '5品定食', '5品定食', '5품 정식'] },
  'yamabe-en--teishoku-4': { name: ['4-dish set meal', '4品定食', '4品定食', '4품 정식'] },
  'yamabe-en--teishoku-3': { name: ['3-dish set meal', '3品定食', '3品定食', '3품 정식'] },
  'yamabe-en--salmon-karaage-teishoku': { name: ['Fried Shikaribetsu salmon set meal', '炸然別鮭魚定食', '炸然别鲑鱼定食', '시카리베쓰 연어 가라아게 정식'] },
  'yamabe-en--yamabe-fry-teishoku': { name: ['Breaded yamabe trout set meal', '酥炸Yamabe鱒定食', '酥炸Yamabe鳟定食', '야마베 프라이 정식'] },
  'yamabe-en--sashimi-teishoku': { name: ['Sashimi set meal', '生魚片定食', '生鱼片定食', '회 정식'] },
  'yamabe-en--yamabe-fry': { name: ['Breaded yamabe trout', '酥炸Yamabe鱒', '酥炸Yamabe鳟', '야마베 프라이'] },
  'yamabe-en--yamabe-karaage': { name: ['Fried yamabe trout (karaage)', '炸Yamabe鱒', '炸Yamabe鳟', '야마베 가라아게'] },
  'yamabe-en--yamabe-shioyaki': { name: ['Salt-grilled yamabe trout', '鹽烤Yamabe鱒', '盐烤Yamabe鳟', '야마베 소금구이'] },
  'yamabe-en--oshorokoma-shioyaki': { name: ['Salt-grilled oshorokoma char', '鹽烤花羔紅點鮭', '盐烤花羔红点鲑', '오쇼로코마 소금구이'] },
  'yamabe-en--oshorokoma-karaage': { name: ['Fried oshorokoma char (karaage)', '炸花羔紅點鮭', '炸花羔红点鲑', '오쇼로코마 가라아게'] },
  'yamabe-en--salmon-sashimi': { name: ['Shikaribetsu salmon sashimi', '然別鮭魚生魚片', '然别鲑鱼生鱼片', '시카리베쓰 연어 회'] },
  'yamabe-en--salmon-shioyaki': { name: ['Salt-grilled Shikaribetsu salmon (medium)', '鹽烤然別鮭魚（中）', '盐烤然别鲑鱼（中）', '시카리베쓰 연어 소금구이 (중)'] },
  'yamabe-en--salmon-karaage': { name: ['Fried Shikaribetsu salmon (medium)', '炸然別鮭魚（中）', '炸然别鲑鱼（中）', '시카리베쓰 연어 가라아게 (중)'] },
  'yamabe-en--salmon-fry': { name: ['Breaded Shikaribetsu salmon', '酥炸然別鮭魚', '酥炸然别鲑鱼', '시카리베쓰 연어 프라이'] },
  'yamabe-en--onigiri': { name: ['Rice balls (bonito / pickled plum)', '飯糰（柴魚・梅子）', '饭团（木鱼花・梅子）', '오니기리 (가쓰오・매실)'] },
  'yamabe-en--rice': { name: ['Rice', '白飯', '米饭', '공깃밥'] },
  'yamabe-en--dashi': { name: ['Dashi broth', '高湯', '高汤', '다시 국물'] },
  'yamabe-en--fishing': { name: ['Fishing pond (rod and bait included, per person)', '釣魚池（附釣竿・魚餌，每人）', '钓鱼池（含钓竿・鱼饵，每人）', '낚시터 (낚싯대・미끼 포함, 1인)'], note: ['Take your catch home: yamabe ¥250/100g, rainbow trout ¥200/100g; cooking ¥250/100g', '釣到的魚可帶回：Yamabe鱒 每100g 250日圓・虹鱒 每100g 200日圓，代客料理 每100g 250日圓', '钓到的鱼可带走：Yamabe鳟 每100g 250日元・虹鳟 每100g 200日元，代客烹调 每100g 250日元', '잡은 물고기 포장: 야마베 100g당 250엔・무지개송어 100g당 200엔, 조리비 100g당 250엔'] },
  'yamabe-en--fishing-plan': { name: ['Fishing + meal plan (approx.)', '釣魚＋用餐方案（參考）', '钓鱼＋用餐方案（参考）', '낚시와 식사 플랜 (기준)'], note: ['Around ¥2,000 per person (depends on the weight of your catch)', '每人約2,000日圓（依釣到的魚重量而異）', '每人约2,000日元（视钓到的鱼重量而定）', '1인 2,000엔 전후 (잡은 물고기 무게에 따라 다름)'] },

  'country-home-fukei--soft': { name: ['Soft-serve ice cream (low-temperature pasteurized milk)', '霜淇淋（低溫殺菌牛奶）', '软冰淇淋（低温杀菌牛奶）', '소프트아이스크림 (저온살균 우유)'] },
  'country-home-fukei--pudding': { name: ['Pudding', '布丁', '布丁', '푸딩'] },
  'country-home-fukei--burger': { name: ['Special hamburger', '特製漢堡', '特制汉堡', '특제 햄버거'] },
  'country-home-fukei--ham': { name: ['Handmade ham and sausages', '手工火腿・香腸', '手工火腿・香肠', '수제 햄・소시지'] },

  'mori-no-kitchen-kawai--steak': { name: ['Tokachi beef steak', '十勝牛排', '十胜牛排', '도카치 소고기 스테이크'] },
  'mori-no-kitchen-kawai--hamburg': { name: ['Hamburg steak', '漢堡排', '汉堡排', '함박스테이크'] },

  'roadhouse-nest--pizza': { name: ['Handmade pizza (Shikaoi mozzarella)', '手工披薩（鹿追產莫札瑞拉起司）', '手工披萨（鹿追产马苏里拉奶酪）', '수제 피자 (시카오이산 모차렐라)'] },

  'michinoeki-urimaku--soft': { name: ['Soft-serve ice cream', '霜淇淋', '软冰淇淋', '소프트아이스크림'] },
  'michinoeki-urimaku--nikujaga-manju': { name: ['Nikujaga bun (meat and potato)', '馬鈴薯燉肉包', '土豆炖肉包', '니쿠자가 만쥬 (고기감자조림 찐빵)'] },

  'tokachi-shikaoi-soba--gobouten': { name: ['Soba with burdock tempura', '牛蒡天婦羅蕎麥麵', '牛蒡天妇罗荞麦面', '우엉튀김 소바'] },
  'tokachi-shikaoi-soba--nihachi': { name: ['Nihachi soba (80% buckwheat)', '二八蕎麥麵', '二八荞麦面', '니하치 소바 (메밀 80%)'] },

  'shinki-itten--kakiage-don': { name: ['Kakiage tempura on rice', '什錦炸天婦羅丼', '什锦炸天妇罗盖饭', '가키아게 덮밥'] },
  'shinki-itten--tempura': { name: ['Tempura', '天婦羅', '天妇罗', '덴푸라 (튀김)'] },
  'shinki-itten--butadon': { name: ['Butadon (grilled pork on rice)', '豬肉丼', '猪肉盖饭', '부타동 (돼지고기 덮밥)'] },
  'shinki-itten--katsudon': { name: ['Katsudon (pork cutlet on rice)', '豬排丼', '猪排盖饭', '가쓰동'] },

  'hananeko-bakery--bread': { name: ['Sliced bread, sweet breads, crusty breads (Tokachi wheat)', '吐司・甜麵包・硬式麵包（十勝產小麥）', '吐司・甜面包・硬式面包（十胜产小麦）', '식빵・단과자빵・하드 계열 빵 (도카치산 밀)'] },

  'cafe-mahalo--pasta': { name: ['Seasonal pasta', '季節義大利麵', '季节意大利面', '계절 파스타'] },
  'cafe-mahalo--pizza': { name: ['Pizza', '披薩', '披萨', '피자'] },
  'cafe-mahalo--parfait': { name: ['Monthly parfait', '每月限定聖代', '每月限定芭菲', '이달의 파르페'] },
  'cafe-mahalo--bento': { name: ['Takeout bento (Shikaoi beef and pork)', '外帶便當（鹿追產牛肉・豬肉）', '外带便当（鹿追产牛肉・猪肉）', '테이크아웃 도시락 (시카오이산 소고기・돼지고기)'] },

  'shikaoi-cheese--mozzarella': { name: ['Mozzarella cheese', '莫札瑞拉起司', '马苏里拉奶酪', '모차렐라 치즈'] },
  'shikaoi-cheese--cheddar': { name: ['Cheddar cheese', '切達起司', '切达奶酪', '체다 치즈'] },
  'shikaoi-cheese--gouda': { name: ['Gouda cheese', '高達起司', '高达奶酪', '고다 치즈'] },

  'cafe-enju--pasta': { name: ['Italian pasta', '義大利麵', '意大利面', '이탈리안 파스타'] },
  'cafe-enju--cake-set': { name: ['Homemade cake set', '手作蛋糕套餐', '手工蛋糕套餐', '수제 케이크 세트'] },
  'cafe-enju--lunch-set': { name: ['Lunch set (with salad and drink)', '午間套餐（附沙拉・飲料）', '午市套餐（含沙拉・饮料）', '런치 세트 (샐러드・음료 포함)'] },

  'kamokudo--bread': { name: ['Natural-yeast bread', '自製酵母麵包', '自制酵母面包', '자가제 효모빵'] },

  'cafe-mubanchi--french-toast': { name: ['French toast (maple syrup and soft-serve)', '法式吐司（附楓糖漿・霜淇淋）', '法式吐司（配枫糖浆・软冰淇淋）', '프렌치토스트 (메이플시럽・소프트아이스크림)'] },
  'cafe-mubanchi--yaki-curry': { name: ['Original baked curry', '原創焗烤咖哩', '原创焗烤咖喱', '오리지널 야키카레 (구운 카레)'] },

  'country-papa--noen-set': { name: ['Farm set (limited quantity)', '農園套餐（數量限定）', '农园套餐（数量限定）', '농원 세트 (수량 한정)'], description: ['About 10 items incl. Kitaakari potato curry croquette, simmered dishes, dressed vegetables', '北明馬鈴薯咖哩可樂餅、燉菜、涼拌菜、蔬菜等約10種', '北明土豆咖喱可乐饼、炖菜、凉拌菜、蔬菜等约10种', '기타아카리 감자 카레 고로케, 조림, 무침, 채소 등 10종'] },
  'country-papa--omurice': { name: ['Omurice (omelette rice)', '蛋包飯', '蛋包饭', '오므라이스'], description: ['Made with premium Shikaoi eggs', '使用鹿追產高級雞蛋', '使用鹿追产优质鸡蛋', '시카오이산 프리미엄 달걀 사용'] },
  'country-papa--omurice-hamburg': { name: ['Omurice & hamburg steak', '蛋包飯＆漢堡排', '蛋包饭＆汉堡排', '오므라이스 & 함박스테이크'] },
  'country-papa--piripiri-chicken': { name: ['Piri-piri chicken', '辣味雞（Piripiri Chicken）', '辣味鸡（Piripiri Chicken）', '피리피리 치킨'], description: ['Secret sweet-and-spicy soy-based sauce', '醬油基底的甜辣秘傳醬汁', '酱油基底的甜辣秘传酱汁', '간장 베이스의 달콤 매콤한 비법 소스'] },
  'country-papa--cheese-hamburg': { name: ['Cheese hamburg steak', '起司漢堡排', '芝士汉堡排', '치즈 함박스테이크'], description: ['Beef and pork blend; side vegetables also from Shikaoi', '牛豬混合絞肉，配菜蔬菜也產自鹿追', '牛猪混合肉馅，配菜蔬菜也产自鹿追', '소・돼지 혼합 다짐육. 곁들임 채소도 시카오이산'] },
  'country-papa--wafu-hamburg': { name: ['Japanese-style hamburg steak', '和風漢堡排', '和风汉堡排', '일본식 함박스테이크'], description: ['Soy-garlic sauce with grated daikon', '醬油蒜味和風醬汁，附白蘿蔔泥', '酱油蒜香和风酱汁，配白萝卜泥', '간장・마늘 일본식 소스, 무즙 곁들임'] },
  'country-papa--cheese-cutlet': { name: ['Cheese cutlet', '起司炸豬排', '芝士炸猪排', '치즈 커틀릿'], description: ['Shikaoi pork loin', '使用鹿追產豬里肌', '使用鹿追产猪里脊', '시카오이산 돼지 등심 사용'] },
  'country-papa--herb-chicken': { name: ['Herb-grilled chicken', '香草烤雞', '香草烤鸡', '허브 치킨구이'] },
  'country-papa--ebi-fry': { name: ['Fried prawns', '炸蝦', '炸虾', '새우튀김'], description: ['Three large prawns', '3尾大蝦', '3只大虾', '큰 새우 3마리'] },
  'country-papa--pork-steak': { name: ['Pork steak', '豬排（煎）', '猪排（煎）', '포크 스테이크'], description: ['Thick-cut Shikaoi pork loin', '厚切鹿追產豬里肌', '厚切鹿追产猪里脊', '두툼하게 썬 시카오이산 돼지 등심'] },

  'nizen--lunch': { name: ['Homemade lunch', '手作午餐', '手工午餐', '수제 런치'] },

  'yakiniku-maruyoshi--tan': { name: ['Beef tongue', '牛舌', '牛舌', '우설 (소 혀)'] },
  'yakiniku-maruyoshi--sagari': { name: ['Sagari (beef skirt)', '橫膈膜（Sagari）', '横膈膜（Sagari）', '사가리 (안창살)'] },
  'yakiniku-maruyoshi--kalbi': { name: ['Kalbi (short rib)', '牛五花（Kalbi）', '牛五花（Kalbi）', '갈비'] },
  'yakiniku-maruyoshi--mino': { name: ['Mino (beef tripe)', '牛肚（Mino）', '牛肚（Mino）', '미노 (양)'] },

  'izakaya-shinmachi--tamagoyaki': { name: ['Thick rolled omelette', '厚煎玉子燒', '厚煎玉子烧', '두툼한 달걀말이'] },
  'izakaya-shinmachi--okonomiyaki': { name: ['Okonomiyaki (savory pancake)', '大阪燒', '大阪烧', '오코노미야키'] },
  'izakaya-shinmachi--butakushi': { name: ['Pork skewers', '豬肉串', '猪肉串', '돼지고기 꼬치'] },
  'izakaya-shinmachi--gyoza': { name: ['Gyoza dumplings', '煎餃', '煎饺', '교자 (만두)'] },

  'soba-kato--botan-soba': { name: ['Botan buckwheat soba (handmade, “soto-nihachi”)', '牡丹蕎麥麵（外二八・手打）', '牡丹荞麦面（外二八・手打）', '보탄 소바 (소토니하치・수타)'] },

  'bouzuyama--butabara-ramen': { name: ['Pork belly ramen', '豬五花拉麵', '猪五花拉面', '삼겹살 라멘'] },
  'bouzuyama--butadon': { name: ['Butadon (Hokkaido pork on rice)', '豬肉丼（北海道產豬肉）', '猪肉盖饭（北海道产猪肉）', '부타동 (홋카이도산 돼지고기)'] },

  'hareruya--cheesecake': { name: ['Cheesecake', '起司蛋糕', '芝士蛋糕', '치즈케이크'] },
  'hareruya--pudding': { name: ['Pudding (eggs from a local poultry farm)', '布丁（在地養雞場雞蛋）', '布丁（本地养鸡场鸡蛋）', '푸딩 (지역 양계장 달걀)'] },
  'hareruya--bread': { name: ['Homemade bread', '手作麵包', '手工面包', '수제 빵'] },
  'hareruya--pizza': { name: ['Pizza', '披薩', '披萨', '피자'] },
  'hareruya--hotdog': { name: ['Hot dog', '熱狗', '热狗', '핫도그'] },

  'kuma-sakaba--karaage': { name: ['Fried chicken (karaage)', '日式炸雞', '日式炸鸡', '닭 가라아게'] },
  'kuma-sakaba--gyopao': { name: ['Gyopao (gyoza-style steamed bun)', '餃包（Gyopao）', '饺包（Gyopao）', '교파오 (교자 찐빵)'] },
};
