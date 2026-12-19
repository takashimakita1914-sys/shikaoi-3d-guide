// 国土地理院 標高タイル（PNG）を MapLibre の terrarium 形式に変換するプロトコル。
// GSI dem_png: x = R*2^16 + G*2^8 + B。x < 2^23 → h = x*0.01m、x = 2^23 → 無効値、x > 2^23 → h = (x-2^24)*0.01m
// 出典: 国土地理院 標高タイル https://maps.gsi.go.jp/development/demtile.html
import maplibregl from 'maplibre-gl';

export const GSI_DEM_URL = 'https://cyberjapandata.gsi.go.jp/xyz/dem_png/{z}/{x}/{y}.png';

export function gsiToTerrarium(px: Uint8ClampedArray, exaggeration = 1): void {
  for (let i = 0; i < px.length; i += 4) {
    const x = px[i] * 65536 + px[i + 1] * 256 + px[i + 2];
    let h = x < 8388608 ? x * 0.01 : x === 8388608 ? 0 : (x - 16777216) * 0.01;
    h *= exaggeration;
    const v = h + 32768;
    px[i] = Math.floor(v / 256);
    px[i + 1] = Math.floor(v) % 256;
    px[i + 2] = Math.floor((v - Math.floor(v)) * 256);
    px[i + 3] = 255;
  }
}

let registered = false;
export function registerGsiDemProtocol(): void {
  if (registered) return;
  registered = true;
  maplibregl.addProtocol('gsidem', async (params, abort) => {
    const url = params.url.replace('gsidem://', 'https://');
    const res = await fetch(url, { signal: abort.signal });
    // 変換結果は PNG に再エンコードせず ImageBitmap で返す（タブレットでの負荷を下げる。MapLibre v5 対応）
    if (res.status === 404) {
      // 海域等でタイルなし → 標高0の空タイル
      const img = new ImageData(256, 256);
      for (let i = 0; i < img.data.length; i += 4) { img.data[i] = 128; img.data[i + 3] = 255; } // terrarium 標高0m
      return { data: await createImageBitmap(img) };
    }
    if (!res.ok) throw new Error(`DEM ${res.status}`);
    // 標高値は色の値そのものなので、色空間変換・乗算済みアルファを無効にして読む
    const bmp = await createImageBitmap(await res.blob(), { colorSpaceConversion: 'none', premultiplyAlpha: 'none' });
    const c = new OffscreenCanvas(bmp.width, bmp.height);
    const ctx = c.getContext('2d', { willReadFrequently: true })!;
    ctx.drawImage(bmp, 0, 0);
    bmp.close();
    const img = ctx.getImageData(0, 0, c.width, c.height);
    gsiToTerrarium(img.data);
    return { data: await createImageBitmap(img, { colorSpaceConversion: 'none', premultiplyAlpha: 'none' }) };
  });
}
