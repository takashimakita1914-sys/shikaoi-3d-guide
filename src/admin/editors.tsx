import { useMemo } from 'react';
import type { Place, HoursSpec, MenuItem, EventInfo, EventEdition, SignageItem, ReturnGift, Alert, RoadRestriction } from '../domain/types.ts';
import { DEFAULT_FOOD_CATEGORIES } from '../domain/search.ts';
import { evaluateHours, formatRanges, rangesForDate } from '../domain/hours.ts';
import { KIND_META, AREA_LABEL, ATTR_LABEL, TAG_LABEL } from '../ui/meta.ts';
import { Row, Text, Area, Num, Sel, Tri, Check, DateTime, DateIn, Days, Multi, Lines, Section, DAYS } from './fields.tsx';
import { MapPicker } from './MapPicker.tsx';
import { todayJst } from './api.ts';

type Set<T> = (fn: (d: T) => T) => void;
const FOOD_OPTS: [string, string][] = DEFAULT_FOOD_CATEGORIES.map((c) => [c.id, c.label]);
const KIND_OPTS = Object.entries(KIND_META).map(([k, v]) => [k, v.label]) as [string, string][];
const MEAL_OPTS: [string, string][] = [['breakfast', '朝'], ['lunch', '昼'], ['dinner', '夜'], ['cafe', 'カフェ']];

export const emptyHours = (): HoursSpec => ({ rules: [], closed: [], special: [], text: '' });

