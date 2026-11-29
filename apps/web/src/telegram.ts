type TelegramWebApp = {
  initData: string;
  viewportHeight?: number;
  viewportStableHeight?: number;
  BackButton?: {
    show: () => void;
    hide: () => void;
    onClick: (callback: () => void) => void;
    offClick: (callback: () => void) => void;
  };
  onEvent?: (eventType: 'viewportChanged', eventHandler: () => void) => void;
  offEvent?: (eventType: 'viewportChanged', eventHandler: () => void) => void;
  disableVerticalSwipes?: () => void;
  enableVerticalSwipes?: () => void;
  ready: () => void;
  expand: () => void;
};

declare global {
  interface Window {
    Telegram?: {
      WebApp: TelegramWebApp;
    };
  }
}

export function initTelegramApp() {
  window.Telegram?.WebApp.ready();
  window.Telegram?.WebApp.expand();
}

export function showTelegramBackButton(onBack: () => void) {
  const button = window.Telegram?.WebApp.BackButton;
  if (!button) return;
  button.onClick(onBack);
  button.show();
  return () => {
    button.offClick(onBack);
    button.hide();
  };
}

export function setTelegramVerticalSwipesEnabled(enabled: boolean) {
  if (enabled) {
    window.Telegram?.WebApp.enableVerticalSwipes?.();
    return;
  }

  window.Telegram?.WebApp.disableVerticalSwipes?.();
}

export function getAuthHeaders(): Record<string, string> {
  const initData = window.Telegram?.WebApp.initData;
  if (initData) {
    return { 'x-telegram-init-data': initData };
  }

  return {
    'x-dev-telegram-id': localStorage.getItem('devTelegramId') ?? '1001',
    'x-dev-first-name': 'Dev',
    'x-dev-username': 'dev_user'
  };
}
