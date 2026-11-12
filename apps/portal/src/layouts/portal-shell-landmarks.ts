/**
 * Feature 40 Screen Requirements / FR-001: every enabled portal page has a
 * skip link that reaches the main landmark, exactly one main landmark and
 * exactly one h1. Pure DOM check used by the row tests and the e2e audit;
 * it reports every defect at once so a reviewer sees them together.
 */

export type ShellLandmarkDefect =
  | 'SKIP_LINK_MISSING'
  | 'SKIP_TARGET_MISSING'
  | 'SKIP_TARGET_NOT_MAIN'
  | 'MAIN_MISSING'
  | 'MAIN_DUPLICATED'
  | 'H1_MISSING'
  | 'H1_DUPLICATED';

/** The id the shell's skip link targets (SkipToContent default, DashboardLayout main). */
export const SHELL_MAIN_ID = 'main-content';

function isHidden(el: Element): boolean {
  for (let n: Element | null = el; n; n = n.parentElement) {
    if (n.hasAttribute('hidden') || n.getAttribute('aria-hidden') === 'true') return true;
  }
  return false;
}

export function auditShellLandmarks(root: ParentNode): ShellLandmarkDefect[] {
  const defects: ShellLandmarkDefect[] = [];
  const doc = (root as Node).ownerDocument ?? (root as Document);

  const mains = Array.from(root.querySelectorAll('main, [role="main"]')).filter((m) => !isHidden(m));
  if (mains.length === 0) defects.push('MAIN_MISSING');
  if (mains.length > 1) defects.push('MAIN_DUPLICATED');

  const skip = Array.from(root.querySelectorAll<HTMLAnchorElement>('a[href^="#"]')).find((a) =>
    /skip/i.test(a.textContent ?? ''),
  );
  if (!skip) {
    defects.push('SKIP_LINK_MISSING');
  } else {
    const id = decodeURIComponent((skip.getAttribute('href') ?? '').slice(1));
    const target = id ? doc.getElementById(id) : null;
    if (!target) defects.push('SKIP_TARGET_MISSING');
    else if (!mains.includes(target)) defects.push('SKIP_TARGET_NOT_MAIN');
  }

  const h1s = Array.from(root.querySelectorAll('h1, [role="heading"][aria-level="1"]')).filter((h) => !isHidden(h));
  if (h1s.length === 0) defects.push('H1_MISSING');
  if (h1s.length > 1) defects.push('H1_DUPLICATED');

  return defects;
}
