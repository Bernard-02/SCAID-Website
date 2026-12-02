/** @type {import('tailwindcss').Config} */
// 所有數值都是 var(--*)，單一來源在 css/variables.css。Tailwind 本身就是手機優先（md: 以上才是桌面）
const LP = '(orientation: landscape) and (max-height: 500px) and (hover: none)';   // 橫向手機（下面 screens）
module.exports = {
  content: [
    "./*.html",
    "./pages/**/*.html",
    "./js/**/*.js",
  ],
  // 字級 utility 全自定義（值見 variables.css）；safelist 保證 4 階一律生成（JS 動態組 class 也有效）
  safelist: ['text-xs', 'text-s', 'text-md', 'text-lg'],
  theme: {
    extend: {
      // 斷點都在這裡取名，CSS 用 @media screen(名字)（JS 的 matchMedia 照抄同一串）。兩種：版型（幾欄、怎麼排）看 md／upright，大小（字級、間距、logo、底列）看 desk／phone。
      // 橫向手機（lp；user 2026-12-02）＝橫拿、高 ≤ 500（同 SCCD）、沒有滑鼠（PC 的視窗拉矮不算）：版型照寬的排（12 欄、內文置中），大小照直式手機。
      // 不能只看寬度：iPhone 橫拿，Safari 把版面縮進瀏海以內＝寬只剩 720～750、不到 768（原本同樣是手機橫拿，有的走 12 欄＋桌面的字、有的走 4 欄＋很大的 logo）
      screens: {
        'md': { raw: `(min-width: 768px), ${LP}` },                                                  // 版型：寬的（12 欄）＝≥768 或橫向手機
        'desk': { raw: '(min-width: 768px) and (min-height: 501px), (min-width: 768px) and (hover: hover)' },   // ≥768 而且不是橫向手機（PC、iPad 直橫）：桌面的字級、間距。要寫在 pc 前面（pc 的 utility 排後面才蓋得過）
        'pc': { raw: '(min-width: 768px) and (hover: hover)' },                                      // ≥768 且有滑鼠（hover）＝PC：內文靠左（col 2–7）、右圖 4 欄；寬的版型沒有滑鼠（iPad）＝內文置中、右圖 3 欄（user 2026-12-02；11-23～12-02 iPad 收成右下角那顆鈕）。右圖出不出看 md（object.js）
        'upright': { raw: '(max-width: 767px) and (min-height: 501px), (max-width: 767px) and (orientation: portrait), (max-width: 767px) and (hover: hover)' },   // 版型：直式手機（4 欄）＝md 的相反
        'phone': { raw: `(max-width: 767px), ${LP}` },                                               // 大小：手機的（直式＋橫向）＝desk 的相反
        'lp': { raw: LP },                                                                           // 只有橫向手機
      },

      // 介面色：前景／背景（跟深色模式反過來）＋淺灰（網站本身是彩色的，user 2026-11-19）
      colors: {
        'light-gray': 'var(--light-gray)',
        'theme-fg': 'var(--theme-fg)',
        'theme-bg': 'var(--theme-bg)',
      },

      // 英文走 JetBrains Mono、中文字落到 Glow Sans TC Compressed（自架切片，fonts/glow-sans-tc-compressed/）；全站一個堆疊，不分中英元件
      fontFamily: {
        'sans': ['var(--font-latin)', 'Glow Sans TC Compressed', 'monospace'],   // --font-latin：中文版＝英數下移對齊中文字底的那份、英文版＝原本的 JetBrains Mono（variables.css）
      },

      // 4 階字級：[字級, 行距] tuple → .text-* 自帶該階 line-height（xl 以上 user 2026-11-21 先刪，要用再開）
      fontSize: {
        'lg':  ['var(--font-size-lg)',  'var(--line-height-lg)'],
        'md':  ['var(--font-size-md)',  'var(--line-height-md)'],
        's':   ['var(--font-size-s)',   'var(--line-height-s)'],
        'xs':  ['var(--font-size-xs)',  'var(--line-height-xs)'],
      },

      fontWeight: {
        'regular': 'var(--font-weight-regular)',
        'medium': 'var(--font-weight-medium)',
        'bold': 'var(--font-weight-bold)',
      },

      lineHeight: {
        'base': 'var(--line-height-base)',
      },

      spacing: {
        'xs': 'var(--spacing-xs)',
        'sm': 'var(--spacing-sm)',
        'md': 'var(--spacing-md)',
        'lg': 'var(--spacing-lg)',
        'xl': 'var(--spacing-xl)',
        '2xl': 'var(--spacing-2xl)',
        '3xl': 'var(--spacing-3xl)',
        'gutter': 'var(--spacing-gutter)',
        'container-padding': 'var(--container-padding)',
      },

      gap: {
        'gutter': 'var(--spacing-gutter)',
      },
    },
  },
  plugins: [],
}
