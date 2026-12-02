/**
 * 網頁 icon ← 後台 site_icons（user 2026-11-24：「開一個資料夾，存放網頁的 icon」；照 SCCD site-assets.js，只有 icon、沒有游標）。
 * 圖只從後台來、repo 不放本地的（user 2026-12-02：「icon的話，反正就是抓後臺的，不要有本地的icon」——原本本地 website-icons/ 先畫、後台到了才換，
 * 後台換過圖的那幾張每次進來都先閃一下舊的）：CSS 用到 icon 的地方寫 var(--i-<key>, var(--no-icon))（icon.css、chrome.css 的音量拉桿、page.css 的 chevron／share／doc／link），
 * 這裡把後台每一筆定成 :root 的 --i-<key>。還沒抓到、抓不到、後台沒有那個 key＝不出（--no-icon＝全透明的遮罩）。
 * 不存 localStorage：存了下次會先畫上次的＝後台換圖又先閃舊的。
 * ponytail: icon 抓到是直接出現、不淡——進場動畫演完之前內容、底列都藏著，後台通常在那之前就回來了；要淡再加
 */
import { CMS_API_BASE, assetUrl, fetchCmsJson } from '../../config/api.js';

export async function initSiteIcons() {
  let rows;
  try { rows = await fetchCmsJson(`${CMS_API_BASE}/site_icons?fields=key,file&limit=-1`); } catch { return; }
  // key 只收英數、-、_（要寫進 CSS 的變數名）
  const vars = (Array.isArray(rows) ? rows : []).filter(r => /^[\w-]+$/.test(r?.key || '') && r.file).map(r => `--i-${r.key}:url("${assetUrl(r.file)}")`);
  if (!vars.length) return;
  const style = document.createElement('style');
  style.id = 'site-icons';
  style.textContent = `:root{${vars.join(';')}}`;
  document.head.append(style);
}
