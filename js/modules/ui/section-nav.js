/**
 * 內頁段落導覽（css/components/page.css .section-nav）：main 裡每個 .section-title 一個矩形鈕，沒有上下 chevron（user 2026-11-18）。
 * 第一格＝第一段、點了捲到第一段（user 2026-12-02：「我想要第一個是對齊第一個section的title，不是頂部」；導覽照舊從起始線排：「nav的位置還是需要對齊到頂部」）。
 * 沒有回頁頂的那一格了（同一天：「新的版本就不能通過點擊左邊的nav回到頂部了」；11-25 起有導言的頁最上面一格＝導言、點了回頁頂）。
 * 還沒捲到第一段（在導言）亮的是第一段。
 * 點了把該段頂端捲到內容的起始線（--top-h＝內文欄的頂；段落頂＝包著標題的 .page-section）；捲動時標目前段落（aria-current）。
 * 矩形放在一個捲動框裡（.section-nav-box，比照選單；user 2026-12-04：「我想要nav 比照menu的做法：點擊會center，也可以scroll」「pc的nav 也這樣處理」）：
 * 排不進就自己捲；點了／目前那段換了＝那一格捲到框的正中（捲不到＝到頭為止）；有東西捲過去的那一頭淡出（--nav-st／--nav-sb，page.css）。
 * 原本（12-02）是整串上移讓目前那格看得到、不能捲。
 * 頁面沒有 .section-nav 就不做事。
 */
import { registerPageCleanup } from './page-cleanup.js';
import { prefersReducedMotion } from './reduce-motion.js';
import { setLabel } from './lang.js';
import { escapeHtml } from './escape-html.js';

