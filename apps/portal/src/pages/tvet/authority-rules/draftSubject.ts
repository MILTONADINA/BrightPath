/** Which regulator or accreditor a draft is for; a new one gets its id here. */
import { useState } from 'react';
import { useIntentId } from '@/pages/tertiary/staff/staff-intent';

export interface Subject {
  id: string;
  name: string;
  latest: number;
}

/** One entry per subject, with its latest version number. */
export function subjectsOf(rows: { id: string; name: string; version_no: number }[]): Subject[] {
  const found = new Map<string, Subject>();
  for (const row of rows) {
    const known = found.get(row.id);
    if (!known || known.latest < row.version_no) {
      found.set(row.id, { id: row.id, name: row.name, latest: row.version_no });
    }
  }
  return [...found.values()];
}

export function useSubject(organizationId: string, subjects: Subject[]) {
  const [chosenId, setChosenId] = useState('');
  const [newName, setNewName] = useState('');
  const chosen = subjects.find((subject) => subject.id === chosenId) ?? null;
  const fresh = useIntentId(JSON.stringify([organizationId, newName]));
  return {
    chosenId: chosen?.id ?? '',
    setChosenId,
    newName,
    setNewName,
    isNew: chosen === null,
    id: chosen?.id ?? fresh.intentId,
    name: chosen?.name ?? newName,
    latest: chosen?.latest ?? 0,
  };
}
