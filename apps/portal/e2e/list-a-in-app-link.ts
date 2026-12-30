import { expect, type Locator, type Page } from '@playwright/test';
import { completeStepUp, stepUpDialog } from './list-a-step-up';
import type { AuthPrincipal } from './auth-principals';

/**
 * Owner ruling O10 (email off): staff hand one-time links over in person, so a
 * journey takes the link from the screen that shows it to the staff member, the
 * way the staff member would, and not from a mail sink or the backend's capture
 * file (INV-SEC-218, INV-SEC-220, INV-SEC-221). The link is a bearer secret:
 * nothing here logs it, throws with it or returns more than the portal-relative
 * form the journey opens in the invitee's own browser.
 */

/** `/path#fragment` of a link shown by the portal; the origin is dropped on purpose (the journey opens it on the portal under test). */
export function portalRelativeLink(link: string): string {
  const url = new URL(link);
  return `${url.pathname}${url.hash}`;
}

/** Reads the one-time link out of the read-only field of the link panel whose label is `label`. */
export async function readInAppLink(
  page: Page,
  label: 'Invitation link' | 'Reset link',
): Promise<string> {
  const field = page.getByLabel(label);
  await expect(field, `the ${label.toLowerCase()} is shown to the staff member`).toBeVisible({ timeout: 15_000 });
  const value = await field.inputValue();
  expect(value, `the ${label.toLowerCase()} carries its token in the fragment`).toMatch(/^https:\/\/[^/#?]+\/[^#?]*#\S+$/);
  return portalRelativeLink(value);
}

/**
 * The server asks for the ROLE_GRANT step-up only when the session holds no live elevation for it. Answers the dialog
 * when it opens and otherwise waits for the screen's answer (`answered`); the backend decides either way.
 */
export async function answerStepUpIfAsked(
  page: Page,
  principal: AuthPrincipal,
  purposeLabel: string,
  answered: Locator,
): Promise<void> {
  const dialog = stepUpDialog(page);
  await expect(dialog.or(answered).first()).toBeVisible({ timeout: 15_000 });
  if (await dialog.isVisible()) await completeStepUp(page, principal, purposeLabel);
}
