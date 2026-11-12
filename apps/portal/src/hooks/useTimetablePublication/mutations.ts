/**
 * Mutation hooks for withdraw and reasoned clash exceptions.
 *
 * The client never decides an outcome: it sends the reviewer's or publisher's
 * input and shows what NestJS answered. A clash exception exists only when the
 * server recorded it; a calendar edit in this client grants nothing.
 */
import { useCallback } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { postClashException, postWithdrawal } from "./api";
import { useIntentSession } from "./intent";
import { schoolLocalToIso } from "./school-time";
import { timetablePublicationKeys } from "./queries";
import type {
  ClashExceptionRequestBody,
  ClashExceptionResult,
  WithdrawalResult,
  WithdrawRequestBody,
} from "./types";

export interface WithdrawFormValues {
  versionId: string;
  /** Publication pointer version last observed; echoed as `base_version`. */
  baseVersion: number;
  /** School-local wall clock, `YYYY-MM-DDTHH:mm`. */
  effectiveLocal: string;
  timezone: string;
  notice: string;
  reason: string;
}

export type WithdrawPayload = { versionId: string; body: Omit<WithdrawRequestBody, "intent_id"> };

export type WithdrawBuild =
  | { ok: true; payload: WithdrawPayload }
  | { ok: false; field: "effectiveLocal" | "reason" | "baseVersion"; message: string };

/** Validate and build the withdraw request. The server still enforces the notice period. */
export function buildWithdrawPayload(values: WithdrawFormValues): WithdrawBuild {
  const reason = values.reason.trim();
  if (!reason) return { ok: false, field: "reason", message: "Give a reason for the withdrawal." };
  if (reason.length > 500) {
    return { ok: false, field: "reason", message: "Keep the reason under 500 characters." };
  }
  if (!Number.isInteger(values.baseVersion) || values.baseVersion < 0) {
    return {
      ok: false,
      field: "baseVersion",
      message: "The current publication version is unknown. Reload before withdrawing.",
    };
  }
  const when = schoolLocalToIso(values.effectiveLocal, values.timezone);
  if (!when.ok) {
    const message =
      when.reason === "no_timezone"
        ? "The school timezone is unknown, so the effective time cannot be set."
        : when.reason === "nonexistent_local_time"
          ? "That local time does not exist on this date in the school timezone (clock change). Choose another time."
          : "Choose a valid effective date and time.";
    return { ok: false, field: "effectiveLocal", message };
  }
  const notice = values.notice.trim();
  return {
    ok: true,
    payload: {
      versionId: values.versionId,
      body: {
        base_version: values.baseVersion,
        effective_at: when.iso,
        reason,
        ...(notice ? { notice_message: notice.slice(0, 500) } : {}),
      },
    },
  };
}

function useInvalidatePublication() {
  const queryClient = useQueryClient();
  return useCallback(
    () => queryClient.invalidateQueries({ queryKey: timetablePublicationKeys.all }),
    [queryClient],
  );
}

/** Withdraw the current published version. The draft that produced it is kept. */
export function useWithdrawTimetableVersion() {
  const session = useIntentSession<WithdrawPayload>();
  const { run } = session;
  const invalidate = useInvalidatePublication();
  const submit = useCallback(
    async (payload: WithdrawPayload): Promise<WithdrawalResult> => {
      try {
        return await run(payload, (sent, intentId, headerKey) =>
          postWithdrawal(sent.versionId, { ...sent.body, intent_id: intentId }, headerKey),
        );
      } finally {
        // Success, refusal or an unknown outcome: the list must be re-read from the server.
        void invalidate();
      }
    },
    [run, invalidate],
  );
  return { ...session, submit };
}

export interface ExceptionFormValues {
  draftId: string;
  slotNoA: string;
  slotNoB: string;
  cohortId: string;
  reason: string;
  offeringVersionIds: string;
  accommodationVersion: string;
  /** School-local wall clock `YYYY-MM-DDTHH:mm` at which the exception lapses. */
  expiresLocal: string;
  timezone: string;
}

export type ExceptionPayload = { draftId: string; body: Omit<ClashExceptionRequestBody, "intent_id"> };

export type ExceptionBuild =
  | { ok: true; payload: ExceptionPayload }
  | { ok: false; field: keyof ExceptionFormValues; message: string };

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function positiveInt(raw: string): number | null {
  if (!/^\d+$/.test(raw.trim())) return null;
  const n = Number(raw.trim());
  return Number.isSafeInteger(n) && n >= 1 ? n : null;
}

/** Validate and build the exception request. NestJS re-checks every condition. */
export function buildExceptionPayload(values: ExceptionFormValues): ExceptionBuild {
  const a = positiveInt(values.slotNoA);
  const b = positiveInt(values.slotNoB);
  if (a === null) return { ok: false, field: "slotNoA", message: "Enter the first slot number." };
  if (b === null || b <= a) {
    return { ok: false, field: "slotNoB", message: "Enter a second slot number greater than the first." };
  }
  if (!UUID.test(values.cohortId.trim())) {
    return { ok: false, field: "cohortId", message: "Choose the cohort the two slots overlap on." };
  }
  const reason = values.reason.trim();
  if (!reason || reason.length > 500) {
    return { ok: false, field: "reason", message: "Give the reviewer's reason (up to 500 characters)." };
  }
  const offerings = Array.from(
    new Set(values.offeringVersionIds.split(/[\s,]+/).map((v) => v.trim()).filter(Boolean)),
  );
  if (offerings.length < 1 || offerings.length > 10 || !offerings.every((v) => UUID.test(v))) {
    return {
      ok: false,
      field: "offeringVersionIds",
      message: "List 1 to 10 exact offering version ids, separated by commas.",
    };
  }
  const accommodation = positiveInt(values.accommodationVersion);
  if (accommodation === null) {
    return {
      ok: false,
      field: "accommodationVersion",
      message: "Enter the accommodation policy version this exception was drafted under.",
    };
  }
  const expires = schoolLocalToIso(values.expiresLocal, values.timezone);
  if (!expires.ok) {
    return { ok: false, field: "expiresLocal", message: "Choose a valid expiry in the school timezone." };
  }
  return {
    ok: true,
    payload: {
      draftId: values.draftId,
      body: {
        slot_no_a: a,
        slot_no_b: b,
        cohort_id: values.cohortId.trim(),
        reason,
        offering_version_ids: offerings,
        accommodation_version: accommodation,
        expires_at: expires.iso,
      },
    },
  };
}

/** Record a reasoned clash exception on a draft (accommodation reviewer). */
export function useRecordClashException() {
  const session = useIntentSession<ExceptionPayload>();
  const { run } = session;
  const invalidate = useInvalidatePublication();
  const submit = useCallback(
    async (payload: ExceptionPayload): Promise<ClashExceptionResult> => {
      try {
        return await run(payload, (sent, intentId, headerKey) =>
          postClashException(sent.draftId, { ...sent.body, intent_id: intentId }, headerKey),
        );
      } finally {
        void invalidate();
      }
    },
    [run, invalidate],
  );
  return { ...session, submit };
}
