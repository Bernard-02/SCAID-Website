/**
 * 全站 logo 的動態（結構 pages/header.html .site-logo；樣式 css/components/chrome.css）。照 user 2026-11-22 的分鏡，硬切不淡：
 * logo＝兩個骨牌夾一段「stroke 區」。stroke 區有三種內容，彼此之間都經過「一條實心的帶」，變化一律從正中往兩邊——
 *   stroke        一根根直條（.logo-bars）：根數與位置照文字長度算（bars()）
 *   系名（文字）   三行字（.logo-text＝images/Logo Text.svg）：帶要先往下長到三行高、右骨牌跟著降到最後一行
 *   object 的名字  英文版一行；中文版英文在上、中文在下（.logo-word，fill；兩行剛好一個骨牌高）
 *   換內容        stroke 從中間併成帶／文字被黑從兩邊蓋回來 →（長度不同：帶換長度、骨牌跟著移）→ 帶從中間切成 stroke／打開露出文字
 *   進場          兩個骨牌貼在一起 → 拉開成帶 → 切成 stroke
 * 流程（同日）：
 *   - 第一次載入先演進場（首頁接著展開成系名），演完才拿掉 html.is-intro＝其他東西 fade in（chrome.css）。
 *   - 首頁：系名的 stroke（17 根）和文字之間一直來回；滑鼠在上面／鍵盤聚焦＝先不換（WCAG 2.2.2）。
 *   - 離開首頁：正好是文字就先變回沒有名字的 stroke 版（系名的 17 根）才換頁（router.js 等 logoToStroke()）；
 *     這個樣子整個上移，移完才換成 object 名字的長度、右圖才出場（user 2026-11-23；原本邊上移邊換長度）——
 *     上移的途中 router.js 掛 html.logo-moving＝want() 停在現在的樣子。
 *   - 內頁：stroke 的長度＝右圖 object 的名字（object.js 回報，logoObject()）；只在 stroke 的狀態換長度。游標在 object 上＝露出名字。
 *     看不到 object 的時候（手機沒打開、模型還沒載到）＝系名的 17 根。
 * 座標用 SVG viewBox 的單位、寫成無單位的 CSS 變數（--tall、--x、--y、--w、--h），長度由 CSS 的 --u 換算：版面寬變了不用重量。
 * 減少動態／<html data-logo-still>（煙霧測試用）＝不演，直接到位（首頁是系名的文字）。
 */
import { DUR } from './motion.js';
import { prefersReducedMotion, motionOff } from './reduce-motion.js';

const TEXT_HOLD = 2600, STROKE_HOLD = 1400;   // 首頁來回：文字停多久、stroke 停多久（ms）
const BLOCK = 45, GAP = 20, STROKE = 20;       // 骨牌寬、骨牌到 stroke 區的間隙、一根 stroke 的寬（viewBox 單位）
const POW = 1.24;                              // stroke 中疏邊密的曲線（Illustrator blend「Ease Out 6%」對出來的）
const ease = (/** @type {number} */ t) => t < .5 ? 2 * t * t : 1 - (-2 * t + 2) ** 2 / 2;   // ＝EASE.move（power2.inOut）
const pause = (/** @type {number} */ ms) => new Promise(r => setTimeout(r, ms));
const lerp = (/** @type {number} */ a, /** @type {number} */ b, /** @type {number} */ t) => a + (b - a) * t;

/** @typedef {{ kind: 'dept' | 'obj', text: string, en: string, zh: boolean, L: number, mode: 'stroke' | 'text' }} Look  stroke 區現在的樣子（L＝長度，viewBox 單位；en＝中文版排在中文上面的英文名） */

