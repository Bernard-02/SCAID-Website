// Directus REST base URL 的唯一注入點（沿用 SCCD 架構：前台只吃 JSON，渲染全在 SPA）。
// 後台網域 2026-11-18 定案；要換只改這裡。
// SCCD 經驗：用網域不用裸 IP（憑證綁網域）、走 https、後台要開 CORS。
export const CMS_API_BASE = 'https://scaidcms.usc.edu.tw/items';
export const CMS_ASSETS_BASE = 'https://scaidcms.usc.edu.tw/assets';

// Directus 檔案 → 顯示 URL。吃 file id 字串或深取的 { id }；已是完整 URL／站內路徑原樣回；空回 ''。
// SCCD 後期改走 CloudFront 直吃 S3（用 filename_disk 組 key）繞過弱機；有 CDN 時回來改這裡一處。
export function assetUrl(v) {
  const id = typeof v === 'string' ? v : v?.id;
  if (!id) return '';
  return /^(https?:)?\/\//.test(id) || id.startsWith('/') || id.startsWith('.') ? id : `${CMS_ASSETS_BASE}/${id}`;
}

/** 師資／合作企業的縮圖、老師的照片＝跟 Directus 要長邊 600 的版本（畫面上一兩百 px × 螢幕倍率；原圖長邊 2000）。
 *  thumb-board.js 的貼圖直接用同一個網址＝只下載、解碼一次（2026-12-05：捲動時卡在解碼原圖） @param {any} v */
export function thumbUrl(v) {
  const u = assetUrl(v);
  return u.startsWith(CMS_ASSETS_BASE + '/') ? `${u}?fit=inside&width=600&height=600&withoutEnlargement=true&quality=80` : u;
}

// 抓 Directus JSON 回 .data。弱機的故障模式是「hang 而非拒絕」→ 統一逾時 abort 讓呼叫端走失敗鏈。
// 逾時涵蓋到 body 讀完（headers 到了 body stream 照樣可能 hang）。
// cmsDown：後台連不上（憑證／DNS／拒連＝fetch 丟 TypeError；逾時與 HTTP 錯誤不算）。live binding＝importer 讀到最新值。
// 最近 DOWN_MS 內有一支抓到過＝後台是通的：同時在跑的好幾支裡剛好一支瞬斷、又是最後回來的，不算（不然已經畫好的頁整頁換成「即將推出」）
export let cmsDown = false;
let okAt = 0;
const DOWN_MS = 10000;
export async function fetchCmsJson(url, ms = 10000) {
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), ms);
  try {
    const res = await fetch(url, { signal: ctrl.signal });
    cmsDown = false; okAt = Date.now();
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return (await res.json()).data;
  } catch (e) {
    if (e instanceof TypeError && Date.now() - okAt > DOWN_MS) cmsDown = true;
    throw e;
  } finally { clearTimeout(t); }
}

// YouTube Data API v3（作品頁用 playlistItems.list 把後台貼的播放清單拆成一支一支影片）。
// 2026-11-29 先拿掉（user：專案暫時用不到；原本寫死 SCCD 那支 key、進了公開的 repo）：空的＝作品頁不抓播放清單、只出圖片欄位的圖。
// 要再接：不要把 key 寫回這裡，做法見 docs/ROADMAP.md「YouTube 播放清單」那條。
export const YT_API_KEY = '';

// sessionStorage last-known-good：上次成功的真資料，後台失敗時退這份（存不進去／壞快取都當沒有）
function saveLKG(key, data) { try { sessionStorage.setItem(`scaid:${key}`, JSON.stringify(data)); } catch {} }
function readLKG(key) { try { const s = sessionStorage.getItem(`scaid:${key}`); return s ? JSON.parse(s) : null; } catch { return null; } }

// 各頁內容一律走這支（照 SCCD，user 2026-11-26：「我們不需要假資料，收不到後臺也不需要render假的」）：
// 抓到＝存一份；抓不到（逾時、HTTP 錯、連不上）＝退這個分頁上次抓到的那份；連那份都沒有＝丟錯（呼叫端那一塊就不畫）。
// 整個連不上（cmsDown）時每頁只剩「即將推出」（main.js），這份只墊逾時、HTTP 錯那種偶發的。path＝/items/ 後面那段（含 query），也是 LKG 的 key
/** @param {string} path */
export async function cmsGet(path) {
  try { const d = await fetchCmsJson(`${CMS_API_BASE}/${path}`); saveLKG(path, d); return d; }
  catch (e) { const lkg = readLKG(path); if (lkg != null) return lkg; throw e; }
}
