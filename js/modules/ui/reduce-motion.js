/**
 * Reduce Motion — 偵測使用者「減少動態效果」的系統偏好（WCAG 2.3.3 / 2.2.2）。
 * 由 OS 設定（Windows 視覺效果 / macOS·iOS 減少動態效果 / Android 移除動畫）控制；站內的開關是下面的 motionOff（只管會自己動的東西）。
 * 用法：在各動畫進入點 early-return 到終態／靜態。CSS 的過場由 typography.css 的 reduce blanket（duration→0.01ms）處理。
 * MediaQueryList 建一次重複讀（每幀叫的地方很多：object.js、slideshow.js、thumb-board.js）；.matches 會跟著系統設定即時變
 */
const mq = typeof matchMedia === 'function' ? matchMedia('(prefers-reduced-motion: reduce)') : null;
export const prefersReducedMotion = () => !!mq?.matches;

/**
 * 全站動畫的播放／暫停（user 2026-12-23；moda 無障礙人工檢測 2.2.2：會自己動的東西要有暫停鍵）＝header.html 的 .motion-btn（chrome.js 接點擊）。
 * 停的是「自己一直在動、自己會換」的東西：logo 來回、底列跑馬燈、骨牌鈕與佔位的直條、右圖 3D 自轉與換物件、背景筆刷、關於的輪播、作品自動換、縮圖的中空板。
 * 使用者自己觸發的過場（hover、換頁的淡入淡出、摺疊）照舊——那是 prefersReducedMotion() 管的，兩個分開。
 * 狀態掛 <html class="motion-off">（CSS 的跑馬燈看它）、記在 localStorage（換頁、重新整理、下次來都照舊）；沒按過＝跟系統的「減少動態」。
 * 變了發 document 的 scaid:motion，各模組自己聽。
 * ponytail: 背景在系統減少動態下整個沒載（main.js），那時按播放也不會有背景；要有＝按的時候再動態 import bg.js
 */
const KEY = 'scaid:motion';
/** @type {boolean | null} 按過的選擇；null＝沒按過＝跟系統（開著時系統改了也即時跟） */
let chosen = null;
try { const v = localStorage.getItem(KEY); if (v === 'off' || v === 'on') chosen = v === 'off'; } catch { /* 讀不到＝照系統 */ }
export const motionOff = () => chosen ?? prefersReducedMotion();
const apply = () => { document.documentElement.classList.toggle('motion-off', motionOff()); document.dispatchEvent(new Event('scaid:motion')); };
document.documentElement.classList.toggle('motion-off', motionOff());
mq?.addEventListener('change', () => { if (chosen === null) apply(); });
/** @param {boolean} v */
export function setMotionOff(v) {
  chosen = v;
  try { localStorage.setItem(KEY, v ? 'off' : 'on'); } catch { /* 存不了＝這次有效 */ }
  apply();
}
