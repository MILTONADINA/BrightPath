import { type ActivityEventRow } from './activitiesApi';
import type { EventDraft } from './EventFormDialog';

function toLocalInput(iso: string | null | undefined): string {
  if (!iso) return '';
  const value = new Date(iso);
  if (Number.isNaN(value.getTime())) return '';
  const local = new Date(value.getTime() - value.getTimezoneOffset() * 60_000);
  return local.toISOString().slice(0, 16);
}

export function draftFromEvent(event: ActivityEventRow | null): EventDraft {
  return {
    starts_at: toLocalInput(event?.starts_at),
    ends_at: toLocalInput(event?.ends_at),
    location: event?.location ?? '',
  };
}
