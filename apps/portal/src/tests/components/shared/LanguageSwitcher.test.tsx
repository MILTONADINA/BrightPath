import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';

const h = vi.hoisted(() => ({ language: 'en', activateLanguage: vi.fn() }));

vi.mock('react-i18next', () => ({ useTranslation: () => ({ i18n: { language: h.language } }) }));
vi.mock('@/i18n/config', () => ({ activateLanguage: (code: string) => h.activateLanguage(code) }));

import { LanguageSwitcher } from '@/components/shared/LanguageSwitcher';

describe('LanguageSwitcher', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    h.language = 'en';
    h.activateLanguage.mockResolvedValue(undefined);
  });

  it('names the active language on the trigger', () => {
    h.language = 'sw';
    render(<LanguageSwitcher />);
    expect(screen.getByRole('button', { name: /Kiswahili/ })).toBeInTheDocument();
  });

  it('falls back to English for an unsupported active language', () => {
    h.language = 'de';
    render(<LanguageSwitcher />);
    expect(screen.getByRole('button', { name: /English/ })).toBeInTheDocument();
  });

  it('lists the four supported languages and activates the one chosen', async () => {
    render(<LanguageSwitcher />);
    fireEvent.click(screen.getByRole('button', { name: /English/ }));
    const items = await screen.findAllByRole('menuitem');
    expect(items.map((i) => i.textContent)).toEqual([
      expect.stringContaining('English'),
      expect.stringContaining('Kiswahili'),
      expect.stringContaining('Français'),
      expect.stringContaining('العربية'),
    ]);
    expect(items[0]).toHaveTextContent('✓');
    expect(items[2]).not.toHaveTextContent('✓');
    fireEvent.click(items[2]);
    expect(h.activateLanguage).toHaveBeenCalledWith('fr');
  });
});
