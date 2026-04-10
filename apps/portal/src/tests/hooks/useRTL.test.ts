import { describe, it, expect, vi, beforeEach } from 'vitest';
import { renderHook } from '@testing-library/react';

const mockI18n = { language: 'en' };

vi.mock('react-i18next', () => ({
  useTranslation: () => ({ i18n: mockI18n }),
}));

import { useRTL } from '@/hooks/useRTL';

describe('useRTL — LTR language (en)', () => {
  beforeEach(() => {
    mockI18n.language = 'en';
    document.documentElement.removeAttribute('dir');
    document.documentElement.removeAttribute('lang');
    document.documentElement.classList.remove('rtl');
  });

  it('returns isRTL=false for English', () => {
    const { result } = renderHook(() => useRTL());
    expect(result.current.isRTL).toBe(false);
  });

  it('returns language=en', () => {
    const { result } = renderHook(() => useRTL());
    expect(result.current.language).toBe('en');
  });

  it('sets dir=ltr on document.documentElement', () => {
    renderHook(() => useRTL());
    expect(document.documentElement.getAttribute('dir')).toBe('ltr');
  });

  it('sets lang=en on document.documentElement', () => {
    renderHook(() => useRTL());
    expect(document.documentElement.getAttribute('lang')).toBe('en');
  });

  it('does not add rtl class for LTR language', () => {
    renderHook(() => useRTL());
    expect(document.documentElement.classList.contains('rtl')).toBe(false);
  });
});

describe('useRTL — RTL language (ar)', () => {
  beforeEach(() => {
    mockI18n.language = 'ar';
    document.documentElement.removeAttribute('dir');
    document.documentElement.removeAttribute('lang');
    document.documentElement.classList.remove('rtl');
  });

  it('returns isRTL=true for Arabic', () => {
    const { result } = renderHook(() => useRTL());
    expect(result.current.isRTL).toBe(true);
  });

  it('returns language=ar', () => {
    const { result } = renderHook(() => useRTL());
    expect(result.current.language).toBe('ar');
  });

  it('sets dir=rtl on document.documentElement', () => {
    renderHook(() => useRTL());
    expect(document.documentElement.getAttribute('dir')).toBe('rtl');
  });

  it('sets lang=ar on document.documentElement', () => {
    renderHook(() => useRTL());
    expect(document.documentElement.getAttribute('lang')).toBe('ar');
  });

  it('adds rtl class for RTL language', () => {
    renderHook(() => useRTL());
    expect(document.documentElement.classList.contains('rtl')).toBe(true);
  });
});

describe('useRTL — all RTL languages', () => {
  const RTL_LANGUAGES = ['ar', 'he', 'fa', 'ur'];

  RTL_LANGUAGES.forEach((lang) => {
    it(`isRTL=true for language "${lang}"`, () => {
      mockI18n.language = lang;
      document.documentElement.classList.remove('rtl');
      const { result } = renderHook(() => useRTL());
      expect(result.current.isRTL).toBe(true);
    });
  });
});

describe('useRTL — LTR languages', () => {
  const LTR_LANGUAGES = ['en', 'fr', 'sw', 'ha', 'yo', 'am'];

  LTR_LANGUAGES.forEach((lang) => {
    it(`isRTL=false for language "${lang}"`, () => {
      mockI18n.language = lang;
      document.documentElement.classList.remove('rtl');
      const { result } = renderHook(() => useRTL());
      expect(result.current.isRTL).toBe(false);
    });
  });
});

describe('useRTL — removes rtl class when switching from RTL to LTR', () => {
  it('removes rtl class when language changes from ar to en', () => {
    mockI18n.language = 'ar';
    document.documentElement.classList.add('rtl');

    const { rerender } = renderHook(() => useRTL());
    expect(document.documentElement.classList.contains('rtl')).toBe(true);

    mockI18n.language = 'en';
    rerender();
    expect(document.documentElement.classList.contains('rtl')).toBe(false);
  });
});
