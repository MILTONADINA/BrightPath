/**
 * G5.6 helpers: shared axe + keyboard + focus assertions for the enabled V1
 * screens. Automated checks only; they never replace the manual screen-reader,
 * scaling, RTL and reduced-motion passes recorded in V1_PREFLIGHT_EVIDENCE.md.
 */
import { expect } from 'vitest';
import userEvent from '@testing-library/user-event';
import { toHaveNoViolations } from 'jest-axe';
import { axe } from './axe-helper';

expect.extend(toHaveNoViolations);

/** WCAG 2.x A/AA rules only (axe default includes best-practice rules). */
const WCAG_AA_TAGS = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'];

export async function expectNoWcagViolations(container: HTMLElement): Promise<void> {
  const results = await axe(container, { runOnly: { type: 'tag', values: WCAG_AA_TAGS } });
  expect(results).toHaveNoViolations();
}

/** Tab from the document start until `target` is focused (reachable by keyboard). */
export async function expectReachableByTab(target: HTMLElement, maxTabs = 25): Promise<void> {
  const user = userEvent.setup();
  for (let i = 0; i < maxTabs; i += 1) {
    await user.tab();
    if (document.activeElement === target) return;
  }
  throw new Error('element was not reached by keyboard Tab within ' + maxTabs + ' stops');
}

/** A focused control must not have its outline removed (WCAG 2.4.7 / 2.4.11). */
export function expectFocusNotSuppressed(target: HTMLElement): void {
  target.focus();
  expect(document.activeElement).toBe(target);
  const style = window.getComputedStyle(target);
  const outlineRemoved = style.outlineStyle === 'none' && style.boxShadow === 'none' && style.outlineWidth === '0px';
  expect(outlineRemoved, 'focused control has no visible focus indicator').toBe(false);
}
