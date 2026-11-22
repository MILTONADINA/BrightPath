import { expect, type Page } from '@playwright/test';
import { credentialsOf } from './auth.fixture';
import type { AuthPrincipal } from './auth-principals';
import { freshTotp, wrongTotp } from './totp';

/**
 * The portal step-up dialog (components/web-session/StepUpDialog.tsx): current
 * password plus a fresh TOTP code for exactly one purpose. Only the server's
 * 200 elevates; this helper never bypasses the dialog.
 */
export const stepUpDialog = (page: Page) => page.getByRole('dialog', { name: 'Confirm it is you' });

/**
 * Completes the open step-up dialog for `principal`. With `refuseFirst` it
 * first submits a well-formed wrong code and asserts the server refusal, so a
 * passing journey proves the elevation is checked, not assumed.
 */
export async function completeStepUp(
  page: Page,
  principal: AuthPrincipal,
  purposeLabel: string,
  { refuseFirst = false }: { refuseFirst?: boolean } = {}
) {
  const { password, totpSecret } = credentialsOf(principal);
  if (!totpSecret) throw new Error(`${principal} has no enrolled TOTP factor in the local accounts file.`);
  const dialog = stepUpDialog(page);
  await expect(dialog).toBeVisible({ timeout: 15_000 });
  await expect(dialog.getByText(`Action: ${purposeLabel}`)).toBeVisible();
  await dialog.getByLabel('Current password').fill(password);
  if (refuseFirst) {
    await dialog.getByLabel('Authenticator code').fill(wrongTotp(totpSecret));
    await dialog.getByRole('button', { name: 'Confirm' }).click();
    await expect(dialog.getByRole('alert')).toHaveText(
      'Your password or authenticator code could not be verified.',
      { timeout: 15_000 }
    );
    await dialog.getByLabel('Current password').fill(password);
  }
  await dialog.getByLabel('Authenticator code').fill(await freshTotp(totpSecret));
  await dialog.getByRole('button', { name: 'Confirm' }).click();
  await expect(dialog).toBeHidden({ timeout: 15_000 });
}
