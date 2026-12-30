/**
 * 全站殼行為（結構 pages/header.html，樣式 css/components/chrome.css）：
 * 選單開關、底列量測（兩側等寬）、首頁底列的動態（一則一則換）與原地展開、手機的右圖鈕、放大 dialog（圖片／影片＋自己的控制列；首頁的 intro 影片也開在這裡）。
 * 全部 document 委派＝片段注入前後都綁得到；狀態掛 <html> class（menu-open／news-open）
 */
import { DUR, fadeSwap } from './motion.js';
import { prefersReducedMotion, motionOff, setMotionOff } from './reduce-motion.js';
import { syncObject, openObject, closeObject } from './object.js';
import { logoToStroke, logoPage } from './logo.js';
import { flash, remeasure, fogged } from './item-marquee.js';
import { setLabel } from './lang.js';

const html = document.documentElement;
const phoneMenu = matchMedia('(max-width: 767px), (orientation: landscape) and (max-height: 500px) and (hover: none)');   // ＝tailwind.config.js screens.phone（直式＋橫向手機）＝chrome.css 手機全螢幕選單那段的斷點

function setExpanded(sel, open) {
  document.querySelectorAll(sel).forEach(b => b.setAttribute('aria-expanded', String(open)));
}
// 底列的骨牌鈕（menu、右下角右圖）：框裡跑著佔位那排直條（page.css .bar-rect::before）；hover／鍵盤聚焦／選單開著＝抓最靠近正中的那根、拉寬到整格，
// 離開＝縮回那根原本的位置、直條接著跑（user 2026-12-02：「hover它的時候，這個marquee會抓最靠近中間的那個stroke，並拉寬到box的寬度」）。
// 右下角右圖那顆：手機的右圖 dialog 開著也是抓著的、關＝縮回去，同 menu 鈕開著（user 2026-12-02：「ASCII在打開的時候，btn應該跟menu的做法一樣，反向動畫也是」）——
// dialog 開著看到的就是底列這顆（chrome.css .is-object 那幾條），dialog 裡那顆關閉鈕（.figure-obj-close）只接點擊、自己不畫
const PH = [0, 2.2, 3.8, 6.9, 8.5], PH_TILE = 11;   // ＝page.css .bar-rect::before 的 --ph-mask：每根直條的左緣、一段多長（單位＝一根直條寬）；改圖樣兩邊一起改
const objectOpen = () => !!document.querySelector('#figure-dialog.is-object[open]:not(.is-closing)');
/** @param {Element} btn */
const grabWanted = (btn) => (btn.classList.contains('menu-btn') && html.classList.contains('menu-open'))
  || (btn.classList.contains('figure-btn') && objectOpen())
  || (!html.classList.contains('input-touch') && (btn.matches(':focus-visible') || (matchMedia('(hover: hover)').matches && btn.matches(':hover'))));
/** @param {Element | null | undefined} btn */
function syncGrab(btn) {
  const rect = btn?.querySelector('.bar-rect');
  if (!btn || !(rect instanceof HTMLElement) || btn.matches('.figure-obj-close')) return;
  const want = grabWanted(btn), bar = /** @type {(HTMLElement & { anim?: Animation, grab?: boolean }) | null} */ (rect.querySelector('.bar-grab'));
  // 拉到一半、縮到一半＝掉頭。方向自己記（grab），不看 playbackRate：reverse() 之後到下一幀動畫才換向、這段時間 playbackRate 還是舊的，
  // 同一幀又叫一次（觸控點 menu 鈕收選單：click 的 setMenu＋pointerout 的下一幀）會被當成還沒掉頭、再 reverse 一次＝卡在拉寬、不跑馬燈
  if (bar?.anim) { if (want !== bar.grab) { bar.grab = want; bar.anim.reverse(); } return; }
  if (!want) return;
  rect.classList.add('is-grab');   // 直條先停住（page.css），照停住的位置找那根
  const box = rect.getBoundingClientRect(), B = box.width, w = B * 20 / 45, tile = PH_TILE * w;   // 直條寬＝logo 的直條 20、格寬＝骨牌 45（＝page.css .bar-rect::before 的 --ph-w）；不用 clientWidth：捨成整數 px、直條位置會偏
  const cs = getComputedStyle(rect, '::before'), m = new DOMMatrixReadOnly(cs.transform === 'none' ? undefined : cs.transform).m41;
  const x0 = parseFloat(cs.left) + m;   // 直條那層的左緣：一般＝框的左邊再往左一段圖樣寬（page.css inset）、menu 鈕再多一個畫面寬（chrome.css）
  // menu 鈕＝直條從畫面最左緣鋪到格子的右緣、抓著＝拉滿這整段（user 2026-12-12：「打開的時候會是從最左邊一整條黑色的，hover也是這個邏輯」
  // 「default的時候，menu的marquee也會跑到左邊」）；右下角右圖鈕＝鏡射：格子的左緣到畫面最右緣（同一天：「手機上的ASCII btn也改成跟左邊的menu btn一樣好了」）。
  // 抓的是這整段正中最近的那根。ponytail: 兩端是抓的當下量的 px，開著跨斷點改視窗寬（內距 16／20／60）會對不準，放開再抓就好
  const farL = btn.classList.contains('menu-btn') ? box.left : 0, farR = btn.classList.contains('figure-btn') ? html.clientWidth - box.right : 0;
  const mid = (B + farR - farL) / 2;
  let x = 0, d = Infinity;
  for (let at0 = x0; at0 < B + farR; at0 += tile) for (const p of PH) { const at = at0 + p * w, dd = Math.abs(at + w / 2 - mid); if (dd < d) { d = dd; x = at; } }
  const g = /** @type {HTMLElement & { anim?: Animation, grab?: boolean }} */ (document.createElement('i'));
  g.className = 'bar-grab'; g.grab = true;
  rect.append(g);
  const easing = getComputedStyle(html).getPropertyValue('--ease-wipe').trim() || 'ease';   // 同 hover 的帶（item-marquee.js）
  g.anim = g.animate([{ left: `${x}px`, width: `${w}px` }, { left: `${-farL}px`, width: `${B + farL + farR}px` }], { duration: prefersReducedMotion() ? 0 : DUR.fast * 1000, easing, fill: 'both' });
  g.anim.onfinish = () => { if (!g.grab) { g.remove(); rect.classList.remove('is-grab'); } };   // 縮回去了＝拿掉、直條接著跑
}
// 選單捲動框兩端的淡出＋糊（chrome.css .site-menu-nav）：CSS 用 scroll-driven；不支援的瀏覽器（iPadOS／iOS 26 以前的 Safari、Firefox）照同一套算式在這裡寫那四個數
// （user 2026-12-02：「menu的上下blur不見了，因爲ipad的高度比較小，所以這點還是需要拿回來」）：--st／--sb＝上／下捲過去的那段開了幾成、
// --et／--eb＝那一項走進上／下那段幾成（＝CSS 的 animation-range），都是距離 ÷ --f、夾在 0～1
const SCROLL_TL = CSS.supports('animation-timeline: view()');
function menuEdges() {
  const nav = document.querySelector('.site-menu-nav');
  if (SCROLL_TL || !(nav instanceof HTMLElement)) return;
  const v = getComputedStyle(nav).getPropertyValue('--f').trim(), f = parseFloat(v) * (v.endsWith('rem') ? parseFloat(getComputedStyle(html).fontSize) : 1);   // --f＝--spacing-lg（rem）
  const k = (/** @type {number} */ x) => String(Math.min(1, Math.max(0, x / f)));
  nav.style.setProperty('--st', k(nav.scrollTop));
  nav.style.setProperty('--sb', k(nav.scrollHeight - nav.clientHeight - nav.scrollTop));
  const r = nav.getBoundingClientRect();
  nav.querySelectorAll('li').forEach(li => { const b = li.getBoundingClientRect();
    /** @type {HTMLElement} */ (li).style.setProperty('--et', k(r.top + f - b.top));
    /** @type {HTMLElement} */ (li).style.setProperty('--eb', k(b.bottom - (r.bottom - f))); });
}
// 選單開關：menu 鈕撐成選單欄那格／縮回來 → 重量底列
// 收選單後內容先鎖住不捲（html.menu-closing，chrome.css）：第一下滾輪／觸控只負責關選單、內容不動（user 2026-11-18）。
// 鎖至少撐到選單滑完（--dur-medium）；同一個手勢後面還在送事件（觸控板慣性可拖到 1 秒）就一直往後推，停了 LOCK_TAIL 才解
const LOCK_TAIL = 250;
let menuClosingTimer = 0, menuUnlockAt = 0;
function lockScroll(ms) {
  menuUnlockAt = Math.max(menuUnlockAt, performance.now() + ms);   // 只往後推、不提早
  clearTimeout(menuClosingTimer);
  html.classList.add('menu-closing');
  menuClosingTimer = setTimeout(() => html.classList.remove('menu-closing'), menuUnlockAt - performance.now());
}
/** @param {boolean} open @param {boolean} [keyboard] 用鍵盤打開的＝焦點移進選單 */
function setMenu(open, keyboard = false) {
  const was = html.classList.contains('menu-open'), menu = document.querySelector('.site-menu');
  html.classList.toggle('menu-open', open);
  setExpanded('.menu-btn', open);
  syncGrab(document.querySelector('.site-bar .menu-btn'));   // 開著＝那根拉寬的常駐（同原本開著圓孔常駐）
  if (was && !open) {
    menuUnlockAt = 0; lockScroll(prefersReducedMotion() ? 0 : DUR.medium * 1000);
    // 焦點在選單裡就收（Esc）＝還給 menu 鈕：選單收著是 visibility hidden，焦點留在裡面會掉到 body（WCAG 2.4.3）
    if (menu?.contains(document.activeElement)) /** @type {HTMLElement | null} */ (document.querySelector('.site-bar .menu-btn'))?.focus({ preventScroll: true });
  } else if (open) {
    clearTimeout(menuClosingTimer); html.classList.remove('menu-closing'); menuUnlockAt = 0;
    // 當前頁的選項捲到捲動框的正中（user 2026-11-25：「當前頁的選項應該要 center 這個 box」；捲不到那麼多＝捲到頭為止，固定的常見問題那組不在框裡）
    const box = document.querySelector('.site-menu-nav'), a = box?.querySelector('.nav-link.active');
    if (box && a) { const r = a.getBoundingClientRect(), b = box.getBoundingClientRect(); box.scrollTop += r.top + r.height / 2 - (b.top + b.height / 2); }
    menuEdges();
    // 鍵盤打開＝焦點移到當前頁那一項（沒有＝第一項）：選單在 menu 鈕前面，不移的話下一個 Tab 走進內容、選單又收掉（WCAG 2.4.3）
    if (keyboard) /** @type {HTMLElement | null} */ (a || menu?.querySelector('.nav-link'))?.focus({ preventScroll: true });
  }
  fitBar();
}
// 首頁動態展開（點底列的動態，下面 openNewsAt）：底列的動態先淡出，logo 上移、清單從畫面底下升上來（晚 --news-wait 才動，home.css）。
// 收合（底列正中那顆 .news-btn；2026-12-02 起只有它）＝反向（user 2026-11-19）：news-open 先拿掉（logo 回中間），清單掛著 html.news-closing 往下滑出畫面，
// 滑完才真的藏起來、捲回頂。捲到一半收的話，畫面上緣以上的部分先切掉（--news-cut），不然往下滑時會從上面跑出來
let newsClosingTimer = 0;
function endNewsClosing() {
  clearTimeout(newsClosingTimer);
  if (!html.classList.contains('news-closing')) return;
  html.classList.remove('news-closing');
  foldNews();
  window.scrollTo({ top: 0, behavior: 'instant' });
}
// 收起來＝下次打開回到預設（user 2026-11-27：「如果我打開accordion再收起news的話，再次打開news應該是保持預設狀態，不是還是打開的」）：
// 清單藏起來的那一刻把打開的那則收掉（看不到了＝直接關、不補間）
function foldNews() {
  document.querySelectorAll('#page-content .home-news-list details[open]').forEach(d => { /** @type {HTMLDetailsElement} */ (d).open = false; d.classList.remove('is-closing'); });
}
let risingTimer = 0, handTimer = 0;
function setNews(open) {
  const was = html.classList.contains('news-open');
  const list = /** @type {HTMLElement | null} */ (document.querySelector('#page-content .home-news-list'));
  const bar = /** @type {HTMLElement | null} */ (document.querySelector('.site-bar .bar-news'));
  clearTimeout(risingTimer); clearTimeout(handTimer);
  bar?.setAttribute('aria-expanded', String(open));   // 底列的動態＝展開清單的鈕：報讀要知道它展開了沒（WCAG 4.1.2）
  // logo 的報讀名稱：展開著點它＝收回首頁（click 委派）→ 用它自己的「回首頁」；收著＝去關於（router.js updateNavActive）
  const logo = document.querySelector('#site-header .site-logo');
  if (open) logo?.removeAttribute('aria-labelledby');
  else if (document.body.dataset.page === 'index') logo?.setAttribute('aria-labelledby', 'nav-about');
  if (bar && !open) bar.inert = false;
  if (open) {   // 收到一半又開＝先收完再照常升上來
    endNewsClosing(); html.classList.add('news-open', 'news-rising'); awayNews();
    // 升上來的途中不能 hover（item-marquee.js rising；user 2026-11-24），升完（＝home.css --news-wait＋news-rise，同 openNewsAt 那一閃）才可以。
    // 游標停著的那則不補做（user 2026-11-26：「news打開的時候要擋住hover…下面的news會被hover一遍」；11-24 起原本補做）＝要游標再進出一則才有
    risingTimer = window.setTimeout(() => html.classList.remove('news-rising'), prefersReducedMotion() ? 0 : (DUR.fade + DUR.slow) * 1000);
    // 展開著底列這顆的字淡掉了＝看不見、卻還 Tab 得到（2026-12-03 鍵盤實測）→ 淡完就不給停（inert），焦點在它上面＝交給同一個位置浮出來的 .news-btn
    // （它晚 --news-wait 才看得到，早了聚焦不到）；收回去（上面）＝放開，.news-btn 的 click 再把焦點還給它
    handTimer = window.setTimeout(() => {
      if (!bar || !html.classList.contains('news-open')) return;
      if (document.activeElement === bar) /** @type {HTMLElement | null} */ (document.querySelector('.news-btn'))?.focus({ preventScroll: true });
      bar.inert = true;
    }, (prefersReducedMotion() ? 0 : DUR.fade * 1000) + 60);
    return;
  }
  html.classList.remove('news-rising');
  if (!was) { if (!list) endNewsClosing(); return; }   // 本來沒開著就沒事（closeOverlays 每次 Esc／換頁都會進來）；收到一半換頁了＝直接收尾
  clearTimeout(flashTimer);   // 定位後那一閃還沒開始就收＝不閃了（openNewsAt；閃到一半的跟著清單滑走）
  const slide = !!list && !prefersReducedMotion();     // 換頁帶走了清單／減少動態：照舊直接收、捲回頂
  if (list && slide) {
    // 先量、先掛 news-closing，才拿掉 news-open：中間只要有一刻兩個 class 都不在，清單就是 display none——
    // 這時候量位置會量到 0，而且版面一重算頁面就被捲回頂（Chrome）
    const top = list.getBoundingClientRect().top;
    list.style.setProperty('--news-cut', `${Math.max(0, -top)}px`);                          // 清單在畫面上緣以上的那一截
    list.style.setProperty('--news-drop', `${window.innerHeight - Math.max(0, top)}px`);     // 看得到的頂端到畫面底緣的距離＝要滑多遠
    html.classList.add('news-closing');
  }
  html.classList.remove('news-open');
  if (slide) newsClosingTimer = setTimeout(endNewsClosing, DUR.slow * 1000);
  else { foldNews(); window.scrollTo(0, 0); }
}