const root = document.documentElement;
/** @type {HTMLElement | null} */ let el = null;
/** @type {{ text: HTMLElement, word: HTMLElement, ruler: HTMLElement, bars: HTMLElement[], band: HTMLElement[], blocks: HTMLElement[] }} */ let parts;
let VW = 0, VH = 0, SH = 0, DEPT = 0;          // 文字版 viewBox 的寬、高；stroke 的高；系名的長度
/** @type {Look | null} */ let shown = null;   // 現在畫面上的樣子
/** @type {{ text: string, en: string, zh: boolean, reveal: boolean } | null} */ let obj = null;   // 右圖的 object（object.js 回報；null＝現在沒有）
/** @type {'stroke' | 'text'} */ let homeMode = 'stroke';
/** @type {Promise<void> | null} */ let busy = null;
let again = false;   // 演的途中又被叫：演完再對一次（settle）
let loop = 0, timer = 0;
const widths = new Map();                       // 名字 → 長度（量過的）
const still = () => prefersReducedMotion() || root.hasAttribute('data-logo-still');
/** 尺寸照 CSS（variables.css）：文字版 viewBox 的寬、高（手機用 Logo Text Mobile.svg、≥768 用 Logo Text.svg；英文版的高只到英文最後一行）、stroke 的高 */
function geometry() {
  const cs = getComputedStyle(root), num = (/** @type {string} */ k) => parseFloat(cs.getPropertyValue(k));
  VW = num('--logo-vb-w'); VH = num('--logo-vb-h'); SH = num('--logo-stroke-vb-h'); DEPT = VW - 2 * (BLOCK + GAP);
}
const atHome = () => document.body.dataset.page === 'index';

// stroke 區：文字長度（幾個 stroke 寬）→ 每一根的左緣。a＝第一根左緣到正中那根右緣，每邊中間放 ⌊a÷3⌋ 根；
// 不到 5 一根置中、5–7 三根（公式在這一段會擠成一塊）。user 2026-11-22 定
function bars(/** @type {number} */ L) {
  if (L < 5) return [Math.max(0, (L - 1) / 2)];
  const a = L / 2 + .5, n = L < 7 ? 0 : Math.floor(a / 3), D = a - 1, out = [];
  for (let i = 0; i <= n; i++) out.push(D * Math.pow(i / (n + 1), POW));
  out.push(D);
  for (let i = n; i >= 0; i--) out.push(L - 1 - out[i]);
  return out;
}
// object 的名字放進 .logo-word：英文版＝英文一行；中文版＝英文在上、中文在下，同系名那張圖（user 2026-12-02：「這個應該是上下排列，跟logo一樣…英中之間的gap」；
// 同一天稍早是中文＋英文排一行）。兩行剛好塞進一個骨牌高（chrome.css .logo-word.is-two）＝帶不用往下長、右骨牌不用降。長度＝比較長的那一行（.logo-ruler 的寬）
function fill(/** @type {HTMLElement} */ node, /** @type {string} */ text, /** @type {string} */ en, /** @type {boolean} */ zh) {
  const two = zh && !!en;
  if (node.textContent === (two ? en : '') + text && node.classList.contains('is-two') === two) return;
  node.classList.toggle('is-two', two);
  const line = (/** @type {string} */ s, cls = '') => { const n = document.createElement('span'); n.textContent = s; n.className = cls; return n; };
  node.replaceChildren(...(two ? [line(en), line(text, 'is-zh')] : [line(text, zh ? 'is-zh' : '')]));
}
// object 的名字用 logo 的字排出來多長（viewBox 單位）
function measure(/** @type {string} */ text, /** @type {string} */ en, /** @type {boolean} */ zh) {
  // 量畫出來的寬（getBoundingClientRect）：字是排在 viewBox 的單位上再縮小的（chrome.css .logo-word 的 scale），offsetWidth 是縮之前的
  const key = zh ? 'zh:' + text + ' ' + en : 'en:' + text, u = el ? el.getBoundingClientRect().width / VW : 0;
  if (!widths.has(key) && u) { fill(parts.ruler, text, en, zh); widths.set(key, parts.ruler.getBoundingClientRect().width / u); }
  return widths.get(key) ?? DEPT;
}
/** 現在該是什麼樣子 @returns {Look} */
function want() {
  if (shown && root.classList.contains('logo-moving')) return shown;   // 首頁 → 內頁上移的途中：原樣不變（router.js）
  // 首頁動態展開著＝停在 stroke（user 2026-11-24：「在 news 打開的時候，logo 不需要改變，保持 stroke 的版本」——三行字的版本在手機會壓到清單第一則）
  if (atHome()) return { kind: 'dept', text: '', en: '', zh: false, L: DEPT, mode: root.classList.contains('news-open') ? 'stroke' : still() ? 'text' : homeMode };
  if (obj) return { kind: 'obj', text: obj.text, en: obj.en, zh: obj.zh, L: measure(obj.text, obj.en, obj.zh), mode: obj.reveal ? 'text' : 'stroke' };
  return { kind: 'dept', text: '', en: '', zh: false, L: DEPT, mode: 'stroke' };
}
const same = (/** @type {Look | null} */ a, /** @type {Look} */ b) => !!a && a.kind === b.kind && a.text === b.text && a.mode === b.mode && Math.abs(a.L - b.L) < .01;