// ------------------------------------------------------------ 施設
export function PlaceEditor({ d, set, isNew }: { d: Place; set: Set<Place>; isNew: boolean }) {
  const up = <K extends keyof Place>(k: K) => (v: Place[K]) => set((x) => ({ ...x, [k]: v }));
  return (
    <>
      <Section title="基本情報">
        <div className="grid2">
          <Row label="ID（英数字・変更不可）" hint="例: country-home-fukei"><Text v={d.id} on={(v) => isNew && set((x) => ({ ...x, id: (v ?? '').toLowerCase() }))} req /></Row>
          <Row label="名称"><Text v={d.name} on={(v) => up('name')(v ?? '')} max={120} req /></Row>
          <Row label="よみがな"><Text v={d.kana} on={(v) => up('kana')(v ?? undefined)} /></Row>
          <Row label="英語名"><Text v={d.name_en} on={(v) => up('name_en')(v ?? undefined)} /></Row>
          <Row label="種別" wide><Multi v={d.kinds} on={(v) => up('kinds')(v as Place['kinds'])} opts={KIND_OPTS} /></Row>
          <Row label="エリア"><Sel v={d.area} on={(v) => up('area')(v ?? 'town')} opts={Object.entries(AREA_LABEL) as [Place['area'], string][]} /></Row>
          <Row label="電話"><Text v={d.phone} on={up('phone')} ph="0156-00-0000" /></Row>
          <Row label="住所" wide><Text v={d.address} on={up('address')} /></Row>
          <Row label="公式サイト" wide><Text v={d.url} on={up('url')} ph="https://" type="url" /></Row>
          <Row label="紹介文（日本語・150字程度）" wide hint={`${(d.summary ?? '').length}字`}><Area v={d.summary} on={up('summary')} max={1000} /></Row>
          <Row label="紹介文（英語）" wide><Area v={d.summary_en} on={(v) => up('summary_en')(v)} max={1000} /></Row>
          <Row label="重要なお知らせ（休館など）" wide hint="施設詳細の先頭に表示されます"><Area v={d.notice} on={(v) => up('notice')(v || null)} rows={2} /></Row>
        </div>
      </Section>

      <Section title="位置">
        <div className="grid2">
          <Row label="緯度"><Num v={d.lat} on={(v) => up('lat')(v ?? 0)} /></Row>
          <Row label="経度"><Num v={d.lng} on={(v) => up('lng')(v ?? 0)} /></Row>
          <Row label="位置の意味"><Sel v={d.location_role} on={(v) => up('location_role')(v ?? 'center')} opts={[['center', '施設の中心'], ['entrance', '入口'], ['parking', '駐車場']]} /></Row>
          <Row label="位置の確かさ" hint="現地で確認した場合のみ「現地確認済み」"><Sel v={d.location_accuracy} on={(v) => up('location_accuracy')(v ?? 'source_pin')} opts={[['source_pin', '出典の地図ピン'], ['field_verified', '現地確認済み'], ['estimated', '推定']]} /></Row>
        </div>
        <MapPicker mode="point" value={d.lng ? [[d.lng, d.lat]] : []} onChange={(v) => v[0] && set((x) => ({ ...x, lng: v[0][0], lat: v[0][1] }))} />
        <Check v={d.walk_only} on={up('walk_only')} label="車で行けない（徒歩のみ）— 道案内で注意を表示" />
      </Section>

      <Section title="営業時間" right={<HoursPreview h={d.hours} />}>
        <Check v={d.hours === null} on={(v) => up('hours')(v ? null : emptyHours())} label="営業時間の情報がない（「要確認」と表示）" />
        {d.hours && <HoursEditor h={d.hours} set={(fn) => set((x) => ({ ...x, hours: fn(x.hours ?? emptyHours()) }))} />}
      </Section>

      <Section title="料理・メニュー" right={<span className="muted">価格は税込・確認日を必ず入力。不明なら空欄（「価格未確認」と表示）</span>}>
        <Row label="料理カテゴリ（検索に使用）" wide><Multi v={d.food} on={up('food')} opts={FOOD_OPTS} /></Row>
        <MenuEditor id={d.id} menu={d.menu} set={(menu) => set((x) => ({ ...x, menu }))} />
      </Section>

      <Section title="設備・特徴" right={<span className="muted">確認できないものは「未確認」のまま（「なし」と区別されます）</span>}>
        <div className="attrs">
          {Object.entries(ATTR_LABEL).map(([k, [l]]) => (
            <Row key={k} label={l}><Tri v={d.attributes?.[k] ?? null} on={(v) => set((x) => { const a = { ...x.attributes }; if (v === null) delete a[k]; else a[k] = v; return { ...x, attributes: a }; })} /></Row>
          ))}
        </div>
        <Row label="タグ" wide><Multi v={d.tags} on={up('tags')} opts={Object.entries(TAG_LABEL)} /></Row>
        <Check v={d.furusato_listed} on={up('furusato_listed')} label="ふるさと納税の返礼品提供事業者" />
        <Row label="料金（1行に「名称=円」）" wide hint="例: 大人=500"><Lines v={(d.fees ?? []).map((f) => `${f.label}=${f.yen}`)} on={(v) => up('fees')(v.length ? v.map((s) => { const [label, yen] = s.split('='); return { label: (label ?? '').trim(), yen: Number(String(yen ?? '').replace(/[^\d]/g, '')) || 0 }; }) : null)} /></Row>
      </Section>

      <Section title="出典・確認">
        <div className="grid2">
          <Row label="出典URL" wide><Text v={d.source?.url} on={(v) => set((x) => ({ ...x, source: { ...(x.source ?? { id: '', publisher: '', retrieved_at: todayJst() }), url: v ?? '' } }))} req /></Row>
          <Row label="出典の発行者"><Text v={d.source?.publisher} on={(v) => set((x) => ({ ...x, source: { ...x.source, publisher: v ?? '' } }))} /></Row>
          <Row label="出典の取得日"><DateIn v={d.source?.retrieved_at} on={(v) => set((x) => ({ ...x, source: { ...x.source, retrieved_at: v ?? '' } }))} /></Row>
          <Row label="情報の確認日" hint="電話・公式サイト等で内容を確認した日"><DateIn v={d.verified_at} on={(v) => up('verified_at')(v ?? '')} /></Row>
          <Row label="現地確認日"><DateIn v={d.field_verified_at} on={up('field_verified_at')} /></Row>
        </div>
        <button type="button" className="btn-sub" onClick={() => up('verified_at')(todayJst())}>本日確認した（確認日を今日にする）</button>
      </Section>
    </>
  );
}

function HoursPreview({ h }: { h: HoursSpec | null }) {
  const txt = useMemo(() => {
    if (!h) return '営業時間：要確認';
    const now = new Date();
    try {
      const st = evaluateHours(h, now);
      const out: string[] = [];
      for (let i = 0; i < 7; i++) {
        const dt = new Date(now.getTime() + 9 * 3600e3 + i * 864e5);
        const r = rangesForDate(h, dt.toISOString().slice(0, 10));
        out.push(`${DAYS[dt.getUTCDay()]} ${r.ranges.length ? formatRanges(r.ranges) : r.closedAs === 'temporary_closed' ? '臨休' : r.closedAs === 'seasonal_closed' ? '季休' : '休'}`);
      }
      return `現在: ${st.label}${st.uncertain ? '（不定休あり）' : ''} ／ ${out.join('  ')}`;
    } catch { return '確認できません'; }
  }, [JSON.stringify(h)]);
  return <span className="muted preview-line" data-testid="hours-preview">{txt}</span>;
}

