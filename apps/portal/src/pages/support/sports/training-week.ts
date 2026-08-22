/**
 * Pure selector behind the Sports Coach dashboard's "This Week's Training" card.
 *
 * R121-06 / INV-TRUTH-002 — the card used to map a three-element literal
 * (`Monday 3:30 PM Endurance Training`, `Wednesday … Technical Drills`,
 * `Friday … Match Simulation`) that was byte-identical for every school on the
 * platform. Rows must instead come from the tenant's own sports events.
 */
import { endOfWeek, format, startOfWeek } from "date-fns";

import type { SportsEvent } from "@/lib/api/sports";

export interface TrainingSessionRow {
  id: string;
  day: string;
  time: string;
  focus: string;
}

/** Event classifications that represent a training/practice session. */
const TRAINING_EVENT = /practice|training|drill/i;

function isTrainingEvent(event: SportsEvent): boolean {
  return TRAINING_EVENT.test(
    [event.event_type, event.sport, event.name].filter(Boolean).join(" "),
  );
}

/**
 * Real training sessions for the current week, oldest first.
 * `undefined` input (no data yet / failed read) yields an empty list — callers
 * MUST branch on the error flag before rendering this as "nothing scheduled".
 */
export function selectWeekTrainingSessions(
  events: SportsEvent[] | undefined,
  now: Date = new Date(),
): TrainingSessionRow[] {
  if (!Array.isArray(events)) return [];
  const weekStart = startOfWeek(now, { weekStartsOn: 1 }).getTime();
  const weekEnd = endOfWeek(now, { weekStartsOn: 1 }).getTime();

  return events
    .filter(isTrainingEvent)
    .map((event) => ({
      event,
      at: event.event_date ? new Date(event.event_date) : null,
    }))
    .filter((row): row is { event: SportsEvent; at: Date } => {
      const time = row.at?.getTime();
      return (
        typeof time === "number" &&
        !Number.isNaN(time) &&
        time >= weekStart &&
        time <= weekEnd
      );
    })
    .sort((a, b) => a.at.getTime() - b.at.getTime())
    .map(({ event, at }) => ({
      id: event.id,
      day: format(at, "EEEE"),
      time: format(at, "h:mm a"),
      focus:
        event.name?.trim() ||
        event.sports_teams?.name ||
        event.event_type ||
        "Training session",
    }));
}
