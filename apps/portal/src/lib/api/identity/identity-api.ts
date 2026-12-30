/**
 * Feature 21 typed client over the NestJS backend (FR-007, FR-006).
 *
 * - Every call goes through `backendApi`; nothing here touches Supabase.
 * - Nothing is queued, cached, persisted or replayed. A lost response is
 *   retried online by the caller under the SAME intent id (FR-003, FR-006).
 * - Each mutation sends its intent id both as the body `intent_id` and as the
 *   `Idempotency-Key` header (cross-spec API conventions).
 * - Each call sends its own `X-Request-Id` so the support reference shown in
 *   an error state exists even when a guard refuses before the server echoes
 *   one (the backend honours an inbound id, logging.interceptor.ts).
 */
import { backendApi } from "@/lib/api/backendApi";
import { assertWithinMaterializationLimit } from "@/lib/api/pagination";
import { withStepUp } from "@/lib/web-session/step-up-broker";
import type {
  IdentityContactChange,
  IdentityContactChangeBody,
  IdentityContactChangeCurrent,
  IdentityContactChangeProveNewBody,
  IdentityContactChangeProveOldBody,
  IdentityContext,
  IdentityContextList,
  IdentityContextSelectBody,
  IdentityInvitationAcceptBody,
  IdentityInvitationIssueBody,
  IdentityInvitationIssued,
  IdentityInvitationRevokeBody,
  IdentityLearnerRelationship,
  IdentityLearnerRelationshipPage,
  IdentityRelationshipEstablishBody,
  IdentityRelationshipListQuery,
  IdentityRelationshipRevokeBody,
  IdentityRelationshipTransitionBody,
  IdentitySelfViewLearner,
  IdentitySelfViewPage,
} from "./identity-api-types";

/** Carries the original transport error plus the request id this client sent. */
export class IdentityApiError extends Error {
  readonly requestId: string;
  readonly original: unknown;

  constructor(original: unknown, requestId: string) {
    super("Identity request failed");
    this.name = "IdentityApiError";
    this.original = original;
    this.requestId = requestId;
  }
}

/** A fresh client intent id (UUID v4) for one user intent. */
export function newIdentityIntentId(): string {
  return crypto.randomUUID();
}

/** The shared transport wrapper, for the sibling client files of this feature. */
export { call as identityCall };

function requestHeaders(requestId: string, intentId?: string) {
  const headers: Record<string, string> = { "X-Request-Id": requestId };
  if (intentId) headers["Idempotency-Key"] = intentId;
  return headers;
}

async function call<T>(
  run: (headers: Record<string, string>) => Promise<{ data: T }>,
  intentId?: string,
): Promise<T> {
  const requestId = crypto.randomUUID();
  try {
    const response = await run(requestHeaders(requestId, intentId));
    return response.data;
  } catch (error: unknown) {
    throw new IdentityApiError(error, requestId);
  }
}

export function issueIdentityInvitation(
  body: IdentityInvitationIssueBody,
): Promise<IdentityInvitationIssued> {
  return call(
    (headers) =>
      // FR-025: the backend maps issue to the ROLE_GRANT elevation purpose
      // (elevation-purpose-routes.ts); the broker opens the step-up dialog on
      // AUTH.ELEVATION.REQUIRED and retries once under the same intent.
      withStepUp("ROLE_GRANT", () =>
        backendApi.post<IdentityInvitationIssued>("/identity/invitations", body, { headers }),
      ),
    body.intent_id,
  );
}

export function acceptIdentityInvitation(body: IdentityInvitationAcceptBody): Promise<unknown> {
  return call(
    (headers) => backendApi.post<unknown>("/identity/invitations/accept", body, { headers }),
    body.intent_id,
  );
}

export function revokeIdentityInvitation(
  invitationId: string,
  body: IdentityInvitationRevokeBody,
): Promise<IdentityInvitationIssued> {
  return call(
    (headers) =>
      withStepUp("ROLE_GRANT", () =>
        backendApi.post<IdentityInvitationIssued>(
          `/identity/invitations/${encodeURIComponent(invitationId)}/revoke`,
          body,
          { headers },
        ),
      ),
    body.intent_id,
  );
}

/** One page of contexts; `cursor` is the previous page's `next_cursor`. */
export function listIdentityContexts(query: { cursor?: string } = {}): Promise<IdentityContextList> {
  return call((headers) =>
    backendApi.get<IdentityContextList>("/identity/contexts", {
      headers,
      ...(query.cursor ? { params: { cursor: query.cursor } } : {}),
    }),
  );
}

export function selectIdentityContext(body: IdentityContextSelectBody): Promise<IdentityContext> {
  return call(
    (headers) => backendApi.post<IdentityContext>("/identity/contexts/select", body, { headers }),
    body.intent_id,
  );
}