// 畫 a → b 的某一段演到 e（0…1）；不給 type＝停在 a
function draw(/** @type {Look} */ a, /** @type {Look} */ b = a, type = '', e = 0) {
  if (!el) return;
  const c = type === 'tall' || type === 'open' || type === 'cut' ? b : a;                               // 帶底下現在放誰的內容
  const L = type === 'resize' ? lerp(a.L, b.L, e) : c.L, xl = (VW - L) / 2 - BLOCK - GAP, xr = xl + L + BLOCK + 2 * GAP, span = L + 2 * GAP;
  const text = type === 'open' || type === 'close' || (!type && c.mode === 'text'), dept = c.kind === 'dept';
  const tall = type === 'tall' ? e : type === 'short' ? 1 - e : text && dept ? 1 : 0;                   // 帶長高幾成（只有系名的三行字）
  const mid = type === 'merge' ? e : 0;                                                                 // 中間那塊：從正中往兩邊長（併）
  const side = type === 'close' ? e : type === 'open' || type === 'cut' ? 1 - e : type && type !== 'merge' ? 1 : 0;   // 左右兩塊：縮回去＝切開／打開，伸出來＝蓋回來
  const set = (/** @type {HTMLElement} */ node, /** @type {Record<string, number>} */ vars) => { for (const k in vars) node.style.setProperty('--' + k, String(vars[k])); };
  set(el, { tall, edge: xl });   // edge＝左骨牌左緣（右骨牌的右緣跟它對稱）：背後的毛玻璃照這個寬（chrome.css .top-blur）
  set(parts.blocks[0], { x: xl, y: 0 }); set(parts.blocks[1], { x: xr, y: (VH - SH) * tall });
  parts.text.style.opacity = text && dept ? '1' : '0';
  parts.word.style.opacity = text && !dept ? '1' : '0';
  if (text && !dept) { fill(parts.word, c.text, c.en, c.zh); set(parts.word, { x: xl + BLOCK + GAP }); }
  const strokes = !text && type !== 'resize' && type !== 'tall' && type !== 'short';                    // 帶蓋滿的那幾段不用畫 stroke
  const at = strokes ? bars(c.L / STROKE) : [];
  const h = SH + (VH - SH) * tall, w = span * side * .505;                                              // 多 0.5%／0.5 單位：兩塊在正中、帶跟骨牌之間不留細縫
  const pieces = [[xl + BLOCK - .5, w ? w + .5 : 0, h], [VW / 2 - span * mid / 2, span * mid, SH], [xr - w, w ? w + .5 : 0, h]];
  pieces.forEach(([x, pw, ph], k) => set(parts.band[k], { x, w: pw, h: ph }));
  // 一個位置只露一根直條（17 根輪著用，位置少的時候會兩根疊在一起）、帶整個蓋住的直條先藏：兩層的邊疊在一起，小數像素高的最後一列會比骨牌、帶深一截
  // ＝看起來比骨牌高（user 2026-11-24：「動畫遮罩似乎比骨牌高一點」；手機 1.5 倍量到單層 50%、兩層 75%、帶疊在上面 87%）
  const used = new Set();
  parts.bars.forEach((bar, j) => {
    const k = at.length === 1 ? 0 : Math.round(j * (at.length - 1) / (parts.bars.length - 1)), x = xl + BLOCK + GAP + (at[k] ?? 0) * STROKE;
    const off = !strokes || used.has(k) || pieces.some(([px, pw]) => pw > 0 && x >= px - .01 && x + STROKE <= px + pw + .01);
    if (!off) used.add(k);
    bar.style.opacity = off ? '0' : '1';
    if (strokes) set(bar, { x });
  });
  el.dataset.kind = c.kind; el.dataset.mode = c.mode; el.toggleAttribute('data-busy', !!type);
}

