import { useCallback, useRef, type RefObject } from 'react';

export const TARGET_SX = { minHeight: 48, minWidth: 48 } as const;

/** Radio/checkbox controls padded to a 48 px hit area. */
export const CONTROL_SX = { '& .MuiRadio-root, & .MuiCheckbox-root': { p: 1.5 } } as const;

/**
 * Focus restoration after a dialog closes: back to the control that opened
 * it, or to a fallback (usually the page heading) when that control is gone.
 */
export function useFocusReturn(fallback: RefObject<HTMLElement | null>) {
  const trigger = useRef<HTMLElement | null>(null);
  const remember = useCallback(() => {
    trigger.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
  }, []);
  const restore = useCallback(() => {
    window.setTimeout(() => {
      const t = trigger.current;
      if (t && t.isConnected && !t.hasAttribute('disabled')) t.focus();
      else fallback.current?.focus();
    }, 0);
  }, [fallback]);
  return { remember, restore };
}

export function formatDate(iso: string | null | undefined): string {
  if (!iso) return 'not available';
  const t = Date.parse(iso);
  if (Number.isNaN(t)) return 'not available';
  return new Date(t).toLocaleDateString(undefined, { year: 'numeric', month: 'long', day: 'numeric' });
}

export function isUuid(v: string | undefined): v is string {
  return !!v && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(v);
}
