/**
 * Feature 30 AS-GL4: what the Grade Levels screen needs from the stored grant.
 * A holder acts in one held school and keeps one intent id for one content and
 * school. The server authorizes every call.
 */
import { useRef, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useCapabilityProjection, useIsOperationAdmitted } from '@/components/navigation/capability-projection/useCapabilityProjection';
import { useAuth } from '@/contexts/AuthContext';
import { backendApi } from '@/lib/backend-api';
import { fetchAllRows } from '@/lib/api/pagination';
import type { CreateGradeLevelInput } from '@/hooks/useGradeLevels';

export interface GradeLevelSchool {
  id: string;
  name: string;
}

type SchoolPage = { data: GradeLevelSchool[]; meta: { hasMore: boolean; nextCursor: string | null } };

export function useGradeLevelSetup() {
  const projection = useCapabilityProjection();
  const canAdd = useIsOperationAdmitted('BP-ACADEMIC-LEVEL-001');
  const { profile, getCurrentOrganizationId } = useAuth();
  const [picked, setPicked] = useState<string | null>(null);
  const intents = useRef(new Map<string, string>());

  const held = useQuery({
    queryKey: ['grade-level-schools', profile?.tenant_id, profile?.id],
    enabled: canAdd,
    queryFn: () =>
      fetchAllRows<GradeLevelSchool>(
        (after) => backendApi.get<SchoolPage>('/academic/grade-level-schools', { params: { limit: 100, after } }),
        { resource: 'Grade-level schools' },
      ),
  });

  const schools = canAdd ? (held.data ?? []) : [];
  const isHeld = (id: string | null) => !!id && schools.some((school) => school.id === id);
  const acting = getCurrentOrganizationId?.() ?? null;
  // Never a silent first-of-many: pick, else the acting school, else the only one.
  const school = isHeld(picked) ? picked : isHeld(acting) ? acting : schools.length === 1 ? schools[0].id : null;

  const keyOf = (input: CreateGradeLevelInput) =>
    JSON.stringify([school, input.name, input.code, input.level, input.education_level]);

  return {
    canAdd,
    schools,
    school,
    setSchool: setPicked,
    schoolsError: held.error,
    /** What the list is narrowed to: null reads nothing, undefined is unnarrowed. */
    listSchool: projection.status === 'loading' ? null : canAdd ? school : undefined,
    intentFor(input: CreateGradeLevelInput): string {
      const key = keyOf(input);
      const id = intents.current.get(key) ?? crypto.randomUUID();
      intents.current.set(key, id);
      return id;
    },
    settle(input: CreateGradeLevelInput) {
      intents.current.delete(keyOf(input));
    },
  };
}