// a → b 分兩半：收成一條帶（一行高、a 的長度）／從帶變成 b。grow＝系名文字版比一行高才有「帶往下長／縮回」那段（桌面英文版兩行剛好一個骨牌高＝不用，variables.css）——
// 照叫的當下的尺寸算：換語言時前一半用舊語言的、後一半用新的（logoLangOut／logoLangIn）
const grow = () => VH - SH > .5;
const outSteps = (/** @type {Look} */ a) => a.L < 0 ? [] : a.mode === 'text' ? (a.kind === 'dept' && grow() ? ['close', 'short'] : ['close']) : ['merge'];   // 進場（骨牌貼著、沒有 stroke 區）不用先併
const inSteps = (/** @type {Look} */ a, /** @type {Look} */ b) => [...(Math.abs(a.L - b.L) > .01 ? ['resize'] : []), ...(b.mode === 'text' ? (b.kind === 'dept' && grow() ? ['tall', 'open'] : ['open']) : ['cut'])];
let cut = 0;   // 叫停正在演的那段（logoToStroke(true)）：加一＝下一幀就停，settle 直接切到現在該有的樣子
// 一段一段演（draw 的 type）；被叫停回傳 false
async function run(/** @type {Look} */ a, /** @type {Look} */ b, /** @type {string[]} */ steps, slow = false) {
  const c = cut;
  for (const type of steps) await new Promise(done => {
    const dur = (type === 'resize' && slow ? DUR.medium : DUR.fast) * 1000;
    let t0 = 0;
    const frame = (/** @type {number} */ now) => {
      if (c !== cut) { done(undefined); return; }
      t0 ||= now; const t = Math.min(1, (now - t0) / dur); draw(a, b, type, ease(t)); if (t < 1) requestAnimationFrame(frame); else done(undefined);
    };
    requestAnimationFrame(frame);
  });
  return c === cut;
}
// 一段一段演完 a → b
async function play(/** @type {Look} */ a, /** @type {Look} */ b, slow = false) {
  if (!await run(a, b, [...outSteps(a), ...inSteps(a, b)], slow)) return;   // 被叫停：不畫完（settle 接著切）
  shown = b; draw(b);
}
// 一直演到「畫面上的樣子＝現在該有的樣子」；同時只跑一個。被叫停＝硬切到現在該有的樣子（同 logo 換內容本來就是硬切）
// 沒事做的那一輪也是同步就結束、busy 卻要到下一個 microtask 才清＝同一個 task 裡接著叫的（換頁：logoPage 之後 object 回報看不到了）會被吞掉、
// 之後被別的硬切過去（2026-11-27 user：別的頁到作品頁 logo 沒有演回完整長度）→ 被叫的時候正在忙＝記著、演完再叫一次
function settle() {
  if (busy) { again = true; return busy; }
  again = false;
  busy = (async () => {
    for (;;) {
      const w = want(), c = cut;
      if (same(shown, w)) break;
      if (still() || !shown) { shown = w; draw(w); break; }
      await play(shown, w);
      if (c !== cut) { shown = want(); draw(shown); break; }
    }
  })().finally(() => { busy = null; if (again) settle(); });
  return busy;
}

function stopLoop() { loop++; clearTimeout(timer); }
function startLoop() {   // 首頁：stroke ⇄ 文字
  stopLoop();
  if (still()) return;
  // 全站動畫暫停（motionOff，reduce-motion.js；user 2026-12-23）＝不來回、停在系名的文字（叫的人接著 settle）；離開首頁照舊先變回 stroke（logoToStroke）
  if (motionOff()) { homeMode = 'text'; return; }
  const id = loop;
  const tick = () => {
    if (id !== loop || !el) return;
    if ((window.SCAIDHelpers.canHover() && el.matches(':hover')) || el.matches(':focus-visible') || root.classList.contains('news-open')) { timer = window.setTimeout(tick, 500); return; }   // 動態展開著也先不換（停在 stroke，want）
    homeMode = homeMode === 'text' ? 'stroke' : 'text';
    settle().then(() => { if (id === loop) timer = window.setTimeout(tick, homeMode === 'text' ? TEXT_HOLD : STROKE_HOLD); });
  };
  timer = window.setTimeout(tick, homeMode === 'text' ? TEXT_HOLD : STROKE_HOLD);
}

