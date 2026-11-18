import { useMutation, useQuery } from "@tanstack/react-query";
import { backendApi } from "@/lib/api/backendApi";
import {
  GENERIC_ACCEPT_FAILURE_MESSAGE,
  GENERIC_INVALID_INVITATION_MESSAGE,
} from "../acceptInvitationViews.helpers";

/**
 * Feature 96 (FR-009, US-96.3, O-96-3): the accept screen talks to the backend
 * only through `backendApi` (same-origin `/api` BFF in production) and only
 * with the token in the request BODY. The preview answer is the masked shape:
 * a pending invitation reveals role label, school name and a masked address;
 * every other cause is the single generic `{ valid: false }`.
 */

export type InvitationPreview =
  | {
      valid: true;
      role: string;
      schoolName: string | null;
      maskedEmail: string | null;
    }
  | { valid: false };

interface PreviewWire {
  valid?: unknown;
  role?: unknown;
  school_name?: unknown;
  masked_email?: unknown;
}

interface AcceptWire {
  success?: unknown;
  error?: unknown;
}

/** Raised for every refused acceptance; carries only a generic message. */
export class InvitationAcceptFailure extends Error {
  constructor(message: string = GENERIC_INVALID_INVITATION_MESSAGE) {
    super(message);
    this.name = "InvitationAcceptFailure";
  }
}

function httpStatusOf(error: unknown): number | undefined {
  if (typeof error !== "object" || error === null) return undefined;
  return (error as { response?: { status?: number } }).response?.status;
}

function optionalString(value: unknown): string | null {
  return typeof value === "string" && value.length > 0 ? value : null;
}

/**
 * Map the wire answer through an explicit allowlist. Nothing else (for example
 * an expiry, a status, a username or a full address) is ever kept.
 */
export function toInvitationPreview(data: PreviewWire | null | undefined): InvitationPreview {
  if (!data || data.valid !== true || typeof data.role !== "string" || !data.role) {
    return { valid: false };
  }
  return {
    valid: true,
    role: data.role,
    schoolName: optionalString(data.school_name),
    maskedEmail: optionalString(data.masked_email),
  };
}

export async function previewInvitation(token: string): Promise<InvitationPreview> {
  try {
    const { data } = await backendApi.post<PreviewWire>(
      "/onboarding/invitation/preview",
      { token },
    );
    return toInvitationPreview(data);
  } catch (error) {
    // A malformed token is just another invalid link. Rate limiting, network
    // and server failures are not invalid-link causes and surface as a
    // retryable connection error instead.
    if (httpStatusOf(error) === 400) return { valid: false };
    throw error;
  }
}

/**
 * Accept with the token in the body. The backend answers 200 with
 * `{ success, error }` (it branches on the body, not the status) and the same
 * generic message for every invalid cause; that text is server-owned.
 */
export async function acceptInvitationToken(token: string): Promise<void> {
  let data: AcceptWire | undefined;
  try {
    ({ data } = await backendApi.post<AcceptWire>(
      "/onboarding/invitation/accept",
      { invitationToken: token },
    ));
  } catch (error) {
    if (httpStatusOf(error) === 400) throw new InvitationAcceptFailure();
    throw new InvitationAcceptFailure(GENERIC_ACCEPT_FAILURE_MESSAGE);
  }
  if (data?.success === true) return;
  throw new InvitationAcceptFailure(
    typeof data?.error === "string" && data.error
      ? data.error
      : GENERIC_INVALID_INVITATION_MESSAGE,
  );
}

/**
 * The token is a bearer secret: the query never retries (each retry spends
 * rate budget and an invalid answer is final), is never refetched on focus,
 * and is dropped from the in-memory cache as soon as the page unmounts.
 */
export function useInvitationPreview(token: string | null) {
  return useQuery({
    queryKey: ["invitation-preview", token],
    queryFn: () => previewInvitation(token as string),
    enabled: !!token,
    retry: false,
    gcTime: 0,
    staleTime: Infinity,
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
  });
}

export function useAcceptInvitationToken() {
  return useMutation({
    mutationFn: (token: string) => acceptInvitationToken(token),
    retry: false,
  });
}
