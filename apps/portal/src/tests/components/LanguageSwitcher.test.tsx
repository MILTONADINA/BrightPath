import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, within } from '@testing-library/react';

const lang = vi.hoisted(() => ({ current: 'en', activateLanguage: vi.fn() }));

vi.mock('react-i18next', () => ({
  useTranslation: () => ({ i18n: { language: lang.current }, t: (key: string) => key }),
}));
vi.mock('@/i18n/config', () => ({ activateLanguage: lang.activateLanguage }));
vi.mock('@/lib/production-logger', () => ({ prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() } }));

import { LanguageSwitcher } from '@/components/LanguageSwitcher';

beforeEach(() => {
  lang.current = 'en';
  lang.activateLanguage.mockReset().mockResolvedValue(undefined);
});

describe('LanguageSwitcher', () => {
  it('labels the trigger with the active language', () => {
    lang.current = 'sw';
    render(<LanguageSwitcher />);
    expect(screen.getByRole('button', { name: /Kiswahili/ })).toBeInTheDocument();
  });

  it('falls back to English for an unlisted active language', () => {
    lang.current = 'pt';
    render(<LanguageSwitcher />);
    expect(screen.getByRole('button', { name: /English/ })).toBeInTheDocument();
  });

  it('activates the chosen language from the menu', async () => {
    render(<LanguageSwitcher />);
    fireEvent.click(screen.getByRole('button', { name: /English/ }));
    const menu = await screen.findByRole('menu');
    fireEvent.click(within(menu).getByRole('menuitem', { name: /Français/ }));
    expect(lang.activateLanguage).toHaveBeenCalledWith('fr');
  });
});