// 同一頁會被叫好幾次（後台的內容每換一次、段落收掉）：上一次掛的 listener、observer 先收掉，不然一份份疊上去、抓著已經換掉的段落
/** @type {AbortController | null} */
let ctl = null;
export function initSectionNav() {
  ctl?.abort();
  const c = ctl = new AbortController(), on = { signal: c.signal };
  const nav = /** @type {HTMLElement | null} */ (document.querySelector('#page-content .section-nav'));
  const titles = /** @type {HTMLElement[]} */ ([...document.querySelectorAll('#page-content .section-title')]);
  if (!nav) return;
  // HTML 裡是空的 div、有矩形才當導覽區（Freego HM1240102C：<nav> 不能是空的——後台的段落還沒到、或都收掉的時候就是空的）
  if (!titles.length) { nav.innerHTML = ''; nav.removeAttribute('role'); setLabel(nav); return; }   // 段落都收掉了（後台沒東西，main.js settle）＝之前排的矩形也拿掉
  nav.setAttribute('role', 'navigation'); setLabel(nav, '本頁段落', 'Sections on this page');

  titles.forEach((t, i) => { if (!t.id) t.id = `section-${i + 1}`; });
  // 報讀名稱＝標題本身（aria-labelledby）→ 換語言自動跟著。
  // ponytail: 裡面那段看不見的字只給 Freego（HM1410200C 只認鈕裡的字、不認 aria-labelledby）：名字照舊算 aria-labelledby，換語言後這段舊了也不會被念到
  nav.innerHTML = `<div class="section-nav-box">${titles.map((t, i) => `<button type="button" class="section-nav-dot" data-i="${i}" aria-labelledby="${t.id}"><span class="sr-only">${escapeHtml(t.textContent || '')}</span></button>`).join('')}</div>`;
  const box = /** @type {HTMLElement} */ (nav.firstElementChild);
  const dots = /** @type {HTMLElement[]} */ ([...box.children]);
  // 兩頭淡出的長度＝上／下捲過去多少（page.css 再跟 --f 取小的）＝同選單「有東西捲過去的那一邊才淡出」
  const edges = () => {
    box.style.setProperty('--nav-st', `${box.scrollTop}px`);
    box.style.setProperty('--nav-sb', `${box.scrollHeight - box.clientHeight - box.scrollTop}px`);
  };
  box.addEventListener('scroll', edges, { passive: true, signal: c.signal });
  /** 第 i 格捲到框的正中（同選單打開時當前頁那一項） @param {number} i @param {boolean} [glide] */
  const center = (i, glide = true) => {
    const b = dots[i];
    box.scrollTo({ top: b.offsetTop + b.offsetHeight / 2 - box.clientHeight / 2, behavior: glide && !prefersReducedMotion() ? 'smooth' : 'instant' });
  };

  const secs = titles.map(t => /** @type {HTMLElement} */ (t.closest('.page-section') || t));   // 沒包 section 就拿標題本身
  const anchor = titles[0].closest('.page-body') || secs[0];   // 對齊線＝內文欄的頂在頁頂時的位置（--top-h）
  const docTop = (el) => el.getBoundingClientRect().top + window.scrollY;
  // 第 i 段的捲動位置：段落頂對齊起始線（＝第 i 段離內文欄的頂多遠）
  const target = (i) => docTop(secs[i]) - docTop(anchor);
  let active = -1;   // 還沒標過
  let goal = -1;   // 點了、正捲過去的那格
  // 剛打開的那則摺疊（課程這種段落裡的清單）：還看得到就亮它那一段，就算那一段的頂還沒捲到起始線（user 2026-12-02：「如果我在二年級還沒對齊的點上
  // 打開了其中一個accordion，但定位是在一年級…這個accordion仍然是屬於二年級的，所以要active 二年級的」）。收起來、整則離開畫面、點導覽＝放掉，回一般規則
  /** @type {Element | null} */
  let pin = null;
  const pinned = () => {
    if (!pin) return -1;
    const r = pin.getBoundingClientRect(), k = secs.findIndex(sec => sec.contains(pin));
    if (k < 0 || !pin.hasAttribute('open') || pin.classList.contains('is-closing') || r.bottom <= docTop(anchor) || r.top >= innerHeight) { pin = null; return -1; }
    return k;
  };
  const update = () => {
    const y = window.scrollY;
    let i;
    if (goal >= 0) {
      // 點擊捲過去的途中：誰的位置最近亮誰（＝過兩段中點就換）。照一般規則往下要捲完才亮（拖在減速的尾巴）、往上卻早一整段亮
      // → 兩個方向都在最後一段的一半到位、一樣快，中間經過的格子照樣一格格亮過去（user 2026-11-18）
      i = secs.reduce((best, _, k) => Math.abs(target(k) - y) < Math.abs(target(best) - y) ? k : best, 0);
      if (Math.abs(target(goal) - y) < 2) goal = -1;
    } else {
      // 一般捲動：段落頂過了起始線才算到；還沒捲到第一段（在導言）＝第一段。剛打開的那則還看得到＝它那一段（pinned）
      const p = pinned();
      i = p >= 0 ? p : Math.max(0, titles.filter((_, k) => target(k) <= y + 1).length - 1);
    }
    if (i === active) return;
    const first = active < 0;
    active = i;
    dots.forEach((d, k) => { if (k === i) d.setAttribute('aria-current', 'true'); else d.removeAttribute('aria-current'); });
    if (goal < 0) center(i, !first);   // 點了捲過去的途中經過的那幾格不搶（點的當下已經把目標置中）
  };

  nav.addEventListener('click', (e) => {
    const b = e.target instanceof Element ? e.target.closest('button') : null;
    if (!(b instanceof HTMLElement)) return;
    const i = Number(b.dataset.i);
    pin = null;
    if (Math.abs(target(i) - window.scrollY) >= 2) goal = i;   // 點目前這格不用捲
    center(i);
    window.scrollTo({ top: target(i) });   // 平滑與否看 html scroll-behavior（reduce-motion 關）
  }, on);
  window.addEventListener('scroll', update, { passive: true, signal: c.signal });
  // 點摺疊的那一列（滑鼠、鍵盤的 Enter 都是 click）：accordion.js 在 main 上已經改好開合（打開＝open、收＝is-closing），這裡在 document 上、晚它一步
  document.addEventListener('click', (e) => {
    const d = e.target instanceof Element ? e.target.closest('summary')?.parentElement : null;
    if (!d || !secs.some(sec => sec.contains(d))) return;
    pin = d.hasAttribute('open') && !d.classList.contains('is-closing') ? d : null;
    update();
  }, on);
  // 捲到一半被使用者自己捲斷：停下來就回一般規則（沒 scrollend 的瀏覽器＝等捲到目標才回）
  const settle = () => { goal = -1; update(); };
  window.addEventListener('scrollend', settle, on);
  // 對齊線跟著版面變（換語言、視窗寬、字型載入）→ 重量給 CSS 撐最後一段（page.css --section-y0）。
  // 下一幀才寫：撐高最後一段會再觸發這個 observer，同一幀內改會報 ResizeObserver loop
  const grid = /** @type {HTMLElement} */ (nav.parentElement);
  const place = () => { grid.style.setProperty('--section-y0', docTop(anchor) + 'px'); update(); edges(); };
  const ro = new ResizeObserver(() => requestAnimationFrame(place));
  ro.observe(titles[0].closest('.page-body') || grid);
  ro.observe(box);   // 框的高跟著畫面高（--nav-h）→ 兩頭淡出重算
  c.signal.addEventListener('abort', () => ro.disconnect());
  registerPageCleanup(() => c.abort());
  place();
}