// 深色模式（user 2026-11-21；variables.css :root[data-theme="dark"]）：選單 EN 上面那顆切。
// 跟著瀏覽器（系統）的深淺色（user 2026-12-12：「我想要網站的mode是跟隨browser的mode，不根據實際的白天或黑夜」；11-27～12-12 是照當地時間 6:00／18:00）：
// 自己按過切換鈕＝記 sessionStorage（這次瀏覽：換頁、重新整理照舊，關掉分頁下次再跟瀏覽器）、之後不再跟；沒按過＝一直跟，開著時瀏覽器換了也淡過去（initChrome 聽 DARK_MQ）。
// 一進頁的套用在各頁 <head> 的 inline script（CSS 之前，免得閃白；同一套判斷）；這裡管切換、鈕的 aria-pressed（header 注入後 main.js 也呼叫一次）
const THEME_KEY = 'scaid:theme', DARK_MQ = matchMedia('(prefers-color-scheme: dark)');
/** @param {string} k */
const sessionGet = (k) => { try { return sessionStorage.getItem(k) || ''; } catch { return ''; } };
const wantTheme = () => sessionGet(THEME_KEY) || (DARK_MQ.matches ? 'dark' : 'light');
export function syncTheme() {
  document.querySelectorAll('.theme-btn').forEach(b => {
    b.setAttribute('aria-pressed', String(html.dataset.theme === 'dark'));
    /** @type {HTMLButtonElement} */ (b).disabled = document.body.dataset.page === 'works';   // 作品頁一律深色（下面 syncPageTheme）
  });
}
// 作品頁（user 2026-11-23）：不管存的是哪種都暗；離開＝回到存的那種（不寫進 localStorage）。換頁時 main.js initPageModules 叫，
// 過場同切換（整個畫面 fade）；直接開 works.html＝<head> 的 inline script 就先暗了。放大 dialog 在放影片＝也暗（關燈，下面 lights） @param {string} page
let lightsOff = false;
/** @param {string} page @param {boolean} [fade] false＝不整張交叉淡化（關燈：背景、logo 的顏色自己過場，見 lights） */
export function syncPageTheme(page, fade = true) {
  const dark = lightsOff || page === 'works' || wantTheme() === 'dark';
  // 作品頁＝黑底白字、不是夜晚的藍底（user 2026-12-04：「作品頁面改成黑底，白字，brush是原始的光」；12-02 主色改藍之後它跟著夜晚變成藍底）：
  // 夜晚那組再多掛 data-black（variables.css 把底換成黑、bg.js 把光換成原來的光）。別頁放影片的關燈照舊是夜晚的藍
  const black = page === 'works';
  if (dark === (html.dataset.theme === 'dark') && black === html.hasAttribute('data-black')) { syncTheme(); return; }
  const apply = () => {
    if (dark) html.dataset.theme = 'dark'; else delete html.dataset.theme;
    html.toggleAttribute('data-black', black);
    syncTheme();
  };
  // 首頁 → 作品頁：logo 正在上移（router 掛 logo-moving），整張交叉淡化＝舊截圖的黑 logo 定在正中淡掉、白的在移＝卡、疊兩個（user 2026-11-24）→ 同關燈
  // 手機進作品頁也是：手機只有總覽（works.js，user 2026-12-02），總覽在 View Transition 裡排版、圖載入改框大小＝Windows 的 WebKit 整頁當掉
  // （煙霧測試照選單逛到作品頁穩定重現；不強制總覽、或不走 View Transition 都不當——同 works.js 換排法不走 fadeSwap 的那個）
  if (!fade) apply(); else if (html.classList.contains('logo-moving') || (page === 'works' && phoneMenu.matches)) glide(apply); else fadeSwap(apply);
}
function toggleTheme() {
  const dark = html.dataset.theme !== 'dark';
  try { sessionStorage.setItem(THEME_KEY, dark ? 'dark' : 'light'); } catch {}   // 自己切過＝不再跟瀏覽器
  // 切換＝整個畫面 fade 過去（user 2026-11-21；motion.js fadeSwap）
  fadeSwap(() => {
    if (dark) html.dataset.theme = 'dark'; else delete html.dataset.theme;
    syncTheme();
  });
}

