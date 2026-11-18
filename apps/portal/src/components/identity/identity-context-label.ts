/** Readable labels for server-returned contexts (FR-015, FR-007). */
import type { IdentityContext } from "@/lib/api/identity/identity-api-types";
import { IDENTITY_COPY } from "./identity-copy";

/**
 * The server display name when it sends one; otherwise a neutral label plus a
 * short reference (the context DTO carries ids only today).
 */
export function identityContextLabel(context: IdentityContext): {
  title: string;
  reference: string | null;
} {
  if (context.display_name && context.display_name.trim() !== "") {
    return { title: context.display_name, reference: null };
  }
  if (context.organization_id === null) {
    return { title: IDENTITY_COPY.context.tenantWide, reference: null };
  }
  return { title: IDENTITY_COPY.context.unnamedSchool, reference: context.organization_id.slice(-8) };
}

/** One-line text form of the label. */
export function identityContextText(context: IdentityContext): string {
  const { title, reference } = identityContextLabel(context);
  return reference ? `${title} (${IDENTITY_COPY.context.referencePrefix} ${reference})` : title;
}
