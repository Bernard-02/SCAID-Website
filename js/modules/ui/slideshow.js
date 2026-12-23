/**
 * 段落圖片輪播（css/components/page.css .slideshow；user 2026-11-18 about 起）＝跑馬燈（user 2026-11-26：「about的輪播改成marquee，然後可以loop，
 * 點blur的區塊可以去下一張，這一張會center這個box」；原本一次一張在正中、點左右那張換、每 4 秒自動換下一張）：
 * 一列、每張一樣高（＝框高）、寬照圖的比例（不裁、不變形；user 2026-11-23：「照片應該以後台的 size 為主，不要 crop」「要一樣大的高度」；
 * 2026-11-25 試過把旁邊的橫向擠扁、同一天拿掉：「about要去掉原本的那個扁的邏輯，一般設計即可」），隔一個 gutter 一張接一張、一直往左走（SPEED），
 * 最後一張後面接回第一張（環狀）。張數不夠「框寬＋一張」那麼長＝複製幾份接在後面（aria-hidden、不能 Tab），不然繞回來時會空一段。
 * 點一張（兩側糊掉的那段裡的＝下一張／上一張）＝滑到框的正中，接著再走；鍵盤 Tab 到一張也是。
 * 滑鼠在上面照走（user 2026-11-26：「hover marquee中的圖片不需要停止」）；鍵盤聚焦在裡面＝慢慢停下來、離開再慢慢走起來；減少動態＝不走、點了直接跳到正中。只有一張＝不走、在正中。
 * 每個輪播一顆自己的播放／暫停鈕（.slide-toggle，user 2026-12-23；DOM 在照片前面＝第一個焦點、畫在框裡正中貼底）；全站那顆暫停鈕（reduce-motion.js）按了＝全部跟著停／走。
 * 位置每幀照「走了多遠」算（transform），不靠 CSS 過場：照片都在一條軌道（.slide-track）裡，每一幀只移軌道，照片自己的位置只在繞到另一頭時才改（place）。
 * 只有真的在畫面裡的輪播在跑。
 * 框的左右兩側＝淡出＋模糊（樣子全在 page.css「輪播兩側的淡出＋模糊」，跟相簿、作品頁放映共用）：這裡只插 .slide-blur 的那一層、把照片和它包進 .slide-strip。
 * 框高：兩張以上＝一律同一個高（CSS max-height）：桌面（≥768）16rem＝同「跨領域」那種小節的單圖（user 2026-11-26），
 * 手機＝相簿那排的高 6rem（page.css；user 2026-11-27：「about輪播的圖片應該要再小一點，跟accordion的gallery一樣大」「這個比例不要調整到pc的，pc還是要原本的scale」）；
 * 不看框寬、不看圖的比例＝每一個輪播一樣高（再之前最寬的那張要放得進框寬的 68%／手機 72%＝有橫圖的輪播在手機上矮到 180）；
 * 比框寬的圖跑馬燈走過去就看得完。只有一張＝同小節圖：最高 16rem、橫圖照欄寬縮。
 * 元素都在 main 裡、換頁整個換掉 → 掛在它們身上的 listener 不用收；每幀的迴圈、window 的 resize 要收（registerPageCleanup）。
 */
import { prefersReducedMotion, motionOff } from './reduce-motion.js';
import { registerPageCleanup } from './page-cleanup.js';
import { setLabel } from './lang.js';
import { DUR } from './motion.js';

const SPEED = 40;   // 跑馬燈每秒走幾 px（ponytail: 先抓的，要快要慢改這個）
const BRAKE = 6;    // 停下來／走起來的快慢：每秒往目標速度靠近幾成

/** 圖的寬高比：載好了看圖本身，還沒＝HTML 的 width／height（後台給的），都沒有＝3:2 @param {HTMLElement} s */
const ratio = (s) => {
  const img = s.querySelector('img');
  if (img?.naturalWidth) return img.naturalWidth / img.naturalHeight;
  const k = Number(img?.getAttribute('width')) / Number(img?.getAttribute('height'));
  return Number.isFinite(k) && k > 0 ? k : 1.5;
};
/** 0 → 1 的慢起步慢收尾（quad in-out） @param {number} t */
const ease = (t) => t < 0.5 ? 2 * t * t : 1 - (2 - 2 * t) ** 2 / 2;
/** 取正的餘數 @param {number} a @param {number} m */
const mod = (a, m) => ((a % m) + m) % m;

