/**
 * Derive a login username for an invitation.
 *
 * Email is optional on invites (username-only users log in with username +
 * temp password). The username is derived, in priority order, from an
 * explicitly provided username, then the display name, then the local part of
 * the email. Returns null when none of those yield a usable slug so the caller
 * can reject the request rather than persist a blank identity.
 */
export function deriveInvitationUsername(
  providedUsername?: string,
  displayName?: string,
  lowerEmail?: string,
): string | null {
  const fromProvided = slugify(providedUsername);
  if (fromProvided) return fromProvided;

  const fromDisplay = slugify(displayName);
  if (fromDisplay) return fromDisplay;

  const localPart = lowerEmail?.split('@')[0];
  const fromEmail = slugify(localPart);
  if (fromEmail) return fromEmail;

  return null;
}

function slugify(value?: string): string | null {
  if (!value) return null;
  const slug = value
    .toLowerCase()
    .replace(/[^a-z0-9._-]+/g, '.')
    .replace(/^[.]+|[.]+$/g, '');
  return slug.length > 0 ? slug : null;
}