// 換頁／Esc：選單、首頁展開全收（main.js initPageModules 每次換頁呼叫）。news＝false：只收選單、首頁展開先留著（router.js 換頁前用）
export function closeOverlays(news = true) { setMenu(false); if (news) setNews(false); awayNews(); }   // awayNews：換頁離開首頁（router 先換 data-page 才叫這裡）

// intro（首頁底列的 ▶）：data-video 有網址才開。一支影片開在放大 dialog（user 2026-11-23；原本自己一個滿版黑底的 dialog、用 YouTube 自己的控制列）：
// YouTube 連結＝iframe（youtube-nocookie：規章頁寫了不蒐集個人資料；autoplay＝點了就播、playsinline＝iPhone 不自己跳全螢幕）；
// 其他＝直連的影片檔（.mp4、.m3u8）＝原生 <video>。控制列、關燈、關掉整個拿掉＝放大 dialog 那套（renderFigure）
/** YouTube 的影片 id（youtu.be/…、watch?v=…、/embed/、/shorts/、/live/）；不是 YouTube 的網域＝undefined——不先看網域的話，
 *  …/live/graduation-2026.mp4、?v=快取參數 這種直連的檔會被認成 YouTube @param {string} url */
export const youtubeId = (url) => {
  let u;
  try { u = new URL(url, location.href); } catch { return undefined; }
  if (!/(^|\.)(youtube(-nocookie)?\.com|youtu\.be)$/.test(u.hostname)) return undefined;
  const id = u.hostname.endsWith('youtu.be') ? u.pathname.slice(1) : u.searchParams.get('v') || u.pathname.split('/')[2];
  return id && /^[\w-]{11}$/.test(id) && id !== 'videoseries' ? id : undefined;   // videoseries＝播放清單，不是一支
};
/** YouTube 播放器（intro、作品頁共用）：youtube-nocookie、autoplay＝點了就播、playsinline＝iPhone 不自己跳全螢幕、可以全螢幕 @param {string} id @param {string} title */
export const youtubeFrame = (id, title) => Object.assign(document.createElement('iframe'), {
  src: `https://www.youtube-nocookie.com/embed/${encodeURIComponent(id)}?autoplay=1&playsinline=1&rel=0`,
  allow: 'autoplay; encrypted-media; picture-in-picture; fullscreen', allowFullscreen: true, title,
});
/** 一支影片的播放器（intro、動態相簿裡的影片）：YouTube 連結＝iframe，其他＝直連的影片檔＝原生 <video>。
 *  這裡回的是樣板、不進頁面（renderFigure 放的是它的複本）＝preload none：沒掛進頁面的 <video> 照樣會抓——動態那一則有幾支影片，
 *  點開哪一張都全部開始下載（2026-12-03 重現）。放進 dialog 的複本才 auto（renderFigure） @param {string} url @param {string} title */
const player = (url, title) => {
  const id = youtubeId(url);
  return id ? youtubeFrame(id, title) : Object.assign(document.createElement('video'), { src: url, playsInline: true, preload: 'none' });
};
/** @param {HTMLElement} btn @param {MouseEvent} e */
function openIntro(btn, e) {
  const url = btn.dataset.video;
  if (!url) return;   // 後台「首頁影片」沒填、header.html 的備援也空著
  openFigure(player(url, btn.textContent?.trim() || 'intro'), e);
}

// 內頁的右圖＝殼上的 object 畫布（user 2026-11-22；object.js）。PC：疊在當頁右圖那一格（page.css .page-figure）上；
// PC 以外（手機、iPad，user 2026-11-23；user 2026-11-13 的縮圖鈕，2026-11-22 改成 object 可以打開、關閉）：底列右下角的鈕（長得跟 menu 鈕一樣，user 2026-11-23；原本在畫面右緣中線上），點了開 dialog、把畫布搬進去，關掉搬回來。
// 換頁（main.js initPageModules）、header 片段注入後都要 sync：畫布重找這一頁的那一格；該頁沒有右圖（首頁）＝鈕不現身
const figureDialog = () => /** @type {HTMLDialogElement | null} */ (document.getElementById('figure-dialog'));
export function syncFigure() {
  const btn = document.querySelector('.figure-btn'), dialog = figureDialog();
  if (!btn || !dialog) return;   // header 片段還沒注入
  if (dialog.open) dialog.close();   // 開著時換頁（上一頁／下一頁）
  const has = !!document.querySelector('#page-content .page-figure');
  btn.classList.toggle('has-figure', has);
  placeMotionBtn(!has);
  dialog.classList.remove('has-nav');
  syncObject();
}
// 手機：沒有右下角右圖鈕的頁（首頁、作品、404），全站的動畫鈕往下補它的位置（user 2026-12-23：「如果沒有右下角的btn的話，就把無障礙的btn往下對齊」；
// chrome.css .motion-btn.is-low，只有手機那條 media 吃）。換位置＝整顆滑過去（CSS 的 bottom transition；user 同一天：「是用位移的方式調整位置，不是fade」）
// 第一次（header 剛注入）直接到位、不滑：鈕已經畫在沒 .is-low 的位置，直接開首頁會從上面滑下來一次
let motionPlaced = false;
/** @param {boolean} low */
function placeMotionBtn(low) {
  const b = /** @type {HTMLElement | null} */ (document.querySelector('.motion-btn'));
  if (!b) return;
  if (!motionPlaced) b.style.transition = 'none';
  b.classList.toggle('is-low', low);
  if (!motionPlaced) { b.offsetHeight; b.style.transition = ''; motionPlaced = true; }
}
/** PC 以外那顆鈕：開 dialog 看 object @param {MouseEvent} e */
function openObjectDialog(e) {
  const dialog = figureDialog(), box = dialog?.querySelector('.figure-dialog-body');
  if (!dialog || !box) return;
  figureItems = []; dialog.classList.remove('has-nav', 'has-video'); box.classList.remove('is-tall'); setLabel(dialog, '圖片', 'Image');
  dialog.classList.add('is-object');   // 沒有 ‹ X ›、關閉＝右下角那顆骨牌（chrome.css .figure-obj-close；user 2026-11-24）
  openObject(box);
  dialog.showModal();
  syncGrab(document.querySelector('.site-bar .figure-btn'));   // 開著＝底列那顆抓直條拉寬到整格（上面 grabWanted）
  if (e.detail && document.activeElement instanceof HTMLElement) document.activeElement.blur();   // 同 openFigure：滑鼠／觸控點開的不亮焦點框
}
// 開放大 dialog：內容開的時候才放（那個節點的複本）——動態那則（打開的）點封面縮圖或相簿哪張＝
// 同一組「封面（第一張）＋相簿」可左右切（user 2026-11-19；原本點封面只有那一張）。多於一張才出 ‹ ›（.has-nav）；到頭的那邊 disabled
// 影片（作品頁總覽的 YouTube、首頁的 intro）用自己的控制列（user 2026-11-23：播放／暫停、音量、全螢幕；關閉＝‹ X › 正中那顆）、開著＝關燈
let figureItems = /** @type {Element[]} */ ([]), figureIndex = 0;
let figureStep = /** @type {((i: number) => void) | null} */ (null);   // 切到第幾個時叫（openFigure 給；作品總覽：記住看到哪一個）
// 多細長的圖才撐寬往下捲：高 ≥ 寬 × TALL（user 2026-11-25：「要決定一個適合的長寬比，才需要觸發scroll的行爲」→ 2＝比 1:2 還細長）。
// 一般直式照片（4:5、3:4、2:3）整張塞進框；手機截圖（約 1:2.2）、動態裡報導的長截圖撐寬。原本只要是直式就撐寬＝桌面上直式照片也要捲
const TALL = 2;
function renderFigure() {
  const dialog = figureDialog();
  if (!dialog || !figureItems[figureIndex]) return;
  dialog.classList.remove('is-object');   // 手機的右圖 object 那種（openObjectDialog）以外＝照常有控制列
  const node = /** @type {Element} */ (figureItems[figureIndex].cloneNode(true)), video = node instanceof HTMLVideoElement, yt = node instanceof HTMLIFrameElement;
  if (yt) node.src += '&controls=0&enablejsapi=1';   // YouTube 收掉它自己的控制列、開 postMessage（下面 mediaAct）
  if (video) { node.controls = false; node.preload = 'auto'; }   // auto：logo 還在動、影片先藏著不播（openFigure）的時候就開始緩衝，淡出來時接得上
  const body = /** @type {HTMLElement} */ (dialog.querySelector('.figure-dialog-body'));
  body.replaceChildren(node);
  // 細長的圖（高 ≥ 寬 × TALL）＝撐滿內文寬（--body-w）、從頂開始、比框高就往下捲著讀（page.css .is-tall；user 2026-11-25：報導的長截圖「一開始會fit width，
  // 然後往下scroll可以滾動閲讀」）。寬高照圖本身；還沒載到＝照 width／height 屬性（後台給的），載到再對一次；都不知道＝先當一般的圖
  const tall = () => {
    const img = node instanceof HTMLImageElement ? node : null;
    const w = img ? img.naturalWidth || +(img.getAttribute('width') || 0) : 0, h = img ? img.naturalHeight || +(img.getAttribute('height') || 0) : 0;
    body.classList.toggle('is-tall', w > 0 && h >= TALL * w);
  };
  tall(); node.addEventListener('load', tall, { once: true });
  body.scrollTop = 0;
  dialog.classList.toggle('has-video', video || yt);
  dialog.classList.toggle('no-fs', !document.fullscreenEnabled && !video);   // iPhone：只有 <video> 能全螢幕（webkitEnterFullscreen）
  dialog.classList.toggle('no-vol', !canVolume);
  if (video || yt) setLabel(dialog, '影片', 'Video'); else setLabel(dialog, '圖片', 'Image');
  if (video) { mediaState(true, node.muted, node.volume); if (!dialog.classList.contains('is-waiting')) node.play().catch(() => {}); }   // 播了（play 事件）圖示才換；等 logo 的時候先不播（openFigure）
  if (yt) { mediaState(false, false, 1); listen(node); }                                    // autoplay=1：先當作在播、全音量，播放器回報了再照它
  lights(video || yt);
  dialog.classList.toggle('has-nav', figureItems.length > 1);
  const prev = dialog.querySelector('.figure-prev'), next = dialog.querySelector('.figure-next');
  if (prev instanceof HTMLButtonElement) prev.disabled = figureIndex <= 0;
  if (next instanceof HTMLButtonElement) next.disabled = figureIndex >= figureItems.length - 1;
  // 聚焦著的那顆剛好被停用（鍵盤按「下一張」按到最後一張）＝焦點會掉到 body → 交給正中的關閉鈕（WCAG 2.4.3）
  const at = document.activeElement;
  if (at instanceof HTMLButtonElement && at.disabled && dialog.contains(at)) /** @type {HTMLElement | null} */ (dialog.querySelector('.figure-close'))?.focus();
}
/** 動態那則的一組：影片 → 封面縮圖 → 相簿的照片（不在摺疊裡的相簿＝只有那本）。相簿裡的影片（button[data-video]；動態，user 2026-11-24，
 *  cms-pages.js videoShot）＝放大 dialog 裡放播放器、切到才載（同作品頁的總覽），其他＝那張圖
 *  @param {Element} el 點的那一格（相簿的 button）或封面的 img @param {MouseEvent} e */
