/**
 * Derive a login username for an invitation.
 *
 * The username is derived, in priority order, from an explicitly provided
 * username, then the display name, then the local part of the required email.
 * Returns null when none of those yield a usable slug.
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
    .replace(/^[.]+|[.]+$/g, '')
    // user_invitations_v2.username is varchar(100). Display names may be 255
    // characters, so bound derived values before persistence rather than
    // surfacing a raw database-width error.
    .slice(0, 100)
    .replace(/[.]+$/g, '');
  return slug.length > 0 ? slug : null;
}
