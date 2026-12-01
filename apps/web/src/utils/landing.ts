/** 与 AppLayout 一致的移动端断点：≤992px 视为窄屏（手机/平板）。 */
export const MOBILE_BREAKPOINT = '(max-width: 992px)';

export function isMobileViewport(): boolean {
  return typeof window !== 'undefined' && window.matchMedia(MOBILE_BREAKPOINT).matches;
}

/** 登录后 / 根路径的默认落地页：移动端进入快捷录入，桌面端进入数据看板。 */
export function defaultLandingPath(): string {
  return isMobileViewport() ? '/quick-entry' : '/dashboard';
}