/** 片段注入後叫一次（main.js）：演進場，演完把其他東西放出來 */
export function initLogo() {
  el = document.querySelector('.site-logo');
  const reveal = () => root.classList.remove('is-intro');
  if (!el) { reveal(); return; }   // 殼沒載到：至少別讓內容一直藏著
  const q = (/** @type {string} */ s) => /** @type {HTMLElement[]} */ ([...(/** @type {HTMLElement} */ (el)).querySelectorAll(s)]);
  parts = { text: q('.logo-text')[0], word: q('.logo-word')[0], ruler: q('.logo-ruler')[0], bars: q('.logo-bars i'), band: q('.logo-band i'), blocks: q('.logo-block') };
  geometry();
  // object 名字的縮放（chrome.css .logo-word 的 --s）＝一個 viewBox 單位是幾個 1rem/16：CSS 的 tan(atan2(長度, 長度)) iPad 的 Safari 算不出來（user 2026-12-23），
  // 改在這裡量 logo 的寬算。logo 的寬跟著畫面變（vw、vh）＝ResizeObserver 盯著；換版型時 VW 也換了，寬一樣會變＝照樣叫得到
  let s = '';
  const scale = () => { const v = String(/** @type {HTMLElement} */ (el).getBoundingClientRect().width / VW * 16 / parseFloat(getComputedStyle(root).fontSize)); if (v !== s) /** @type {HTMLElement} */ (el).style.setProperty('--s', s = v); };
  scale(); new ResizeObserver(scale).observe(el);
  // 手機／桌面兩套 logo 圖（寬不同）、英文版文字版的高只到英文最後一行（variables.css）：換版型＝重讀尺寸，直接畫到位。
  // 換語言＝演一次（logoLangOut／logoLangIn，lang.js）：途中（held）帶停著、不重畫；減少動態／data-logo-still 沒有 held＝照舊直接畫到位
  const refit = () => { geometry(); widths.clear(); if (shown && !held) { shown = want(); draw(shown); } };
  matchMedia('(min-width: 768px), (orientation: landscape) and (max-height: 500px) and (hover: none)').addEventListener('change', refit);   // ＝tailwind.config.js screens.md：寬的那張 logo（橫向手機也是）
  // 只認真的換了語言：lang.js 每一頁都會重設一次（同一個值也算一筆異動）＝換頁時正在演的會被硬切
  new MutationObserver((ms) => { if (ms.some(m => m.oldValue !== root.lang)) refit(); }).observe(root, { attributes: true, attributeFilter: ['lang'], attributeOldValue: true });
  // 首頁動態展開／收起（chrome.js setNews 掛 html.news-open）：展開＝變回 stroke、收起＝接著來回（want）
  let newsWas = root.classList.contains('news-open');
  new MutationObserver(() => {
    const now = root.classList.contains('news-open');
    if (now !== newsWas) { newsWas = now; if (shown) settle(); }
  }).observe(root, { attributes: true, attributeFilter: ['class'] });
  document.fonts?.ready.then(() => { widths.clear(); settle(); });   // 字體載好：名字的長度重量
  // 全站動畫的暫停鈕按了（reduce-motion.js）：首頁＝停在文字／接著來回（startLoop 自己看 motionOff）。進場還沒演完＝演完那一段自己會叫 startLoop
  document.addEventListener('scaid:motion', () => { if (!shown || root.classList.contains('is-intro')) return; if (atHome()) startLoop(); settle(); });
  if (still()) { settle(); reveal(); return; }
  // 進場：兩個骨牌貼在一起（長度＝負的兩個間隙）→ 拉開成帶 → 切成 stroke；首頁再停一下、展開成系名
  const to = { ...want(), mode: /** @type {'stroke'} */ ('stroke') }, from = { ...to, L: -2 * GAP };
  draw(from, to, 'resize', 0);
  // 第一幀淡進來（user 2026-11-27：「首頁refresh的時候，我想要logo的動畫第一幀是fade 出來的」）＝網站的 fade（淡＋糊，--dur-fade／--ease-standard），淡完才拉開。
  // 淡之前 CSS 藏著（chrome.css html.is-intro:not(.logo-in) .site-logo）
  const cs = getComputedStyle(root);
  root.classList.add('logo-in');
  const fadeIn = el.animate([{ opacity: 0, filter: `blur(${cs.getPropertyValue('--blur').trim() || '4px'})` }, { opacity: 1, filter: 'blur(0px)' }],
    { duration: DUR.fade * 1000, easing: cs.getPropertyValue('--ease-standard').trim() || 'ease' }).finished.catch(() => {});
  busy = fadeIn.then(() => play(from, to, true)).finally(() => { busy = null; });
  busy.then(async () => {
    if (atHome()) { await pause(DUR.base * 1000); homeMode = 'text'; }
    await settle();
    reveal();
    if (atHome()) startLoop();
  });
}

