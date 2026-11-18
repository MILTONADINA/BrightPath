/**
 * Feature 46 (BPB-ALUMNI-EVENT-MODEL) staff hooks for the alumni event editor.
 *
 * Online-only by contract (spec "Security, Privacy & Offline"): queries keep
 * nothing after unmount (gcTime 0), nothing is persisted, and mutations are
 * never queued. A lost response is recovered by replaying the same intent id,
 * which the server answers with the original result. Audit rows are written by
 * the backend inside the transaction, so these hooks write none.
 */
import { useEffect, useRef, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useAuth } from '@/contexts/AuthContext';
import { useTenantConfig } from '@/hooks/useTenantConfig';
import {
  createAlumniEventDraft,
  createAlumniEventPolicy,
  fetchAlumniEvent,
  fetchAlumniEventPage,
  newAlumniEventIntentId,
  publishAlumniEventVersion,
  validateAlumniEventLocation,
  versionAlumniEvent,
  versionAlumniEventPolicy,
  type AlumniEventDraftInput,
  type AlumniEventLocationInput,
  type AlumniEventPageParams,
  type AlumniEventPolicyCreateInput,
  type AlumniEventPolicyVersionInput,
  type AlumniEventVersionInput,
  type AlumniEventView,
} from '@/lib/api/alumni-event-setup';

export const alumniEventModelKeys = {
  all: ['alumni-event-model'] as const,
  event: (eventId: string) => [...alumniEventModelKeys.all, 'event', eventId] as const,
  page: (params: AlumniEventPageParams) => [...alumniEventModelKeys.all, 'page', params] as const,
};

/**
 * One intent id per logical action: the same content keeps the same id (a
 * retry replays), changed content or a confirmed success gets a fresh id
 * (one intent with different content is a 409).
 */
export class AlumniEventIntentKeeper {
  private id: string | null = null;
  private fingerprint: string | null = null;

  intentFor(content: unknown): string {
    const next = JSON.stringify(content ?? null);
    if (!this.id || this.fingerprint !== next) {
      this.id = newAlumniEventIntentId();
      this.fingerprint = next;
    }
    return this.id;
  }

  /** The id of the last attempt, for a status check of the same intent. */
  current(): string | null {
    return this.id;
  }

  settle(): void {
    this.id = null;
    this.fingerprint = null;
  }
}

export function useAlumniEventIntent(): AlumniEventIntentKeeper {
  const ref = useRef<AlumniEventIntentKeeper | null>(null);
  if (!ref.current) ref.current = new AlumniEventIntentKeeper();
  return ref.current;
}

export function useOnlineStatus(): boolean {
  const [online, setOnline] = useState(() =>
    typeof navigator === 'undefined' ? true : navigator.onLine !== false,
  );
  useEffect(() => {
    const up = () => setOnline(true);
    const down = () => setOnline(false);
    window.addEventListener('online', up);
    window.addEventListener('offline', down);
    return () => {
      window.removeEventListener('online', up);
      window.removeEventListener('offline', down);
    };
  }, []);
  return online;
}

/** The leaf school (ADR-006) and its IANA timezone; null when not a single school. */
export function useAlumniEventSchool(): {
  organizationId: string | null;
  timezone: string | null;
  isLoading: boolean;
} {
  const { profile } = useAuth();
  const { locale, isLoading } = useTenantConfig();
  return {
    organizationId: profile?.organization_id ?? profile?.school_id ?? null,
    timezone: locale?.timezone || null,
    isLoading: Boolean(isLoading),
  };
}

const ONLINE_ONLY = { gcTime: 0, retry: false, networkMode: 'always' } as const;

export function useAlumniEventDetail(eventId: string | null | undefined) {
  return useQuery({
    queryKey: alumniEventModelKeys.event(eventId ?? 'none'),
    queryFn: () => fetchAlumniEvent(eventId as string),
    enabled: Boolean(eventId),
    ...ONLINE_ONLY,
  });
}

export function useAlumniEventPage(params: AlumniEventPageParams = {}) {
  return useQuery({
    queryKey: alumniEventModelKeys.page(params),
    queryFn: () => fetchAlumniEventPage(params),
    ...ONLINE_ONLY,
  });
}

function useEventWriteSettled() {
  const queryClient = useQueryClient();
  return (view: AlumniEventView) => {
    queryClient.setQueryData(alumniEventModelKeys.event(view.event_id), view);
    void Promise.all([
      queryClient.invalidateQueries({ queryKey: [...alumniEventModelKeys.all, 'page'] }),
      queryClient.invalidateQueries({ queryKey: ['alumni-events'] }),
      queryClient.invalidateQueries({ queryKey: ['alumni', 'events'] }),
    ]);
  };
}

export function useCreateAlumniEventDraft() {
  const settled = useEventWriteSettled();
  return useMutation({
    mutationFn: (args: { input: AlumniEventDraftInput; intentId: string }) =>
      createAlumniEventDraft(args.input, args.intentId),
    networkMode: 'always',
    onSuccess: settled,
  });
}

export function useVersionAlumniEvent() {
  const settled = useEventWriteSettled();
  return useMutation({
    mutationFn: (args: { eventId: string; input: AlumniEventVersionInput; intentId: string }) =>
      versionAlumniEvent(args.eventId, args.input, args.intentId),
    networkMode: 'always',
    onSuccess: settled,
  });
}

export function usePublishAlumniEventVersion() {
  const settled = useEventWriteSettled();
  return useMutation({
    mutationFn: (args: { eventId: string; version: number; intentId: string }) =>
      publishAlumniEventVersion(args.eventId, args.version, args.intentId),
    networkMode: 'always',
    onSuccess: settled,
  });
}

export function useValidateAlumniEventLocation() {
  return useMutation({
    mutationFn: (args: { input: AlumniEventLocationInput; intentId: string }) =>
      validateAlumniEventLocation(args.input, args.intentId),
    networkMode: 'always',
  });
}

export function useCreateAlumniEventPolicy() {
  return useMutation({
    mutationFn: (args: { input: AlumniEventPolicyCreateInput; intentId: string }) =>
      createAlumniEventPolicy(args.input, args.intentId),
    networkMode: 'always',
  });
}

export function useVersionAlumniEventPolicy() {
  return useMutation({
    mutationFn: (args: { policyId: string; input: AlumniEventPolicyVersionInput; intentId: string }) =>
      versionAlumniEventPolicy(args.policyId, args.input, args.intentId),
    networkMode: 'always',
  });
}