/** US-21.4: open one contact change; a lost answer retries the SAME intent. */
export function requestIdentityContactChange(
  body: IdentityContactChangeBody,
): Promise<IdentityContactChange> {
  return call(
    (headers) =>
      backendApi.post<IdentityContactChange>("/identity/contact-changes", body, {
        headers,
      }),
    body.intent_id,
  );
}

/** The caller's one open change, or null. Read fresh; never cached offline. */
export function getCurrentIdentityContactChange(): Promise<IdentityContactChangeCurrent> {
  return call((headers) =>
    backendApi.get<IdentityContactChangeCurrent>("/identity/contact-changes/current", {
      headers,
    }),
  );
}

function contactChangePath(changeId: string, step: string): string {
  return `/identity/contact-changes/${encodeURIComponent(changeId)}/${step}`;
}

export function proveOldIdentityContact(
  changeId: string,
  body: IdentityContactChangeProveOldBody,
  intentId: string,
): Promise<IdentityContactChange> {
  return call(
    (headers) =>
      backendApi.post<IdentityContactChange>(contactChangePath(changeId, "prove-old"), body, {
        headers,
      }),
    intentId,
  );
}

export function proveNewIdentityContact(
  changeId: string,
  body: IdentityContactChangeProveNewBody,
  intentId: string,
): Promise<IdentityContactChange> {
  return call(
    (headers) =>
      backendApi.post<IdentityContactChange>(contactChangePath(changeId, "prove-new"), body, {
        headers,
      }),
    intentId,
  );
}

export function cancelIdentityContactChange(
  changeId: string,
  intentId: string,
): Promise<IdentityContactChange> {
  return call(
    (headers) =>
      backendApi.post<IdentityContactChange>(contactChangePath(changeId, "cancel"), {}, {
        headers,
      }),
    intentId,
  );
}

export function listLearnerRelationships(
  learnerId: string,
  query: IdentityRelationshipListQuery = {},
): Promise<IdentityLearnerRelationshipPage> {
  const limit = Math.min(Math.max(query.limit ?? 25, 1), 100);
  return call((headers) =>
    backendApi.get<IdentityLearnerRelationshipPage>(
      `/learners/${encodeURIComponent(learnerId)}/relationships`,
      { headers, params: { ...query, limit } },
    ),
  );
}

/**
 * G-04 / FR-018: the caller's live learner set with the purposes held at each
 * school. The route takes no parent id (the server derives the party from the
 * session), so a revoked relationship leaves the next read (FR-012). Walks the
 * keyset until the server says the page set is complete; a cursor that does not
 * advance fails loudly instead of truncating the learner silently.
 */
export async function listMyLearners(): Promise<IdentitySelfViewLearner[]> {
  const learners: IdentitySelfViewLearner[] = [];
  const seenCursors = new Set<string>();
  let cursor: string | undefined;
  for (;;) {
    const params = cursor ? { cursor, limit: 100 } : { limit: 100 };
    const page = await call((headers) =>
      backendApi.get<IdentitySelfViewPage>("/relationships/me/learners", {
        headers,
        params,
      }),
    );
    learners.push(...page.items);
    assertWithinMaterializationLimit(learners.length, {
      resource: "Guardian learner self-view",
    });
    if (page.complete) return learners;
    const next = page.next_cursor;
    if (!next || next === cursor || seenCursors.has(next)) {
      throw new Error("Guardian learner self-view did not advance its cursor");
    }
    seenCursors.add(next);
    cursor = next;
  }
}

/** US-21.8: establish one purpose-specific relationship (POST /relationships). */
export function establishLearnerRelationship(
  body: IdentityRelationshipEstablishBody,
): Promise<IdentityLearnerRelationship> {
  return call(
    (headers) => backendApi.post<IdentityLearnerRelationship>("/relationships", body, { headers }),
    body.intent_id,
  );
}

export function transitionLearnerRelationship(
  relationshipId: string,
  body: IdentityRelationshipTransitionBody,
): Promise<IdentityLearnerRelationship> {
  return call(
    (headers) =>
      backendApi.patch<IdentityLearnerRelationship>(
        `/relationships/${encodeURIComponent(relationshipId)}`,
        body,
        { headers },
      ),
    body.intent_id,
  );
}

export function revokeLearnerRelationship(
  relationshipId: string,
  body: IdentityRelationshipRevokeBody,
): Promise<IdentityLearnerRelationship> {
  return call(
    (headers) =>
      backendApi.post<IdentityLearnerRelationship>(
        `/relationships/${encodeURIComponent(relationshipId)}/revoke`,
        body,
        { headers },
      ),
    body.intent_id,
  );
}