function openGallery(el, e) {
  const box = el.closest('details') ?? el.closest('.album');
  const src = [...box?.querySelectorAll(':scope > summary .item-thumb img, .album button') ?? []]
    // 影片排最前面（user 2026-11-25：「動態的slideshow，我想要讓video放在第一個，排序上」；原本封面第一張、影片接在後面）。sort 是穩定的＝其他照原本的順序
    .sort((a, b) => Number(b instanceof HTMLElement && !!b.dataset.video) - Number(a instanceof HTMLElement && !!a.dataset.video));
  const items = src.map(s => !(s instanceof HTMLButtonElement) ? s : s.dataset.video ? player(s.dataset.video, s.textContent?.trim() || '影片') : s.querySelector('img'));
  const node = items[src.indexOf(el)];
  if (node) openFigure(node, e, /** @type {Element[]} */ (items.filter(Boolean)));
}
// 控制列的 icon（CSS mask 的圖）還在抓＝先藏著、抓到才淡出來（user 2026-11-25：「如果icon在loading的話，出現也要是fade的」；chrome.css .is-icons-loading）：
// dialog 沒開＝display none，瀏覽器不抓裡面的圖 → 第一次開才抓（網頁 icon 換成後台那張更慢），不等的話 dialog 淡完 icon 才突然冒出來。
// 抓過的記著（之後開不用等）；抓不到也放行，最多等 ICON_WAIT。crossOrigin＝跟 mask 一樣用 CORS 抓＝同一份快取
const iconsLoaded = new Set(), ICON_WAIT = 3000;
/** @param {HTMLElement} d */
function fadeInIcons(d) {
  const urls = [...new Set([...d.querySelectorAll('.figure-ctrl .icon, .media-play .icon')].map(i => {
    const s = getComputedStyle(i);
    return /url\(["']?([^"')]+)/.exec(s.getPropertyValue('mask-image') || s.getPropertyValue('-webkit-mask-image'))?.[1] || '';
  }))].filter(u => u && !iconsLoaded.has(u));
  if (!urls.length) return;
  d.classList.add('is-icons-loading');
  const load = (/** @type {string} */ u) => new Promise(r => { const img = new Image(); img.crossOrigin = 'anonymous'; img.onload = img.onerror = () => { iconsLoaded.add(u); r(0); }; img.src = u; });
  Promise.race([Promise.all(urls.map(load)), new Promise(r => setTimeout(r, ICON_WAIT))]).then(() => d.classList.remove('is-icons-loading'));
}
/** 作品頁的總覽也用它（user 2026-11-23：點了就地開 lightbox，一組＝總覽全部；影片的節點＝youtubeFrame，切到才載、切走就停）
 *  @param {Element | null} node @param {MouseEvent} e @param {Element[]} [items] 這一組（不給＝只有這一張）
 *  @param {(i: number) => void} [onStep] 上一個／下一個切到第 i 個時叫（作品總覽：記住看到哪一個＝切回放映從它開始） */
export function openFigure(node, e, items, onStep) {
  const dialog = figureDialog();
  if (!dialog || !node) return;
  figureItems = items?.length ? items : [node];
  figureIndex = Math.max(0, figureItems.indexOf(node));
  figureStep = onStep || null;
  clearTimeout(swapTimer); dialog.classList.remove('is-swapping');   // 上次切到一半就關了
  // 先讓背景跟 logo 動（user 2026-11-23：「背景跟 logo 同時開始動畫，logo 淡成白色；logo 動畫好了之後，影片跟 ui 才開始 fade 出來」）：
  // 首頁（intro）logo 從正中移到頂（home.css）、停在 stroke；影片＝關燈（lights，顏色過場同 logo 上移的時長）。這段內容藏著（.is-waiting）、影片先不播，動完才淡出來、開始播
  const home = document.body.dataset.page === 'index', item = figureItems[figureIndex];
  const wait = !prefersReducedMotion() && ((home && !html.classList.contains('news-open'))
    || ((item instanceof HTMLVideoElement || item instanceof HTMLIFrameElement) && html.dataset.theme !== 'dark'));
  dialog.classList.toggle('is-waiting', wait);
  renderFigure();
  fadeInIcons(dialog);   // 開之前就藏好（開了才藏＝鈕從看得到淡到藏著的那段會閃一下）
  dialog.showModal();
  const logo = home ? logoToStroke(true) : null;   // 首頁：停在 stroke 同內頁（正在變的那段直接切過去），關了再接著來回
  if (wait) Promise.all([logo, new Promise(r => setTimeout(r, DUR.slow * 1000))]).then(() => {
    if (!dialog.open || dialog.classList.contains('is-closing')) return;
    dialog.classList.remove('is-waiting');
    const m = shownMedia();
    if (m instanceof HTMLVideoElement) m.play().catch(() => {});
  });
  // showModal 會自動聚焦第一個鈕 → 滑鼠／觸控點開的不要一開就亮焦點框（鍵盤 Enter 的 detail 是 0，照常聚焦）
  if (e.detail && document.activeElement instanceof HTMLElement) document.activeElement.blur();
}
/** 放大 dialog 裡現在那支影片（沒有＝null） */
const shownMedia = () => /** @type {HTMLVideoElement | HTMLIFrameElement | null} */ (figureDialog()?.querySelector('.figure-dialog-body > :is(video, iframe)') ?? null);
/** 現在全螢幕的是不是放大 dialog 那一塊（內容＋控制列） */
const fsStage = () => { const f = document.fullscreenElement; return f instanceof HTMLElement && f.matches('.figure-stage') ? f : null; };
// 全螢幕時控制列平常藏著、游標也藏（chrome.css .is-idle）：游標動了／按了鍵才淡出來，停 IDLE（游標不在控制列上）又藏
// （user 2026-11-23：「游標有動那些 ui 才在全螢幕狀態下 fade 出來」；3 秒同 SCCD 播放器沒動自動收）
const IDLE = 3000;
let idleTimer = 0;
/** @param {Event} e */
function wakeControls(e) {
  const st = fsStage();
  if (!st) return;
  st.classList.remove('is-idle');
  clearTimeout(idleTimer);
  if (e.target instanceof Element && e.target.closest('.figure-ctrl, .media-play')) return;   // 游標在控制列（含影片正中的播放鈕）上＝先不藏
  idleTimer = window.setTimeout(() => st.classList.add('is-idle'), IDLE);
}
// 這台能不能用網頁調音量（iPhone 不行：volume 設了還是 1，只能用手機的音量鍵）→ 不行就只留靜音（chrome.css .no-vol）
const canVolume = (() => { const v = document.createElement('video'); v.volume = 0.5; return v.volume === 0.5; })();
let volume = 1;   // 現在的音量（0～1；靜音另外記）
const BARS = 20;   // 音量拉桿的直條數＝一根 5%（樣子照 ai 的 volume、長度照一般播放器；header.html 那個 range 的 max、chrome.css --bars）
/** 播著沒、靜音沒、音量 → dialog 的 class（控制列的圖示照它換，chrome.css：靜音 silence、一半以下 half、其他 loud）、鈕的 aria-pressed、
 *  拉桿亮幾根（靜音＝0 根） @param {boolean} paused @param {boolean} muted @param {number} [v] */
function mediaState(paused, muted, v = volume) {
  const d = figureDialog();
  if (!d) return;
  volume = v;
  const level = muted ? 0 : Math.round(v * BARS);
  d.classList.toggle('is-paused', paused);
  d.classList.toggle('is-muted', muted);
  d.classList.toggle('is-half', level > 0 && level <= BARS / 2);
  d.querySelector('.media-play')?.setAttribute('aria-pressed', String(!paused));
  d.querySelector('.media-mute')?.setAttribute('aria-pressed', String(muted));
  const range = d.querySelector('.media-vol');
  if (range instanceof HTMLInputElement) { range.value = String(level); range.parentElement?.style.setProperty('--level', String(level)); }
}
/** YouTube 的播放器（enablejsapi）：叫它做事 @param {HTMLIFrameElement} f @param {string} func @param {unknown[]} [args] */
const ytSend = (f, func, args = []) => f.contentWindow?.postMessage(JSON.stringify({ event: 'command', func, args }), '*');
/** 控制列的鈕：<video> 直接叫（圖示等 play／pause／volumechange 事件換）；YouTube＝postMessage 給它的播放器（同 SCCD pause-offscreen-video.js），
 *  它不會馬上回報 → 先照按的改圖示。全螢幕＝.figure-stage（內容＋控制列）；iPhone 只能讓 <video> 自己全螢幕 @param {'play' | 'mute' | 'fs'} act */
function mediaAct(act) {
  const m = shownMedia(), d = figureDialog();
  if (!m || !d) return;
  const paused = d.classList.contains('is-paused'), muted = d.classList.contains('is-muted');
  if (act === 'mute' && muted && !volume) { mediaVolume(1); return; }   // 拉到 0 之後按取消靜音：回到全音量（不然按了還是沒聲音）
  if (act === 'fs') {
    if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
    else if (document.fullscreenEnabled) d.querySelector('.figure-stage')?.requestFullscreen().catch(() => {});
    else /** @type {any} */ (m).webkitEnterFullscreen?.();
  } else if (m instanceof HTMLVideoElement) {
    if (act === 'mute') m.muted = !muted; else if (paused) m.play().catch(() => {}); else m.pause();
  } else {
    ytSend(m, act === 'mute' ? (muted ? 'unMute' : 'mute') : (paused ? 'playVideo' : 'pauseVideo'));
    mediaState(act === 'play' ? !paused : paused, act === 'mute' ? !muted : muted);
  }
}
/** 音量拉桿：拉到 0＝靜音、拉起來＝取消靜音 @param {number} v 0～1 */
function mediaVolume(v) {
  const m = shownMedia(), d = figureDialog();
  if (!m || !d) return;
  if (m instanceof HTMLVideoElement) { m.volume = v; m.muted = !v; return; }   // volumechange → mediaState
  ytSend(m, 'setVolume', [Math.round(v * 100)]);
  ytSend(m, v ? 'unMute' : 'mute');
  mediaState(d.classList.contains('is-paused'), !v, v);
}
// YouTube 的播放器（enablejsapi）要先跟它說「在聽」，它才回報狀態；沒回就每 0.25 秒再說一次（官方 iframe_api 也這樣），最多 10 秒
const heard = new WeakSet();
/** @param {HTMLIFrameElement} f */
function listen(f) {
  let n = 0;
  const t = setInterval(() => {
    if (heard.has(f) || !f.isConnected || ++n > 40) clearInterval(t);
    else f.contentWindow?.postMessage(JSON.stringify({ event: 'listening', id: 1, channel: 'widget' }), '*');
  }, 250);
}
// 關燈（user 2026-11-23：開影片＝像作品頁那樣整頁變暗）：放大 dialog 在放影片＝深色，關掉／換到圖片＝回到這頁該有的那種（syncPageTheme）。
// 不走 fadeSwap 的整張交叉淡化（logo 同時在上移，會疊出兩個）：掛 html.is-lights 這段＝背景、logo 的顏色自己過場（chrome.css）
let lightsTimer = 0;
/** 換深淺、顏色自己過場（--dur-slow，同 logo 上移） @param {() => void} apply */
function glide(apply) {
  html.classList.add('is-lights');
  clearTimeout(lightsTimer);
  lightsTimer = window.setTimeout(() => html.classList.remove('is-lights'), DUR.slow * 1000 + 100);
  apply();
}
/** @param {boolean} off */
function lights(off) {
  if (off === lightsOff) return;
  lightsOff = off;
  glide(() => syncPageTheme(document.body.dataset.page || '', false));
}
/** 上一張／下一張（到頭不動）＝淡出 → 換 → 淡入（網站 fade，chrome.css .is-swapping）；連按＝只換到最後那一個。
 *  每一頁的 lightbox 都是（user 2026-11-25：「lightbox 換圖的轉場用 fade 的吧」；11-24 只有作品頁：「作品頁面中的影片跟圖片切換，要用 fade in out」，
 *  動態的相簿那時直接換） @param {number} dir */
let swapTimer = 0;
function stepFigure(dir) {
  const i = figureIndex + dir, d = figureDialog();
  if (!d?.open || i < 0 || i >= figureItems.length) return;
  figureIndex = i;
  figureStep?.(i);
  if (prefersReducedMotion()) { renderFigure(); return; }
  d.classList.add('is-swapping');
  clearTimeout(swapTimer);
  swapTimer = window.setTimeout(() => {
    if (d.open && !d.classList.contains('is-closing')) renderFigure();
    d.classList.remove('is-swapping');
  }, DUR.fade * 1000);
}
/** 放大 dialog 裡撐寬、捲得動的長圖（.is-tall，renderFigure）：滾輪、觸控、上下鍵是捲它。換圖只用 ‹ ›（和左右鍵）：滾輪不換圖（user 2026-11-25：「lightbox我想去掉scroll切換圖片的功能，只能用chevron切換圖片」；同一天稍早滾輪＝換圖、長圖捲得動時才是捲） */
const longFigure = () => { const b = figureDialog()?.open ? figureDialog()?.querySelector('.figure-dialog-body.is-tall') : null; return b && b.scrollHeight > b.clientHeight ? b : null; };
// 關＝先淡出（.is-closing）、淡完才真的 close()；全螢幕先退、開燈跟著淡出一起
function closeFigure() {
  const dialog = figureDialog();
  if (!dialog?.open || dialog.classList.contains('is-closing')) return;
  if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
  lights(false);
  dialog.classList.add('is-closing');
  syncGrab(document.querySelector('.site-bar .figure-btn'));   // 手機的右圖 object：底列那顆倒著縮回直條、接著跑
  setTimeout(() => { dialog.classList.remove('is-closing'); dialog.close(); }, prefersReducedMotion() ? 0 : DUR.fade * 1000);
}

// 底列量測（chrome.css .site-bar）：兩側欄最小寬＝左欄內容寬（--side-min；右欄只有右圖的鈕、比左欄窄，user 2026-11-23）→ 兩側等寬＝動態永遠畫面正中。
// 順便：動態的標題整個換掉了（後台晚到：cms-pages.js loadBarNews 換完叫這裡）＝從第一則重來
export function fitBar() {
  const bar = /** @type {HTMLElement | null} */ (document.querySelector('.site-bar'));
  if (!bar) return;
  if (!newsCur?.isConnected) startNews();
  const left = /** @type {HTMLElement} */ (bar.querySelector('.bar-left'));
  bar.style.setProperty('--side-min', left.offsetWidth + 'px');
}
/** 元素上的 CSS 動畫（跑馬燈那種 keyframes、WAAPI）回到起點；過場（CSSTransition）照走 @param {Element | null | undefined} el */
const stopRuns = (el) => el?.getAnimations().forEach(a => { if (!(a instanceof CSSTransition)) a.cancel(); });

// 首頁底列的動態（user 2026-11-23：拿掉＋、一次只顯示一則；原本好幾則排成一排一直跑、兩份接力）：
// 放得下＝停 NEWS_HOLD；放不下＝淡入完就從頭捲到尾、捲到尾停一下（跟開頭淡入一樣長）再換（user 2026-11-25；11-23 是前後都不停、再之前前後各停 1 秒）；
// 換＝網站 fade，先淡出、淡完才淡入下一則（不交疊＝不會兩則疊在一起）。
// 滑鼠在上面／鍵盤聚焦＝先不換（WCAG 2.2.2；點下去展開的就是看到的這則）；看不到的時候（不在首頁、首頁展開著）＝在底下換好下一則、停著，
// 回來才開始計時（awayNews）。減少動態＝不捲、直接換
const MARQUEE_SPEED = 2.5;                  // 跑馬燈每秒走幾個 em（清單列的跑馬燈 2026-11-23 起照 SCCD 每秒 80px，不跟這個，item-marquee.js）
const NEWS_HOLD = 3000;                     // 放得下停多久（ms）
let newsAt = 0, newsGen = 0, newsSeen = false;   // newsSeen：現在這則被看到過了（awayNews 才換）
/** 現在顯示的那則（被換掉＝不在頁面上了＝fitBar 從頭重來） @type {HTMLElement | null} */ let newsCur = null;
const newsItems = () => /** @type {HTMLElement[]} */ ([...document.querySelectorAll('.site-bar .bar-news-copy > span')]);
const newsSleep = (/** @type {number} */ ms) => new Promise(r => setTimeout(r, ms));
/** 看不到動態：不在首頁、首頁展開著（底列的動態淡掉了） */
const newsAway = () => document.body.dataset.page !== 'index' || html.classList.contains('news-open') || html.classList.contains('news-closing');
// 全站動畫的暫停鈕停著（motionOff，reduce-motion.js；user 2026-12-23）＝也不換：停在現在這則，在捲的那則停在當下（下面 newsRun）
/** 正在捲的那一則的跑馬燈 @type {Animation | null} */ let newsRun = null;
document.addEventListener('scaid:motion', () => { if (motionOff()) newsRun?.pause(); else newsRun?.play(); });
const newsHeld = () => newsAway() || motionOff()
  || !!document.querySelector(window.SCAIDHelpers?.canHover() ? '.bar-news:is(:hover, :focus-visible)' : '.bar-news:focus-visible');   // 觸控：點完 :hover 會黏著
function startNews() { newsAt = 0; runNews(++newsGen); }
/** 換語言（lang.js 發 scaid:lang）：同一則換成新的字、從頭跑（user 2026-11-25：「切換語言的時候，首頁marquee的切換應該是加上fade，且從頭開始run動畫」）；
 * 淡＝這次跟著整個畫面交叉淡化（chrome.css html.lang-swap） */
function restartNews() {
  stopRuns(newsCur);
  runNews(++newsGen);
}
/** 動態看不到了（展開清單、離開首頁；setNews／closeOverlays 叫）：看到過的那則等淡完就換到下一則、停在那裡——
 * 回來淡出現的就是下一則、從那時才開始計時（user 2026-11-23：「回到外面時是直接下一個 news，它不需要回來又 fade 成下一個」） */
function awayNews() {
  if (!newsSeen || !newsAway()) return;
  newsSeen = false;
  const gen = ++newsGen, prev = newsCur;
  newsSleep(prefersReducedMotion() ? 0 : DUR.fade * 1000).then(() => {
    if (gen !== newsGen) return;
    stopRuns(prev);   // 跑到一半的跑馬燈回到起點（看不到了）
    newsAt++;
    runNews(gen);
  });
}
/** @param {number} gen 重來一次就換一個號碼，舊的那圈看到號碼不對就停 */
async function runNews(gen) {
  const still = prefersReducedMotion(), fade = still ? 0 : DUR.fade * 1000, alive = () => gen === newsGen;
  for (;;) {
    const items = newsItems();
    if (!items.length) { newsCur = null; return; }
    newsAt %= items.length;
    const cur = newsCur = items[newsAt], track = cur.closest('.bar-news-track');
    const over = cur.getBoundingClientRect().width - (track?.clientWidth ?? Infinity);
    cur.classList.toggle('is-long', over > 0.5);   // 放不下＝從欄的左緣起；放得下＝置中（chrome.css）
    items.forEach(s => s.classList.toggle('is-current', s === cur));   // 淡入（看不到的時候＝在底下換好）
    remeasure();   // hover 著的圓點搬到這則的字尾（展開時在底下換的，收回來游標還在上面）
    await newsSleep(fade);
    while (alive() && newsAway()) await newsSleep(300);   // 看不到：停在這則，回來才開始算
    if (!alive()) return;
    newsSeen = true;
    if (over > 0.5 && !still) {
      const run = cur.animate([{ transform: 'none' }, { transform: `translateX(${-over}px)` }],
        { duration: over / (MARQUEE_SPEED * parseFloat(getComputedStyle(cur).fontSize)) * 1000, easing: 'linear', fill: 'forwards' });
      newsRun = run;
      if (motionOff()) run.pause();   // 停著輪到的：先不捲，再播才開始（finished 等到那時）
      await run.finished.catch(() => {});
      if (newsRun === run) newsRun = null;
      // 捲到尾停一下再換（user 2026-11-25：「marquee結束的時候應該跟開頭一樣會稍微停頓一下」）：停的長度＝開頭淡入那段（字還沒動的時間）
      if (alive()) await newsSleep(fade);
    } else await newsSleep(NEWS_HOLD);
    while (alive() && newsHeld()) await newsSleep(300);
    if (!alive()) return;
    cur.classList.remove('is-current');   // 淡出，淡完才換下一則
    await newsSleep(fade);
    stopRuns(cur);   // 捲過去的那則回到起點（已經淡掉、看不到了）
    if (!alive()) return;
    newsAt++;
  }
}
// 首頁：點底列的動態＝原地展開清單，定位到點下去時顯示的那一則、閃一下（user 2026-11-23）
let flashTimer = 0;
/** @param {number} i */
function openNewsAt(i) {
  setNews(true);
  const li = /** @type {HTMLElement | undefined} */ (document.querySelectorAll('#page-content .home-news-list .item-list > li')[i]);
  const list = /** @type {HTMLElement | null | undefined} */ (li?.closest('.home-news-list'));
  if (!li || !list) return;
  // 那則的中線對到畫面正中；捲不到（太上面、只有一則）＝捲到能捲的地方為止、不硬置中。清單這時還在畫面底下等著升上來
  // （home.css news-rise，有位移）→ 量的時候先拿掉動畫（還沒開始跑；拿掉再放回＝照常從頭跑）；先捲好，升上來就是定位好的樣子
  list.style.animation = 'none';
  const r = li.getBoundingClientRect(), y = r.top + scrollY + r.height / 2 - innerHeight / 2, max = document.documentElement.scrollHeight - innerHeight;
  // 捲好之後清單看得到的頂在畫面的哪裡（量 ul：清單比畫面矮＝上下置中、上面空一段，home.css）
  const top = Math.max(0, Math.min(max, y)), listTop = (list.querySelector('ul') || list).getBoundingClientRect().top + scrollY - top;
  list.style.animation = '';
  // 升上來的起點＝看得到的最上面那一點在畫面底緣（同收合的 --news-drop）：沒捲＝原本的 100svh − top-h，捲了就照捲完的位置算
  list.style.setProperty('--news-rise', `${innerHeight - Math.max(0, listTop)}px`);
  window.scrollTo({ top, behavior: 'instant' });
  // 升好了閃一下（同 SCCD 的 deep link）＝hover 的蓋黑收圓點、圓點停一下就切掉（item-marquee.js flash；user 2026-11-23：「highlight 是指我 hover 的效果」；2026-11-25 直條換成圓點）
  clearTimeout(flashTimer);
  // 閃的是那一列（摺疊的 summary／不能點的 div；2026-11-27 起一則一個摺疊，原本整則是一個連結＝閃 li）
  const row = /** @type {HTMLElement} */ (li.querySelector('.item-row') || li);
  // 閃的時候摺疊的空心圈一起填滿（＝hover 的樣子，page.css summary.is-lit）、帶收完打開那一則（accordion.js 接手：一次只開一個、捲到正中）
  // （user 2026-11-27：「news在點擊之後，highlight應該也要包含圓圈的fill，然後也幫我打開這個accordion」；同原本入學頁的 deep link：先做完 hover 才打開）。
  // 沒東西展開的那一列（div）只閃；收回去了＝不開
  flashTimer = window.setTimeout(async () => {
    row.classList.add('is-lit');
    await flash(row);
    if (row.matches('summary') && html.classList.contains('news-open') && !row.parentElement?.hasAttribute('open')) row.click();
    row.classList.remove('is-lit');   // 開了之後＝打開的實心（click 當下就標 open），不閃
  }, prefersReducedMotion() ? 0 : (DUR.fade + DUR.slow) * 1000);   // ＝home.css --news-wait（底列的動態淡出）＋清單升上來
}

export function initChrome() {
  // 瀏覽器換深淺色＝跟著淡過去（沒自己切過才跟；作品頁、放影片照舊暗＝syncPageTheme 自己判斷）
  DARK_MQ.addEventListener('change', () => { if (!sessionGet(THEME_KEY)) syncPageTheme(document.body.dataset.page || ''); });
  // 圖片不能右鍵、不能拖出去存（user 2026-11-25：「要禁止右鍵存取圖片的功能，一律沒辦法右鍵對圖片進行操作。logo跟ASCII圖片也是」）：
  // 圖（含 lightbox、縮圖）、影片、右圖 object 的畫布、logo（CSS mask 畫的、整個是連結）按右鍵＝沒有選單；拖到桌面＝存檔，也擋（Firefox 不認 CSS 的 user-drag）。
  // 手機長按＝chrome.css -webkit-touch-callout。YouTube 的 iframe 是別人的頁、管不到
  const PROTECT = 'img, canvas, video, .site-logo';
  for (const type of ['contextmenu', 'dragstart']) document.addEventListener(type, (e) => { if (e.target instanceof Element && e.target.closest(PROTECT)) e.preventDefault(); });
  // 選單兩端的淡出＋糊（上面 menuEdges，不支援 scroll-driven 的瀏覽器）：捲、視窗變大小、換語言（選項的高變了）都重算
  if (!SCROLL_TL) {
    document.addEventListener('scroll', (e) => { if (e.target instanceof Element && e.target.matches('.site-menu-nav')) menuEdges(); }, { capture: true, passive: true });
    window.addEventListener('resize', menuEdges);
    document.addEventListener('scaid:lang', () => requestAnimationFrame(menuEdges));
  }
  // 底列骨牌鈕的抓／放（上面 syncGrab）：下一幀才看 :hover、:focus-visible——事件當下還沒換好
  for (const type of ['pointerover', 'pointerout', 'focusin', 'focusout']) document.addEventListener(type, (e) => {
    const b = e.target instanceof Element ? e.target.closest('.bar-btn') : null;
    if (b) requestAnimationFrame(() => syncGrab(b));
  });
  /** @type {WeakMap<Element, number>} */ const swaps = new WeakMap();
  let flashT = 0;
  document.addEventListener('click', (e) => {
    const t = e.target instanceof Element ? e.target : null;
    if (!t) return;
    // 定位點（:::）與「跳到主要內容」（header.html；moda 2.4.5／2.4.7）：焦點移到 href 指的那個定位點＝它出現在畫面上（typography.css .region-mark:focus）。
    // 自己接＝每個瀏覽器都一定聚焦得到、網址不多一段 #（快速鍵 Alt+U／C／Z 觸發的也是這個 click）
    const mark = t.closest('.skip-link, .region-mark');
    if (mark) { const to = document.getElementById((mark.getAttribute('href') || '').slice(1)); if (to) { e.preventDefault(); to.focus(); } return; }
    if (t.closest('.menu-btn')) { setMenu(!html.classList.contains('menu-open'), !e.detail); return; }   // detail 0＝鍵盤（Enter／空白鍵）
    if (t.closest('.theme-btn')) { toggleTheme(); return; }
    // 全站動畫的播放／暫停（user 2026-12-23；reduce-motion.js）：圖示、名字跟著 html.motion-off 換（chrome.css），各模組聽 scaid:motion
    // 動畫鈕按了＝icon 換了、hover 的圓點位置也換：先淡出、在新的位置淡進來（user 2026-12-23：「比照menu的選項處理，圓點應該要先fade再出現，不是位移」；
    // chrome.css .dot-swap：位置晚 --dur-fade 才換）
    // .figure-motion＝手機的右圖 dialog 裡疊在它上面、只接點擊的那顆（header.html）；反應都做在看得到的那顆上
    const sw = t.closest('.motion-btn, .figure-motion') && document.querySelector('.motion-btn');
    if (sw) { sw.classList.add('dot-swap'); clearTimeout(swaps.get(sw)); swaps.set(sw, setTimeout(() => sw.classList.remove('dot-swap'), DUR.fade * 1000 + 50)); }   // ＋50：位置那個 transition 從下一次算樣式才起算，晚一點拿掉＝不會在舊位置先亮一幀
    // 點一下＝無障礙那張反色一下（手機沒有 hover；chrome.css .is-flash：淡進反色、--dur-fade 後拿掉＝淡回來）
    if (sw) { sw.classList.add('is-flash'); clearTimeout(flashT); flashT = setTimeout(() => sw.classList.remove('is-flash'), DUR.fade * 1000); }
    if (sw) { setMotionOff(!motionOff()); return; }
    const play = t.closest('.play-btn');
    if (play instanceof HTMLElement) { openIntro(play, e); return; }
    if (t.closest('.figure-btn')) { openObjectDialog(e); return; }
    // 首頁展開著、底列正中那顆（user 2026-11-25）：收回去；鈕跟著藏起來＝焦點還給打開它的底列動態
    if (t.closest('.news-btn')) { setNews(false); /** @type {HTMLElement | null} */ (document.querySelector('.bar-news'))?.focus({ preventScroll: true }); return; }
    // 展開著點 logo＝收回去、留在首頁（user 2026-12-12：「應該是關閉news回到index，而不是去about頁面」）；preventDefault＝router 不換頁
    if (t.closest('.site-logo') && html.classList.contains('news-open')) { e.preventDefault(); setMenu(false); setNews(false); return; }
    if (t.closest('.object-canvas')) return;   // dialog 裡的 object：點它＝露出名字、拖＝轉視角（object.js），不算「點任何地方都關」
    if (t.closest('.figure-prev')) { stepFigure(-1); return; }
    if (t.closest('.figure-next')) { stepFigure(1); return; }
    // 影片的控制列；點影片本身＝播放／暫停、不關（YouTube 的點擊在它自己的 iframe 裡，到不了這裡）
    // 全螢幕時 YouTube 上面蓋的那層透明的（chrome.css；點到的是 .figure-dialog-body 本身）也是
    if (t.closest('.media-play, .figure-dialog-body > video') || (t.matches('.figure-dialog-body') && fsStage())) { mediaAct('play'); return; }
    if (t.closest('.media-mute')) { mediaAct('mute'); return; }
    if (t.closest('.media-fs')) { mediaAct('fs'); return; }
    if (t.closest('.figure-close')) { closeFigure(); return; }   // 關閉（X）在正中那排裡（user 2026-11-24），下一行之前先接
    if (t.closest('.figure-ctrl')) return;   // 控制列的空隙、音量拉桿：不算「點旁邊」
    const shot = t.closest('.album button');
    if (shot) { openGallery(shot, e); return; }
    // 鍵盤選到的「放大封面」（下面 toggle 補的那顆）＝同滑鼠點封面：封面是那一組的第一張、後面接相簿
    const cov = t.closest('.cover-btn');
    if (cov) { const img = cov.parentElement?.querySelector(':scope > summary .item-thumb img'); if (img) openGallery(img, e); return; }
    if (t.closest('#figure-dialog')) { closeFigure(); return; }   // 放大後點任何地方都關（X 也是）
    // 選單的選項在捲動框兩端糊掉的那段裡＝不能點（user 2026-11-25：「模糊的那個選項也不能點」；同不能 hover，item-marquee.js fogged）：擋下來＝不換頁
    // （router 看到 defaultPrevented 放行）、選單照開著，捲清楚了才點得到。只擋滑鼠／觸控（detail > 0）：鍵盤 Tab 過去瀏覽器只把它捲到框的邊＝還在糊的那段，Enter 要照常
    if (e.detail && fogged(t)) { e.preventDefault(); return; }
    // 點選單連結：這裡不收，交給 router.js loadPage 先收選單、收完才淡出換頁（user 2026-11-18）；修飾鍵另開分頁的不路由＝選單留著
    if (t.closest('.site-menu a')) return;
    // 點選單的空白處（選項的字以外：連結是 inline＝框就是字）＝收選單，手機、桌面都是（手機 user 2026-11-22；桌面 2026-12-23：「點擊文字以外的地方都可以收起來」）。
    // 用 click 不用 pointerdown：拖著捲選單不會觸發
    if (t.closest('.site-menu') && !t.closest('button')) { setMenu(false); return; }
    // 首頁展開著：只有底列正中那顆（.news-btn，上面）收得回去（user 2026-12-02：「news打開的時候，只能通過點擊下面的那個btn才能收起」；
    // 11-23 起點動態以外的地方、Esc 也收）
    // 首頁：點底列的動態＝原地展開、定位到看到的那則（不走 router：preventDefault → router 看到 defaultPrevented 放行）；展開著再點＝收回去。
    // 選單開著時動態是糊掉的內容（chrome.css，user 2026-11-21）：點它＝第一下只收選單、不展開／收合（同右邊內容）。
    // 滑鼠點不到它（不吃指標，下面 pointerdown 那條收）；這裡接的是沒經過聚焦的 click（程式、輔助科技）
    if (t.closest('.bar-news') && document.body.dataset.page === 'index') {
      e.preventDefault();
      if (html.classList.contains('menu-open')) setMenu(false);
      else if (html.classList.contains('news-open')) setNews(false);
      else openNewsAt(newsAt);
    }
  });
  // 打開的那則（details[open]）點封面縮圖＝放大封面（user 2026-11-18）。走 capture：那時 open 還是點之前的狀態
  // （accordion.js 在 main 的冒泡 listener 會先把它標 open）；攔下來不往下傳＝不開合、也不走上面那個委派
  document.addEventListener('click', (e) => {
    const t = e.target instanceof Element ? e.target : null;
    const cover = t?.closest('details[open]:not(.is-closing) > summary .item-thumb');
    const img = cover?.querySelector('img');   // 裡面有圖的才是封面（沒圖的灰底佔位不算）
    if (!cover || !img) return;
    e.preventDefault(); e.stopPropagation();
    openGallery(img, e);
  }, true);
  // 鍵盤也放大得了封面（user 2026-12-03：「accordion打開之後，可以用鍵盤select到這個封面，按下enter開啓lightbox」；原本只有滑鼠點得到，
  // 沒相簿的那則鍵盤沒有別的路，WCAG 2.1.1）：有封面的那則一打開，那一列後面補一顆看不見的鈕「放大封面」（.cover-btn）——在展開的內容裡＝收著的時候不在 Tab 順序。
  // Tab 從那一列走到它＝焦點框畫在封面上（page.css），Enter／空白鍵＝開 lightbox（上面 click 委派）。
  // 不直接讓封面停焦點：封面在 summary 裡，summary 自己就是一顆鈕、裡面再放停得到焦點的東西＝報讀軟體可能碰不到（axe nested-interactive，WCAG 4.1.2；先這樣做、被它擋下來）。
  // toggle 不冒泡＝capture
  document.addEventListener('toggle', (e) => {
    const d = e.target;
    if (!(d instanceof HTMLDetailsElement) || !d.open || d.querySelector(':scope > .cover-btn')) return;
    const summary = d.querySelector(':scope > summary');
    if (!summary?.querySelector('.item-thumb img')) return;
    const b = document.createElement('button');
    b.type = 'button'; b.className = 'cover-btn sr-only'; setLabel(b, '放大封面', 'Enlarge cover');
    summary.after(b);
  }, true);
  document.addEventListener('keydown', (e) => {
    // Esc：只收選單；首頁展開的 news 只有底列那顆收得回去（user 2026-12-02）。放大 dialog 開著＝Esc 只關 dialog（原生）
    if (e.key === 'Escape' && !figureDialog()?.open) closeOverlays(false);
    // 放大 dialog 開著：左右鍵切上一張／下一張（焦點在音量拉桿上＝左右鍵是調音量，不切）
    if (!(e.target instanceof HTMLInputElement)) { if (e.key === 'ArrowLeft') stepFigure(-1); else if (e.key === 'ArrowRight') stepFigure(1); }
    // 長圖：上下鍵捲（焦點在關閉鈕上、不在圖裡＝原生的方向鍵捲不到它）
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') longFigure()?.scrollBy({ top: (e.key === 'ArrowDown' ? 1 : -1) * 0.2 * innerHeight, behavior: prefersReducedMotion() ? 'auto' : 'smooth' });
    // 影片：空白鍵＝播放／暫停（user 2026-11-23）。焦點在控制列的鈕上＝照那顆鈕自己的（空白鍵按它）；其他地方都是播放／暫停——
    // 包括一開就聚焦的關閉鈕（autofocus，不然鍵盤開的一按空白鍵就關了；關＝Enter／Esc）。按著不放的重複不算
    const d = figureDialog();
    const own = document.activeElement instanceof HTMLButtonElement && document.activeElement.closest('.figure-ctrl, .media-play') && !document.activeElement.matches('.figure-close');
    if (e.key === ' ' && d?.open && d.classList.contains('has-video') && !own) {
      e.preventDefault();
      if (!e.repeat) mediaAct('play');
    }
  });
  // 選單開著時對右邊內容做任何操作＝第一下只收選單、內容不動（user 2026-11-18）：在 #page-content 按下（滑鼠／觸控）、鍵盤聚焦進去、
  // 選單外滾輪／觸控滑動（內容本來就鎖住捲不動，見 chrome.css .menu-open overflow）。不用 scroll 事件：換頁回頂那類程式捲動會誤收。
  // 選單開著內容不吃指標（chrome.css，user 2026-11-21）→ 按在右邊時 target 是 body／html；連結也點不到＝第一下真的只收選單。
  // 首頁底列的動態也算內容（同樣不吃指標）→ 按在它上面時 target 是底列本身（.site-bar；底列的空白處一起算，那裡也在選單外）
  const inContent = (/** @type {Event} */ e) => e.target === document.body || e.target === html
    || (e.target instanceof Element && (e.target.matches('.site-bar') || !!e.target.closest('#page-content, .bar-news, .object-canvas')));
  // 選單那一欄不算內容：target 在 .site-menu 裡，或指標 x 在選單右緣左邊（選單透明、空隙處事件會穿到底下的內容）
  const inMenuColumn = (/** @type {Event} */ e) => {
    if (e.target instanceof Element && e.target.closest('.site-menu')) return true;
    const x = 'touches' in e ? /** @type {TouchEvent} */ (e).touches[0]?.clientX : /** @type {MouseEvent} */ (e).clientX;
    const m = document.querySelector('.site-menu');
    return !!m && x !== undefined && x <= m.getBoundingClientRect().right;
  };
  const closeMenuIfOpen = () => { if (html.classList.contains('menu-open')) setMenu(false); };
  // 滾輪／觸控滑動：選單開著＝第一下只關選單；關掉後同一個手勢還在送事件＝繼續鎖，停了才解。兩種都 preventDefault 讓內容不動
  // （CSS 的 overflow: hidden 在 WebKit 擋不住滾輪捲 viewport，實測照樣捲 100px）→ listener 要 passive: false；平常不開選單時什麼都不做
  const onScrollGesture = (/** @type {Event} */ e) => {
    // 放大 dialog 開著（user 2026-11-25：「後面的操作應該要 freeze 掉」）：後面那一頁不捲（chrome.css 也鎖了 overflow）；滾輪不換圖（同一天：「去掉scroll切換圖片的功能，只能用chevron切換圖片」），只捲長圖。
    // 不擋的：Ctrl＋滾輪／兩指捏合＝瀏覽器縮放；觸控拖音量拉桿
    if (figureDialog()?.open) {
      const wheel = e instanceof WheelEvent;
      if (wheel ? e.ctrlKey : e.target instanceof HTMLInputElement || /** @type {TouchEvent} */ (e).touches.length > 1) return;
      // 長圖捲得動：在圖上＝原生的捲（overscroll-behavior 擋著、不帶到後面那頁）；圖外（logo 那條、控制列那條）的滾輪＝幫它捲
      const long = longFigure();
      if (long && e.target instanceof Node && long.contains(e.target)) return;
      e.preventDefault();
      if (wheel && long) long.scrollBy(0, e.deltaY);
      return;
    }
    const open = html.classList.contains('menu-open'), closing = html.classList.contains('menu-closing');
    if (!open && !closing) return;
    if (open && inMenuColumn(e)) return;   // 在選單那一欄捲＝捲選單自己（選單比畫面高時）
    e.preventDefault();
    if (closing) lockScroll(LOCK_TAIL); else setMenu(false);
  };
  document.addEventListener('pointerdown', (e) => { if (inContent(e) && html.classList.contains('menu-open')) setMenu(false); });
  document.addEventListener('focusin', (e) => { if (inContent(e)) closeMenuIfOpen(); });
  document.addEventListener('wheel', onScrollGesture, { passive: false });
  document.addEventListener('touchmove', onScrollGesture, { passive: false });
  // 放大 dialog：手機左右滑＝上一張／下一張（user 2026-11-25：「在手機上，我想要滑動可以切換上下張圖片」；滾輪照舊不換圖）。往左＝下一張、往右＝上一張，到頭不動（stepFigure）。
  // 橫的要夠長、而且明顯比直的多＝長圖上下捲、手抖不算。兩指（捏合）、控制列上（拖音量拉桿）、手機的右圖 object（拖＝轉視角）不算；YouTube 上收不到（觸控在它的 iframe 裡）
  const SWIPE = 40;
  let swipe = /** @type {{ x: number, y: number } | null} */ (null);
  document.addEventListener('touchstart', (e) => {
    const d = figureDialog(), t = e.touches[0];
    swipe = d?.open && e.touches.length === 1 && !d.classList.contains('is-object') && !(e.target instanceof Element && e.target.closest('.figure-ctrl')) ? { x: t.clientX, y: t.clientY } : null;
  }, { passive: true });
  document.addEventListener('touchend', (e) => {
    const s = swipe, t = e.changedTouches[0];
    swipe = null;
    if (!s || !t || e.touches.length) return;
    const dx = t.clientX - s.x, dy = t.clientY - s.y;
    if (Math.abs(dx) > SWIPE && Math.abs(dx) > 1.5 * Math.abs(dy)) stepFigure(dx < 0 ? 1 : -1);
  });
  // 右圖 dialog 的 Esc：原生會直接關 → 攔下來走淡出。cancel 不冒泡 → capture
  document.addEventListener('cancel', (e) => { if (e.target === figureDialog()) { e.preventDefault(); closeFigure(); } }, true);
  // 關了（淡完、換頁）＝影片拿掉（dialog 關了它照樣在播、聽得到聲音）、開燈、全螢幕退掉、首頁的 logo 接著來回。
  // 只拿影片——手機的右圖 object 也住在這裡、由 object.js 搬回去。close 不冒泡 → capture
  document.addEventListener('close', (e) => {
    if (e.target !== figureDialog()) return;
    closeObject();   // 手機的右圖 object：畫布搬回殼上
    shownMedia()?.remove();
    figureDialog()?.classList.remove('is-waiting');   // logo 還在動就關了：別留著（下次開手機的右圖會整個藏著）
    lights(false);
    if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
    if (document.body.dataset.page === 'index') logoPage();
  }, true);
  // 直連的影片：播放／暫停／音量變了 → 控制列的圖示（media 事件不冒泡 → capture）
  ['play', 'pause', 'volumechange'].forEach(type => document.addEventListener(type, (e) => {
    if (e.target instanceof HTMLVideoElement && e.target === shownMedia()) mediaState(e.target.paused, e.target.muted, e.target.volume);
  }, true));
  // 全螢幕的控制列：游標動了／按了鍵＝淡出來（wakeControls）；一進全螢幕先藏（游標動了才出來），出來全螢幕拿掉
  ['pointermove', 'pointerdown', 'keydown'].forEach(type => document.addEventListener(type, wakeControls, true));
  document.addEventListener('fullscreenchange', () => {
    clearTimeout(idleTimer);
    const st = fsStage(), fs = /** @type {HTMLElement | null} */ (document.querySelector('.media-fs'));
    if (st) st.classList.add('is-idle');
    else document.querySelector('.figure-stage.is-idle')?.classList.remove('is-idle');
    // 全螢幕鈕的圖示進去換成 shrink（chrome.css，user 2026-11-25）＝報讀名稱跟著換
    if (fs) { if (st) setLabel(fs, '離開全螢幕', 'Exit full screen'); else setLabel(fs, '全螢幕', 'Full screen'); }
  });
  // 音量拉桿（拉的途中就一直調）：亮幾根 → 0～1
  document.addEventListener('input', (e) => { if (e.target instanceof HTMLInputElement && e.target.matches('.media-vol')) mediaVolume(Number(e.target.value) / BARS); });
  // YouTube 的播放器回報（listen 之後）：onStateChange／infoDelivery 的 playerState（1 在播、3 緩衝也算在播；-1 還沒開始＝不算數）、muted、volume（0～100）
  window.addEventListener('message', (e) => {
    const f = shownMedia(), d = figureDialog();
    if (!(f instanceof HTMLIFrameElement) || !d || e.source !== f.contentWindow || typeof e.data !== 'string') return;
    let msg;
    try { msg = JSON.parse(e.data); } catch { return; }
    heard.add(f);
    const info = msg?.info, s = msg?.event === 'onStateChange' ? info : info?.playerState;
    mediaState(typeof s === 'number' && s !== -1 ? !(s === 1 || s === 3) : d.classList.contains('is-paused'), typeof info?.muted === 'boolean' ? info.muted : d.classList.contains('is-muted'),
      typeof info?.volume === 'number' ? info.volume / 100 : volume);
  });

  window.addEventListener('resize', fitBar);
  document.addEventListener('scaid:lang', restartNews);
  // 頂部模糊帶：捲離頂端才疊半透明（chrome.css .top-blur）；換頁捲回頂也會觸發 scroll
  const onScroll = () => html.classList.toggle('is-scrolled', window.scrollY > 0);
  window.addEventListener('scroll', onScroll, { passive: true });
  onScroll();
}
