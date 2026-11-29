import { afterEach, describe, expect, it, vi } from 'vitest';
import { setTelegramVerticalSwipesEnabled, showTelegramBackButton } from './telegram';

describe('showTelegramBackButton', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('registers the dialog handler and removes it when the dialog closes', () => {
    const button = { show: vi.fn(), hide: vi.fn(), onClick: vi.fn(), offClick: vi.fn() };
    const close = vi.fn();
    vi.stubGlobal('window', { Telegram: { WebApp: { BackButton: button } } });

    const cleanup = showTelegramBackButton(close);
    expect(button.onClick).toHaveBeenCalledWith(close);
    expect(button.show).toHaveBeenCalledOnce();
    cleanup?.();
    expect(button.offClick).toHaveBeenCalledWith(close);
    expect(button.hide).toHaveBeenCalledOnce();
  });
});

describe('setTelegramVerticalSwipesEnabled', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('disables and enables Telegram vertical swipes when supported', () => {
    const disableVerticalSwipes = vi.fn();
    const enableVerticalSwipes = vi.fn();
    vi.stubGlobal('window', {
      Telegram: {
        WebApp: {
          disableVerticalSwipes,
          enableVerticalSwipes
        }
      }
    });

    setTelegramVerticalSwipesEnabled(false);
    setTelegramVerticalSwipesEnabled(true);

    expect(disableVerticalSwipes).toHaveBeenCalledOnce();
    expect(enableVerticalSwipes).toHaveBeenCalledOnce();
  });

  it('does not throw outside Telegram', () => {
    vi.stubGlobal('window', {});

    expect(() => setTelegramVerticalSwipesEnabled(false)).not.toThrow();
  });
});