/** 要離開首頁了：停止來回，正好是文字就先變回沒有名字的 stroke 版（router.js 等它；這個樣子整個上移，user 2026-11-23）。
 *  now＝正在演的那段不等它演完、直接切到 stroke（首頁開 intro 影片，chrome.js：剛好在 stroke → 文字的途中，不然會在頂上變成三行字再變回來）
 *  @param {boolean} [now] */
export async function logoToStroke(now = false) {
  stopLoop(); homeMode = 'stroke';
  if (!el) return;
  if (now && busy) cut++;
  do { await settle(); } while (!same(shown, want()));
}

/* 換語言（lang.js toggle；user 2026-12-04：「首頁的logo在更換語言的時候，應該是做動畫改變，而不是直接fade」）：
 * 舊語言的樣子先收成一條帶（同換內容：文字被黑從兩邊蓋回來、三行的帶縮回一行／stroke 併起來）→ 整個畫面換字（帶在新舊兩張裡一模一樣＝看不出淡）
 * → 從帶打開成新語言的樣子（中文版的系名＝帶往下長到三行再打開；內頁 object 的名字＝帶換長度再切開）。系名的 stroke 跟語言無關＝不演。
 * 途中 busy 一直拿著＝首頁的來回、object 換名字（settle）都等它；refit 不重畫（held） */
/** @type {{ from: Look, release: () => void } | null} */ let held = null;
export async function logoLangOut() {
  if (!el || !shown || still()) return;
  stopLoop();
  while (busy) await busy;   // 正在演的先演完
  /** @type {() => void} */ let release = () => {};
  busy = new Promise(r => { release = () => r(undefined); }).finally(() => { busy = null; if (again) settle(); });
  const from = /** @type {Look} */ (shown);
  held = { from, release };
  if (from.kind === 'dept' && from.mode === 'stroke') return;
  await run(from, from, outSteps(from));
  // 收完畫成只有一條帶、底下沒有字（tall 0）：桌面英文版的系名一行高、沒有「縮回一行」那段＝字還開著（tall 1）只是被帶蓋著，
  // 換成中文那一刻框長成三行高、帶只蓋得住第一行＝中文那行露出來（user 2026-12-04：「從英文切換到中文，有bug，中文會被露出」）
  draw(from, from, 'resize', 0);
}
export async function logoLangIn() {
  if (!held) return;
  const { from, release } = held; held = null;
  geometry(); widths.clear();
  const to = want();
  if (from.kind === 'dept' && from.mode === 'stroke') again = true;   // 沒收：放開之後照一般的換法（settle；多半一樣、不用演）
  else { await run(from, to, inSteps(from, to)); shown = to; draw(to); }
  release();
  if (atHome()) startLoop();
}

/** 換頁了（router.js；首頁 → 內頁的上移移完也叫一次）：首頁＝開始來回；內頁＝換成 object 的長度 */
export function logoPage() {
  if (!el) return;
  if (atHome()) startLoop(); else stopLoop();
  settle();
}

/** 右圖的 object 變了／露出名字／看不到了（object.js） @param {{ text: string, en: string, zh: boolean, reveal: boolean } | null} next */
export function logoObject(next) {
  obj = next;
  if (el && shown) settle();
}
