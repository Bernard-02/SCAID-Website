/**
 * 內頁段落導覽（css/components/page.css .section-nav）：main 裡每個 .section-title 一個矩形鈕，沒有上下 chevron（user 2026-11-18）。
 * 第一格＝第一段、點了捲到第一段（user 2026-12-02：「我想要第一個是對齊第一個section的title，不是頂部」；導覽照舊從起始線排：「nav的位置還是需要對齊到頂部」）。
 * 沒有回頁頂的那一格了（同一天：「新的版本就不能通過點擊左邊的nav回到頂部了」；11-25 起有導言的頁最上面一格＝導言、點了回頁頂）。
 * 還沒捲到第一段（在導言）亮的是第一段。
 * 點了把該段頂端捲到內容的起始線（--top-h＝內文欄的頂；段落頂＝包著標題的 .page-section）；捲動時標目前段落（aria-current）。
 * 矩形從起始線往下排、排不進時整串上移讓目前那格看得到：這裡只給格數 --n 與由上往下第幾格 --i，排不排得進、位移多少都是 page.css 算。
 * 頁面沒有 .section-nav 就不做事。
 */
import { registerPageCleanup } from './page-cleanup.js';

// 同一頁會被叫好幾次（後台的內容每換一次、段落收掉）：上一次掛的 listener、observer 先收掉，不然一份份疊上去、抓著已經換掉的段落
/** @type {AbortController | null} */
let ctl = null;
export function initSectionNav() {
  ctl?.abort();
  const c = ctl = new AbortController(), on = { signal: c.signal };
  const nav = /** @type {HTMLElement | null} */ (document.querySelector('#page-content .section-nav'));
  const titles = /** @type {HTMLElement[]} */ ([...document.querySelectorAll('#page-content .section-title')]);
  if (!nav) return;
  if (!titles.length) { nav.innerHTML = ''; return; }   // 段落都收掉了（後台沒東西，main.js settle）＝之前排的矩形也拿掉

  titles.forEach((t, i) => { if (!t.id) t.id = `section-${i + 1}`; });
  // 報讀名稱＝標題本身（aria-labelledby）→ 換語言自動跟著
  // --k＝第幾格、--n＝格數：排不排得進、每一格落在兩頭淡出的那段多少（page.css）
  nav.innerHTML = titles.map((t, i) => `<button type="button" class="section-nav-dot" data-i="${i}" style="--k:${i}" aria-labelledby="${t.id}"></button>`).join('');
  const dots = [...nav.querySelectorAll('.section-nav-dot')];
  nav.style.setProperty('--n', String(dots.length));
  /** 排不進畫面時哪一格要看得到（--i＝由上往下第幾格） @param {number} i */
  const reveal = (i) => nav.style.setProperty('--i', String(i));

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
    active = i;
    dots.forEach((d, k) => { if (k === i) d.setAttribute('aria-current', 'true'); else d.removeAttribute('aria-current'); });
    reveal(i);
  };

  nav.addEventListener('click', (e) => {
    const b = e.target instanceof Element ? e.target.closest('button') : null;
    if (!(b instanceof HTMLElement)) return;
    const i = Number(b.dataset.i);
    pin = null;
    if (Math.abs(target(i) - window.scrollY) >= 2) goal = i;   // 點目前這格不用捲
    window.scrollTo({ top: target(i) });   // 平滑與否看 html scroll-behavior（reduce-motion 關）
  }, on);
  // 鍵盤 Tab 到被切掉的格子 → 把它帶進來才看得到；離開導覽就回到目前段落。滑鼠點的不算（點了本來就會捲過去）
  nav.addEventListener('focusin', (e) => {
    const b = /** @type {HTMLElement} */ (e.target);
    if (b.matches(':focus-visible')) reveal(Number(b.dataset.i));
  }, on);
  nav.addEventListener('focusout', () => reveal(active), on);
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
  const place = () => { grid.style.setProperty('--section-y0', docTop(anchor) + 'px'); update(); };
  const ro = new ResizeObserver(() => requestAnimationFrame(place));
  ro.observe(titles[0].closest('.page-body') || grid);
  c.signal.addEventListener('abort', () => ro.disconnect());
  registerPageCleanup(() => c.abort());
  place();
}