function HoursEditor({ h, set }: { h: HoursSpec; set: Set<HoursSpec> }) {
  const rules = h.rules ?? [];
  return (
    <div className="hours-ed">
      <Row label="出典の記載（原文・表示用）" wide><Area v={h.text} on={(v) => set((x) => ({ ...x, text: v }))} rows={2} /></Row>
      <h4>曜日ごとの営業時間</h4>
      <table className="tbl">
        <thead><tr><th>曜日</th><th>開店</th><th>閉店</th><th>LO</th><th>期間（MM-DD〜MM-DD・任意）</th><th>名称</th><th /></tr></thead>
        <tbody>
          {rules.map((r, i) => {
            const u = (patch: Partial<typeof r>) => set((x) => ({ ...x, rules: x.rules.map((y, j) => (j === i ? { ...y, ...patch } : y)) }));
            return (
              <tr key={i}>
                <td><Days v={r.days} on={(days) => u({ days })} /></td>
                <td><input type="time" value={r.open} onChange={(e) => u({ open: e.target.value })} /></td>
                <td><input type="time" value={r.close} onChange={(e) => u({ close: e.target.value })} /></td>
                <td><input type="time" value={r.lastOrder ?? ''} onChange={(e) => u({ lastOrder: e.target.value || undefined })} /></td>
                <td className="nowrap">
                  <input className="mmdd" placeholder="04-01" value={r.season?.from ?? ''} onChange={(e) => u({ season: e.target.value || r.season?.to ? { from: e.target.value, to: r.season?.to ?? '' } : undefined })} />〜
                  <input className="mmdd" placeholder="10-31" value={r.season?.to ?? ''} onChange={(e) => u({ season: { from: r.season?.from ?? '', to: e.target.value } })} />
                </td>
                <td><input value={r.label ?? ''} placeholder="ランチ" onChange={(e) => u({ label: e.target.value || undefined })} /></td>
                <td><button type="button" className="btn-del" onClick={() => set((x) => ({ ...x, rules: x.rules.filter((_, j) => j !== i) }))} aria-label="削除">✕</button></td>
              </tr>
            );
          })}
        </tbody>
      </table>
      <button type="button" className="btn-sub" onClick={() => set((x) => ({ ...x, rules: [...x.rules, { days: [0, 1, 2, 3, 4, 5, 6], open: '10:00', close: '17:00' }] }))}>＋ 営業時間を追加</button>

      <h4>定休日</h4>
      <div className="closed-list">
        {(h.closed ?? []).map((c, i) => (
          <div key={i} className="closed-item">
            <Sel v={String(c.weekday)} on={(v) => set((x) => ({ ...x, closed: x.closed.map((y, j) => (j === i ? { ...y, weekday: Number(v) } : y)) }))} opts={DAYS.map((d, k) => [String(k), d + '曜'])} />
            <span>第</span>
            <input className="nth" placeholder="毎週" value={(c.nth ?? []).join(',')} onChange={(e) => set((x) => ({ ...x, closed: x.closed.map((y, j) => (j === i ? { ...y, nth: e.target.value ? e.target.value.split(/[,、]/).map(Number).filter((n) => n >= 1 && n <= 5) : undefined } : y)) }))} />
            <span>週</span>
            <Check v={c.holidayShift === 'open_next_day_closed'} on={(v) => set((x) => ({ ...x, closed: x.closed.map((y, j) => (j === i ? { ...y, holidayShift: v ? 'open_next_day_closed' : undefined } : y)) }))} label="祝日なら営業・翌日休み" />
            <button type="button" className="btn-del" onClick={() => set((x) => ({ ...x, closed: x.closed.filter((_, j) => j !== i) }))} aria-label="削除">✕</button>
          </div>
        ))}
        <button type="button" className="btn-sub" onClick={() => set((x) => ({ ...x, closed: [...(x.closed ?? []), { weekday: 1 }] }))}>＋ 定休日を追加</button>
      </div>
      <div className="grid2">
        <Check v={h.irregular} on={(v) => set((x) => ({ ...x, irregular: v || undefined }))} label="不定休あり（「営業中」を断定しない）" />
        <Check v={h.holidaysClosed} on={(v) => set((x) => ({ ...x, holidaysClosed: v || undefined }))} label="祝日は休み" />
        <Row label="季節営業の期間（この期間外は季節休業）" hint="MM-DD">
          <span className="nowrap">
            <input className="mmdd" placeholder="04-29" value={h.seasonalOpen?.from ?? ''} onChange={(e) => set((x) => ({ ...x, seasonalOpen: e.target.value || x.seasonalOpen?.to ? { from: e.target.value, to: x.seasonalOpen?.to ?? '' } : undefined }))} />〜
            <input className="mmdd" placeholder="10-31" value={h.seasonalOpen?.to ?? ''} onChange={(e) => set((x) => ({ ...x, seasonalOpen: { from: x.seasonalOpen?.from ?? '', to: e.target.value } }))} />
          </span>
        </Row>
        <Row label="補足"><Text v={h.note} on={(v) => set((x) => ({ ...x, note: v ?? undefined }))} ph="例: 売り切れ次第終了" /></Row>
      </div>

      <h4>臨時休業・特別営業</h4>
      <table className="tbl">
        <thead><tr><th>開始日</th><th>終了日</th><th>休業</th><th>営業時間（休業でない場合）</th><th>理由</th><th /></tr></thead>
        <tbody>
          {(h.special ?? []).map((s, i) => {
            const u = (patch: Partial<typeof s>) => set((x) => ({ ...x, special: x.special.map((y, j) => (j === i ? { ...y, ...patch } : y)) }));
            return (
              <tr key={i}>
                <td><DateIn v={s.from} on={(v) => u({ from: v ?? '' })} /></td>
                <td><DateIn v={s.to} on={(v) => u({ to: v ?? '' })} /></td>
                <td><input type="checkbox" checked={!!s.closed} onChange={(e) => u({ closed: e.target.checked, ranges: e.target.checked ? undefined : s.ranges ?? [{ open: '10:00', close: '15:00' }] })} /></td>
                <td>{!s.closed && (s.ranges ?? []).map((r, k) => (
                  <span key={k} className="nowrap">
                    <input type="time" value={r.open} onChange={(e) => u({ ranges: (s.ranges ?? []).map((y, j) => (j === k ? { ...y, open: e.target.value } : y)) })} />〜
                    <input type="time" value={r.close} onChange={(e) => u({ ranges: (s.ranges ?? []).map((y, j) => (j === k ? { ...y, close: e.target.value } : y)) })} />
                  </span>
                ))}</td>
                <td><input value={s.reason} placeholder="例: 年末年始休業" onChange={(e) => u({ reason: e.target.value })} required /></td>
                <td><button type="button" className="btn-del" onClick={() => set((x) => ({ ...x, special: x.special.filter((_, j) => j !== i) }))} aria-label="削除">✕</button></td>
              </tr>
            );
          })}
        </tbody>
      </table>
      <button type="button" className="btn-sub" onClick={() => set((x) => ({ ...x, special: [...(x.special ?? []), { from: todayJst(), to: todayJst(), closed: true, reason: '臨時休業', kind: 'temporary' }] }))}>＋ 臨時休業・特別営業を追加</button>
    </div>
  );
}