export function initSlideshow() {
  // 只做還沒做過的（後台的段落晚到、換掉那段之後會再叫一次）
  document.querySelectorAll('#page-content .slideshow:not([data-ready])').forEach(el => {
    const root = /** @type {HTMLElement} */ (el);
    root.dataset.ready = '';
    const slides = /** @type {HTMLButtonElement[]} */ ([...root.querySelectorAll('.slide')]);
    const n = slides.length;
    if (!n) return;
    const blur = document.createElement('span');
    blur.className = 'slide-blur';
    blur.setAttribute('aria-hidden', 'true');
    blur.innerHTML = '<i></i>';   // 一層（page.css .slide-blur > i）
    const strip = document.createElement('div');   // 照片＋模糊那一層：兩側淡出、超出的切掉（page.css .slide-strip）
    strip.className = 'slide-strip';
    // 照片都放在一條軌道裡、每一幀只移這一條（2026-12-02；原本每張照片各寫一個 transform＝每一幀十幾個元素重算樣式、整塊重畫，
    // 關於頁量到每幀約 4.7ms，iPad 上很吃力；改完約 1ms）
    const track = document.createElement('div');
    track.className = 'slide-track';
    track.append(...slides);
    strip.append(track, blur);
    root.append(strip);
    // 這個輪播自己的播放／暫停（user 2026-12-23；moda 人工檢測 2.2.2：輪播要有播放／暫停鍵、是進這個輪播的第一個焦點、一直看得到）：
    // 放在照片前面＝鍵盤先到它；只停／走這一個。全站那顆（.motion-btn，reduce-motion.js）一按＝每個輪播都跟著它，之後還是可以各自再按。
    // 兩張以上才會走＝才有這顆。樣子 page.css .slide-toggle
    let paused = motionOff();
    const toggle = document.createElement('button');
    toggle.type = 'button'; toggle.className = 'slide-toggle';
    // .fs-blur＝背後的毛玻璃（這顆疊在照片上；page.css）
    toggle.innerHTML = `<span class="fs-blur" aria-hidden="true">${[0, 1, 2, 3, 4, 5].map(i => `<i style="--i:${i}"></i>`).join('')}</span><span class="icon icon-pause" aria-hidden="true"></span><span class="icon icon-play" aria-hidden="true"></span>`;
    const showPaused = () => { toggle.classList.toggle('is-paused', paused); setLabel(toggle, paused ? '播放輪播' : '暫停輪播', paused ? 'Play slideshow' : 'Pause slideshow'); };
    showPaused();
    if (n > 1) root.prepend(toggle);
    // 報讀名稱＝圖的 alt（那一段／小節的標題，cms-pages.js imgAttrs）＋第幾張
    slides.forEach((s, i) => { const a = s.querySelector('img')?.dataset; setLabel(s, `${a?.zhAlt ? `${a.zhAlt} ` : ''}第 ${i + 1} 張圖片`, `${a?.enAlt ? `${a.enAlt} ` : ''}Image ${i + 1}`); });
    const items = [...slides];   // 原本那幾張＋複製的
    /** @type {number[]} */ let w = [];   // 每張的寬
    /** @type {number[]} */ let b = [];   // 每張排在整圈的哪裡（第一張的左緣＝0）
    let box = 0, M = 0, T = 1, o = NaN, v = 0, focus = false, last = 0, raf = 0, inView = false, dragged = false;
    /** @type {{ x: number, y: number, o: number, on: boolean, t: number, vx: number } | null} */ let drag = null;
    /** @type {{ from: number, to: number, t0: number } | null} */ let glide = null;
    // 第 j 張的左緣在框的哪裡：整圈長 T、往左走了 o；左邊留 M（最寬一張＋gutter）＝走出框才繞到最後面
    const xOf = (/** @type {number} */ j) => n < 2 ? (box - w[j]) / 2 : mod(b[j] - o + M, T) - M;
    /** @type {number[]} */ const lap = [];   // 每張照片現在排在第幾圈（變了才重寫它的位置；layout 重排時清掉）
    // 軌道往左移 o（只留一圈以內的餘數）；每張照片在軌道上的位置＝b[j] 減掉它繞過的圈數 × T，只有繞到另一頭的那一下才變。兩個加起來＝xOf(j)
    const place = () => {
      if (n < 2) { items[0].style.transform = `translateX(${xOf(0)}px)`; return; }
      const turn = Math.floor(o / T);
      track.style.transform = `translateX(${T * turn - o}px)`;
      items.forEach((s, j) => { const k = Math.floor((b[j] - o + M) / T) + turn; if (k !== lap[j]) { lap[j] = k; s.style.transform = `translateX(${b[j] - T * k}px)`; } });
    };
    /** 第 j 張滑到框的正中（往近的那邊走） @param {number} j */
    const center = (j) => {
      if (n < 2 || j < 0) return;
      const to = o + mod(xOf(j) + w[j] / 2 - box / 2 + T / 2, T) - T / 2;
      if (prefersReducedMotion()) { o = to; v = 0; place(); return; }   // 速度也歸零：不然停下來前還會滑一小段
      glide = { from: o, to, t0: performance.now() };
      v = 0;   // 滑完從停著慢慢走起來
      run();
    };
    const layout = () => {
      const cs = getComputedStyle(root), gap = parseFloat(cs.columnGap) || 0, r = slides.map(ratio);
      const max = parseFloat(cs.maxHeight) || 256, H = n < 2 ? Math.min(max, root.clientWidth / r[0]) : max;
      root.style.height = `${H}px`;
      box = strip.clientWidth;
      const one = r.map(k => H * k), L = one.reduce((a, x) => a + x + gap, 0);
      M = Math.max(...one) + gap;
      const k = n < 2 ? 1 : Math.ceil((box + M) / L);   // 幾份才夠長
      while (items.length < k * n) {
        const c = /** @type {HTMLButtonElement} */ (slides[items.length % n].cloneNode(true));
        setLabel(c); c.tabIndex = -1; c.setAttribute('aria-hidden', 'true');
        track.append(c); items.push(c);
      }
      while (items.length > k * n) items.pop()?.remove();
      w = items.map((_, j) => one[j % n]);
      b = w.map((_, j) => w.slice(0, j).reduce((a, x) => a + x + gap, 0));
      T = k * L;
      lap.length = 0;   // 每張排在哪變了＝位置全部重寫（place）
      items.forEach((s, j) => { s.style.width = `${w[j]}px`; });
      if (Number.isNaN(o)) o = w[0] / 2 - box / 2;   // 一開始第一張在正中
      place();
    };
    // 迴圈：看得到才跑、停住了（v 歸零）就不排下一幀；點了、鍵盤離開、捲回畫面再叫 run
    const run = () => { if (!raf && inView && n > 1) { last = 0; raf = requestAnimationFrame(tick); } };
    const tick = (/** @type {number} */ now) => {
      raf = 0;
      if (!inView || drag?.on) return;   // 拖著＝位置交給手指（pointermove），放開再叫 run
      const dt = Math.min(0.1, (now - (last || now)) / 1000);   // 分頁切走再回來＝不一下子跳一大段
      last = now;
      if (glide) {
        const t = Math.min(1, (now - glide.t0) / (DUR.medium * 1000));
        o = glide.from + (glide.to - glide.from) * ease(t);
        if (t === 1) glide = null;
      } else {
        const goal = focus || paused ? 0 : SPEED;   // paused 一開始＝全站的（沒按過＝跟系統的減少動態）
        v += (goal - v) * Math.min(1, dt * BRAKE);
        if (!goal && Math.abs(v) < 0.05) { v = 0; return; }   // 停住了＝不用每幀重排、也不排下一幀（abs：停著時手指往回甩＝v 是負的，也要慢慢停）
        o += v * dt;
      }
      place();
      raf = requestAnimationFrame(tick);
    };
    // 快到畫面裡（前後一屏）＝整組的圖先載下來：被框切掉的圖瀏覽器當它看不到＝lazy 不載，走進框才冒出來
    const near = new IntersectionObserver((es) => {
      if (!es.some(e => e.isIntersecting)) return;
      root.querySelectorAll('img[loading="lazy"]').forEach(i => { /** @type {HTMLImageElement} */ (i).loading = 'eager'; });
      near.disconnect();
    }, { rootMargin: '100%' });
    near.observe(root);
    // 真的在畫面裡才跑（2026-12-02；原本前後一屏的也在跑＝關於頁同時跑三、四個，看得到的只有一兩個）。
    // 跑的時候軌道才自己一層（page.css .slide-track.is-live）：離開畫面就收掉，十幾個輪播常駐各一層很佔記憶體
    const io = new IntersectionObserver((es) => {
      inView = es.some(e => e.isIntersecting);
      track.classList.toggle('is-live', inView && n > 1);
      if (inView) run();
    });
    io.observe(root);
    // 視窗寬變了＝欄寬變、框高跟每張的寬重算。不用 ResizeObserver 盯框：layout 會改框的高，在它的回呼裡改自己的大小＝「ResizeObserver loop」
    window.addEventListener('resize', layout);
    const onMotion = () => { paused = motionOff(); showPaused(); run(); };   // 全站那顆按了＝跟著它
    document.addEventListener('scaid:motion', onMotion);
    toggle.addEventListener('click', () => { paused = !paused; showPaused(); run(); });
    registerPageCleanup(() => { cancelAnimationFrame(raf); near.disconnect(); io.disconnect(); window.removeEventListener('resize', layout); document.removeEventListener('scaid:motion', onMotion); });
    slides.forEach(s => s.querySelector('img')?.addEventListener('load', layout));   // 圖載好＝照它真的比例重排
    // 鍵盤聚焦才算（滑鼠點了按鈕也會聚焦，算進去的話點完移開還是停著）；Tab 到的那張滑到正中。
    // 聚焦在播放／暫停鈕上不算：不然鍵盤按了「播放」、焦點還在鈕上＝照樣停著，像是按了沒用
    root.addEventListener('focusin', e => {
      focus = e.target instanceof Element && e.target !== toggle && e.target.matches(':focus-visible');
      if (focus) center(items.indexOf(/** @type {HTMLButtonElement} */ (e.target)));
    });
    root.addEventListener('focusout', () => { focus = false; run(); });
    // 手機左右拖＝整列跟著手指走（user 2026-11-27：「about的輪播，在手機上也可以drag」）；放開＝帶著手指的速度滑出去、慢慢回到跑馬燈的速度（BRAKE）。
    // 滑鼠不算（同作品頁的放映）；上下照常捲（page.css touch-action）；拖過的那一下不算點
    strip.addEventListener('pointerdown', e => {
      dragged = false;
      if (e.pointerType !== 'mouse' && e.isPrimary && n > 1) drag = { x: e.clientX, y: e.clientY, o, on: false, t: e.timeStamp, vx: 0 };
    });
    strip.addEventListener('pointermove', e => {
      if (!drag) return;
      const dx = e.clientX - drag.x;
      if (!drag.on && Math.abs(dx) > 8 && Math.abs(dx) > Math.abs(e.clientY - drag.y)) { drag.on = true; drag.x = e.clientX; glide = null; }
      if (!drag.on) return;
      const dt = Math.max(1, e.timeStamp - drag.t), no = drag.o - (e.clientX - drag.x);
      drag.vx = 0.7 * ((no - o) / dt * 1000) + 0.3 * drag.vx;   // 手指的速度（px/s，順一下）
      drag.t = e.timeStamp; o = no; place();
    });
    const release = (/** @type {PointerEvent} */ e) => {
      if (!drag) return;
      // 停住才放手（最後一次移動超過 0.1 秒前）＝不帶速度；甩得再快也最多 3000px/s
      if (drag.on) { dragged = true; v = e.timeStamp - drag.t > 100 ? 0 : Math.max(-3000, Math.min(3000, drag.vx)); }
      drag = null;
      run();
    };
    strip.addEventListener('pointerup', release);
    strip.addEventListener('pointercancel', release);
    strip.addEventListener('click', e => {
      if (dragged) { dragged = false; return; }
      const s = e.target instanceof Element ? e.target.closest('.slide') : null;
      center(items.indexOf(/** @type {HTMLButtonElement} */ (s)));
    });
    layout();
  });
}
