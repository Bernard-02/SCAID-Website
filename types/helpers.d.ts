/**
 * SCAIDHelpers 的型別定義
 * 這是 ambient（全域）module，不能有 export/import
 */

interface SCAIDHelpersAPI {
  // 站台路徑（子路徑部署安全）
  siteBase: string;
  sitePath(path: string): string;

  // 輸入判斷（版型看 tailwind screens 的名字，不在這裡）
  canHover(): boolean;
}

declare var SCAIDHelpers: SCAIDHelpersAPI;

interface Window {
  SCAIDHelpers: SCAIDHelpersAPI;
}