function MenuEditor({ id, menu, set }: { id: string; menu: MenuItem[]; set(m: MenuItem[]): void }) {
  const u = (i: number, patch: Partial<MenuItem>) => set(menu.map((m, j) => (j === i ? { ...m, ...patch } : m)));
  return (
    <>
      <table className="tbl menu-tbl">
        <thead><tr><th>メニュー名</th><th>料理カテゴリ</th><th>時間帯</th><th>価格（円）</th><th>価格の確認日</th><th>補足</th><th /></tr></thead>
        <tbody>
          {menu.map((m, i) => (
            <tr key={m.id}>
              <td><input value={m.name} onChange={(e) => u(i, { name: e.target.value })} required /></td>
              <td><Multi v={m.food} on={(food) => u(i, { food })} opts={FOOD_OPTS.filter(([k]) => m.food.includes(k)).concat()} /><select value="" onChange={(e) => e.target.value && u(i, { food: [...m.food, e.target.value] })}><option value="">＋追加</option>{FOOD_OPTS.filter(([k]) => !m.food.includes(k)).map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select></td>
              <td><Multi v={m.meal ?? []} on={(meal) => u(i, { meal: meal.length ? (meal as MenuItem['meal']) : undefined })} opts={MEAL_OPTS} /></td>
              <td><input type="number" min={0} step={1} className="price" value={m.price_yen ?? ''} placeholder="未確認" onChange={(e) => u(i, { price_yen: e.target.value === '' ? null : Math.round(Number(e.target.value)), price_checked_at: e.target.value === '' ? null : m.price_checked_at ?? todayJst() })} /></td>
              <td><DateIn v={m.price_checked_at} on={(v) => u(i, { price_checked_at: v })} /></td>
              <td><input value={m.note ?? ''} onChange={(e) => u(i, { note: e.target.value || undefined })} /></td>
              <td><button type="button" className="btn-del" onClick={() => set(menu.filter((_, j) => j !== i))} aria-label="削除">✕</button></td>
            </tr>
          ))}
        </tbody>
      </table>
      <button type="button" className="btn-sub" onClick={() => set([...menu, { id: `${id}--m${Date.now().toString(36)}`, name: '', food: [], price_yen: null, price_checked_at: null }])}>＋ メニューを追加</button>
    </>
  );
}

// ------------------------------------------------------------ イベント
export function EventEditor({ d, set, isNew, places }: { d: EventInfo; set: Set<EventInfo>; isNew: boolean; places: [string, string][] }) {
  const up = <K extends keyof EventInfo>(k: K) => (v: EventInfo[K]) => set((x) => ({ ...x, [k]: v }));
  const ue = (i: number, patch: Partial<EventEdition>) => set((x) => ({ ...x, editions: x.editions.map((y, j) => (j === i ? { ...y, ...patch } : y)) }));
  return (
    <>
      <Section title="基本情報">
        <div className="grid2">
          <Row label="ID（英数字・変更不可）"><Text v={d.id} on={(v) => isNew && set((x) => ({ ...x, id: (v ?? '').toLowerCase() }))} req /></Row>
          <Row label="名称"><Text v={d.name} on={(v) => up('name')(v ?? '')} req /></Row>
          <Row label="英語名"><Text v={d.name_en} on={(v) => up('name_en')(v ?? undefined)} /></Row>
          <Row label="季節"><Sel v={d.season} on={(v) => up('season')(v ?? 'summer')} opts={[['spring', '春'], ['summer', '夏'], ['autumn', '秋'], ['winter', '冬']]} /></Row>
          <Row label="会場（施設）" hint="会場が確認できない場合は空欄（地図に表示しません）"><Sel v={d.place_id} on={up('place_id')} opts={places} allowNull="（未確認・指定なし）" /></Row>
          <Row label="特集表示"><Sel v={d.feature ?? null} on={(v) => up('feature')(v)} opts={[['kotan', 'しかりべつ湖コタン'], ['fukuhara', '福原山荘']]} allowNull="なし" /></Row>
          <Row label="公式URL" wide><Text v={d.official_url} on={(v) => up('official_url')(v)} type="url" /></Row>
          <Row label="問い合わせ先" wide><Text v={d.contact} on={(v) => up('contact')(v)} /></Row>
          <Row label="紹介文" wide><Area v={d.summary} on={up('summary')} /></Row>
        </div>
      </Section>
      <Section title="開催回（年ごと）" right={<span className="muted">日程が未発表なら日付を空欄に（「日程未定・例年の目安」と表示）。中止・延期は運営者発表に従い設定</span>}>
        {d.editions.map((x, i) => (
          <div key={x.id} className={'edition' + (x.status_override === 'cancelled' ? ' cancelled' : '')}>
            <div className="grid3">
              <Row label="開催年"><Num v={x.year} on={(v) => ue(i, { year: v ?? new Date().getFullYear() })} step={1} /></Row>
              <Row label="開始日"><DateIn v={x.start_date} on={(v) => ue(i, { start_date: v })} /></Row>
              <Row label="終了日"><DateIn v={x.end_date} on={(v) => ue(i, { end_date: v })} /></Row>
              <Row label="開始時刻"><input type="time" value={x.open_time ?? ''} onChange={(e) => ue(i, { open_time: e.target.value || null })} /></Row>
              <Row label="終了時刻"><input type="time" value={x.close_time ?? ''} onChange={(e) => ue(i, { close_time: e.target.value || null })} /></Row>
              <Row label="中止・延期・変更"><Sel v={x.status_override} on={(v) => ue(i, { status_override: v })} opts={[['cancelled', '中止'], ['postponed', '延期'], ['changed', '内容変更']]} allowNull="（通常）" /></Row>
              <Row label="例年の目安" wide><Text v={x.typical_period} on={(v) => ue(i, { typical_period: v ?? '' })} ph="例年1月下旬〜3月下旬" /></Row>
              <Row label="中止・変更の理由／補足" wide><Text v={x.status_note} on={(v) => ue(i, { status_note: v })} /></Row>
              <Row label="今回の実施内容（1行1項目・確認済みのみ）" wide><Lines v={x.details} on={(v) => ue(i, { details: v })} /></Row>
              <Row label="安全上の注意（1行1項目）" wide><Lines v={x.safety} on={(v) => ue(i, { safety: v })} /></Row>
              <Row label="出典URL" wide><Text v={x.source?.url} on={(v) => ue(i, { source: v ? { id: x.source?.id ?? '', publisher: x.source?.publisher ?? '', retrieved_at: x.source?.retrieved_at ?? todayJst(), url: v } : null })} /></Row>
              <Row label="確認日"><DateIn v={x.verified_at} on={(v) => ue(i, { verified_at: v })} /></Row>
              <Row label="この回の公開"><Sel v={x.publication_status} on={(v) => ue(i, { publication_status: v ?? 'draft' })} opts={[['draft', '下書き'], ['published', '公開'], ['archived', '非公開']]} /></Row>
            </div>
            <button type="button" className="btn-del" onClick={() => confirm('この開催回を削除しますか？') && set((y) => ({ ...y, editions: y.editions.filter((_, j) => j !== i) }))}>この回を削除</button>
          </div>
        ))}
        <button type="button" className="btn-sub" onClick={() => set((x) => {
          const last = x.editions[x.editions.length - 1];
          const year = (last?.year ?? new Date().getFullYear()) + 1;
          return { ...x, editions: [...x.editions, { id: `${x.id}-${year}`, event_id: x.id, year, start_date: null, end_date: null, status_override: null, typical_period: last?.typical_period ?? '', details: [], safety: last?.safety ?? [], source: null, verified_at: null, publication_status: 'draft' }] };
        })}>＋ 次の開催回を追加</button>
      </Section>
    </>
  );
}

// ------------------------------------------------------------ 待機画面
export function SignageEditor({ d, set, isNew }: { d: SignageItem; set: Set<SignageItem>; isNew: boolean }) {
  const up = <K extends keyof SignageItem>(k: K) => (v: SignageItem[K]) => set((x) => ({ ...x, [k]: v }));
  return (
    <Section title="待機画面のスライド">
      <div className="grid2">
        <Row label="ID"><Text v={d.id} on={(v) => isNew && up('id')((v ?? '').toLowerCase())} req /></Row>
        <Row label="種類"><Sel v={d.kind} on={(v) => up('kind')(v ?? 'tourism')} opts={[['furusato', 'ふるさと納税'], ['tourism', '観光'], ['gourmet', 'グルメ'], ['event', 'イベント'], ['alert', '重要なお知らせ']]} /></Row>
        <Row label="見出し（20字程度）" wide hint={`${d.title.length}/80字`}><Text v={d.title} on={(v) => up('title')(v ?? '')} max={80} req /></Row>
        <Row label="本文（60字程度）" wide hint={`${(d.body ?? '').length}/300字`}><Area v={d.body} on={up('body')} max={300} rows={2} /></Row>
        <Row label="タッチで開く画面" hint="例: #/place/country-home-fukei, #/furusato, #/event/kotan"><Text v={d.target} on={up('target')} /></Row>
        <Row label="QRコードのURL" hint="公式ページのみ。個人情報を含めない"><Text v={d.qr_url} on={up('qr_url')} type="url" /></Row>
        <Row label="表示秒数（5〜60）"><Num v={d.seconds} on={(v) => up('seconds')(v ?? 10)} min={5} max={60} step={1} /></Row>
        <Row label="重み（同じ種類内の比率）"><Num v={d.weight} on={(v) => up('weight')(v ?? 1)} min={0} max={100} step={1} /></Row>
        <Row label="優先度（大きいほど優先）"><Num v={d.priority} on={(v) => up('priority')(v ?? 0)} step={1} /></Row>
        <Row label="演出"><Sel v={d.visual} on={(v) => up('visual')(v ?? 'aerial')} opts={[['aerial', '3D空撮'], ['map', '地図'], ['image', '画像（許諾済みのみ）']]} /></Row>
        <Row label="表示開始"><DateTime v={d.start_at} on={up('start_at')} /></Row>
        <Row label="表示終了"><DateTime v={d.end_at} on={up('end_at')} /></Row>
        <Row label="曜日（空欄=毎日）" wide><Days v={d.weekdays} on={(v) => up('weekdays')(v.length ? v : null)} /></Row>
        <Check v={d.requires_fresh} on={up('requires_fresh')} label="通信できないとき（古い情報の可能性）は表示しない" />
      </div>
      <Row label="地図演出の中心（クリックで指定）" wide><MapPicker mode="point" value={d.focus ? [d.focus] : []} onChange={(v) => up('focus')(v[0] ?? null)} height={240} /></Row>
    </Section>
  );
}

// ------------------------------------------------------------ 返礼品
export function GiftEditor({ d, set, isNew, places }: { d: ReturnGift; set: Set<ReturnGift>; isNew: boolean; places: [string, string][] }) {
  const up = <K extends keyof ReturnGift>(k: K) => (v: ReturnGift[K]) => set((x) => ({ ...x, [k]: v }));
  return (
    <Section title="返礼品" right={<span className="muted">公開条件：公開中・受付中・監修済み（または不要）・解禁日時を過ぎている</span>}>
      <div className="grid2">
        <Row label="ID"><Text v={d.id} on={(v) => isNew && up('id')((v ?? '').toLowerCase())} req /></Row>
        <Row label="返礼品名"><Text v={d.name} on={(v) => up('name')(v ?? '')} req /></Row>
        <Row label="提供事業者（施設）"><Sel v={d.provider_place_id} on={up('provider_place_id')} opts={places} allowNull="（施設未登録）" /></Row>
        <Row label="提供事業者名"><Text v={d.provider_name} on={(v) => up('provider_name')(v ?? '')} /></Row>
        <Row label="寄附金額（円）"><Num v={d.amount_yen} on={(v) => up('amount_yen')(v == null ? null : Math.round(v))} min={1} step={1} /></Row>
        <Row label="内容量"><Text v={d.contents} on={up('contents')} /></Row>
        <Row label="説明" wide><Area v={d.description} on={up('description')} /></Row>
        <Row label="受付状況"><Tri v={d.accepting} on={up('accepting')} /></Row>
        <Row label="監修"><Sel v={d.supervision} on={(v) => up('supervision')(v ?? 'pending')} opts={[['pending', '監修待ち（公開不可）'], ['approved', '監修済み'], ['not_required', '監修不要']]} /></Row>
        <Row label="情報解禁日時"><DateTime v={d.release_at} on={up('release_at')} /></Row>
        <Row label="受付開始"><DateTime v={d.accept_from} on={up('accept_from')} /></Row>
        <Row label="受付終了"><DateTime v={d.accept_to} on={up('accept_to')} /></Row>
      </div>
      <h4>寄附サイトへのリンク（QRで表示。端末では寄附手続きをしない）</h4>
      {d.links.map((l, i) => (
        <div key={i} className="link-row">
          <Sel v={l.portal} on={(v) => up('links')(d.links.map((y, j) => (j === i ? { ...y, portal: v ?? 'town' } : y)))} opts={[['town', '鹿追町'], ['choice', 'ふるさとチョイス'], ['rakuten', '楽天'], ['satofull', 'さとふる'], ['furunavi', 'ふるなび']]} />
          <input type="url" value={l.url} placeholder="https://" onChange={(e) => up('links')(d.links.map((y, j) => (j === i ? { ...y, url: e.target.value } : y)))} />
          <button type="button" className="btn-del" onClick={() => up('links')(d.links.filter((_, j) => j !== i))}>✕</button>
        </div>
      ))}
      <button type="button" className="btn-sub" onClick={() => up('links')([...d.links, { portal: 'town', url: '' }])}>＋ リンクを追加</button>
    </Section>
  );
}

// ------------------------------------------------------------ お知らせ
export function AlertEditor({ d, set, isNew }: { d: Alert; set: Set<Alert>; isNew: boolean }) {
  const up = <K extends keyof Alert>(k: K) => (v: Alert[K]) => set((x) => ({ ...x, [k]: v }));
  return (
    <Section title="お知らせ（臨時休業・注意喚起など）">
      <div className="grid2">
        <Row label="ID"><Text v={d.id} on={(v) => isNew && up('id')((v ?? '').toLowerCase())} req /></Row>
        <Row label="重要度"><Sel v={d.level} on={(v) => up('level')(v ?? 'info')} opts={[['info', 'お知らせ'], ['warning', '注意（待機画面の先頭に表示）'], ['critical', '緊急']]} /></Row>
        <Row label="見出し" wide><Text v={d.title} on={(v) => up('title')(v ?? '')} req /></Row>
        <Row label="本文" wide><Area v={d.body} on={up('body')} /></Row>
        <Row label="出典URL" wide><Text v={d.source_url} on={up('source_url')} type="url" /></Row>
        <Row label="表示開始"><DateTime v={d.start_at} on={(v) => up('start_at')(v ?? '')} /></Row>
        <Row label="表示終了（空欄=手動で終了）"><DateTime v={d.end_at} on={up('end_at')} /></Row>
      </div>
    </Section>
  );
}

// ------------------------------------------------------------ 通行規制
export function RestrictionEditor({ d, set, isNew }: { d: RoadRestriction; set: Set<RoadRestriction>; isNew: boolean }) {
  const up = <K extends keyof RoadRestriction>(k: K) => (v: RoadRestriction[K]) => set((x) => ({ ...x, [k]: v }));
  return (
    <Section title="通行止め・規制区間" right={<span className="muted">「確認済み」の区間は経路から除外。未確認の区間を通る経路は案内を止めて確認を促します</span>}>
      <div className="grid2">
        <Row label="ID"><Text v={d.id} on={(v) => isNew && up('id')((v ?? '').toLowerCase())} req /></Row>
        <Row label="名称"><Text v={d.name} on={(v) => up('name')(v ?? '')} req ph="例: 道道85号 然別湖〜幌加 冬期通行止め" /></Row>
        <Row label="理由" wide><Text v={d.reason} on={(v) => up('reason')(v ?? '')} /></Row>
        <Row label="対象"><Multi v={d.modes} on={(v) => up('modes')(v as RoadRestriction['modes'])} opts={[['car', '車'], ['walk', '徒歩'], ['bike', '自転車']]} /></Row>
        <Row label="方向"><Sel v={d.direction} on={(v) => up('direction')(v ?? 'both')} opts={[['both', '両方向'], ['forward', '描いた向きのみ'], ['backward', '逆向きのみ']]} /></Row>
        <Row label="判定幅（m）"><Num v={d.buffer_m} on={(v) => up('buffer_m')(v ?? 30)} min={5} max={2000} step={5} /></Row>
        <Row label="出典URL"><Text v={d.source_url} on={up('source_url')} type="url" /></Row>
        <Row label="開始"><DateTime v={d.start_at} on={up('start_at')} /></Row>
        <Row label="終了"><DateTime v={d.end_at} on={up('end_at')} /></Row>
        <Row label="位置・期間を公式情報で確認した" wide><Check v={d.verified} on={up('verified')} label="確認済み" /></Row>
      </div>
      <MapPicker mode="line" value={d.geometry} onChange={(v) => up('geometry')(v)} height={360} />
    </Section>
  );
}

// ------------------------------------------------------------ 新規テンプレート
export function template(entity: string, id: string): Record<string, unknown> {
  const pub = { publication_status: 'draft' };
  switch (entity) {
    case 'places': return { id, name: '', kinds: ['eat'], area: 'town', lng: 142.9888, lat: 43.099, location_role: 'center', location_accuracy: 'estimated', address: null, phone: null, url: null, summary: '', food: [], menu: [], tags: [], hours: null, attributes: {}, furusato_listed: false, fees: null, walk_only: false, notice: null, media: [], source: { id: '', url: '', publisher: '', retrieved_at: todayJst() }, verified_at: todayJst(), field_verified_at: null, ...pub };
    case 'events': return { id, name: '', place_id: null, season: 'summer', summary: '', feature: null, official_url: null, contact: null, editions: [], ...pub };
    case 'signage': return { id, kind: 'tourism', title: '', body: '', target: null, qr_url: null, seconds: 10, weight: 1, priority: 0, visual: 'aerial', focus: null, ...pub };
    case 'gifts': return { id, name: '', provider_place_id: null, provider_name: '', description: '', amount_yen: null, contents: null, accepting: null, supervision: 'pending', links: [], media: [], source: null, ...pub };
    case 'alerts': return { id, level: 'info', title: '', body: '', source_url: null, start_at: new Date().toISOString(), end_at: null, ...pub };
    case 'restrictions': return { id, name: '', geometry: [], buffer_m: 30, modes: ['car'], direction: 'both', start_at: null, end_at: null, reason: '', source_url: null, verified: false, ...pub };
  }
  return { id, ...pub };
}
