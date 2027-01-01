/**
 * One intent id for one content at one school: kept through a second-factor
 * step, a lost answer, a trimmed space and an undone edit.
 */
import { useRef } from 'react';
import { useAuth } from '@/contexts/AuthContext';
import { newAcademicIntentId } from '@/lib/api/academic-versions';

export function useSchoolKey(): string {
  const { profile } = useAuth();
  return `${profile?.tenant_id ?? ''}:${profile?.school_id ?? ''}`;
}

export function useIntents() {
  const school = useSchoolKey();
  const ids = useRef(new Map<string, string>());
  const key = (content: object) => `${school}:${JSON.stringify(content)}`;
  return {
    idFor(content: object) {
      const id = ids.current.get(key(content)) ?? newAcademicIntentId();
      ids.current.set(key(content), id);
      return id;
    },
    done(content: object) {
      ids.current.delete(key(content));
    },
  };
}
