/** /admin/conduct/safety-assignments: feature 60 FR-023 list and FR-022 ceremonies (J142). */
import { useState } from 'react';
import { useInfiniteQuery } from '@tanstack/react-query';
import Alert from '@mui/material/Alert';
import Button from '@mui/material/Button';
import Paper from '@mui/material/Paper';
import Skeleton from '@mui/material/Skeleton';
import Typography from '@mui/material/Typography';
import {
  fetchSafetyAssignments,
  type CeremonyMandate,
} from '@/lib/api/disciplinary/conduct-authority';
import { useCapabilityProjection } from '@/components/navigation/capability-projection/useCapabilityProjection';
import { projectionAdmits } from '@/pages/admin/role-grants/grant-access';
import { AuthorityFrame, AuthorityReadError } from './AuthorityFrame';
import { CeremonyDialog, type CeremonyRequest } from './CeremonyDialog';
import { CAPABILITY_LABEL, COPY, formatDay } from './authority-copy';
import { DraftsPanel } from './DraftsPanel';
import { ResponsibilitiesPanel } from './ResponsibilitiesPanel';

const SAFETY_ASSIGNMENT_DUTY = 'BP-CONDUCT-SAFETY-ASSIGNMENT-READ-001:APPROVE';

const usable = (mandate: CeremonyMandate | null | undefined) =>
  mandate?.policy_version_id ? mandate : null;

function Assignments({ schoolId }: { schoolId: string }) {
  const [request, setRequest] = useState<CeremonyRequest | null>(null);
  const query = useInfiniteQuery({
    queryKey: ['conduct-safety-assignments', schoolId],
    queryFn: ({ pageParam }) => fetchSafetyAssignments(schoolId, pageParam),
    initialPageParam: null as string | null,
    getNextPageParam: (last) => last.nextCursor ?? undefined,
  });
  if (query.isPending) return <Skeleton variant="rounded" height={120} />;
  if (query.isError && !query.data) {
    return <AuthorityReadError error={query.error} onRetry={() => void query.refetch()} />;
  }
  const pages = query.data?.pages ?? [];
  const rows = pages.flatMap((page) => page.data);
  const safety = usable(pages[0]?.ceremonies.safety);
  const retention = usable(pages[0]?.ceremonies.retention);
  const mandates: CeremonyRequest['mandates'] = {
    ...(safety ? { conduct_safety_authority: safety } : {}),
    ...(retention ? { conduct_retention_operator: retention } : {}),
  };
  const canAppoint = Object.keys(mandates).length > 0;
  return (
    <>
      {!canAppoint && <Alert severity="info">{COPY.noMandate}</Alert>}
      {canAppoint && (
        <Button
          variant="contained"
          sx={{ justifySelf: 'start', minBlockSize: 48 }}
          onClick={() => setRequest({ title: 'Appoint', step: { kind: 'assignment.appoint' }, expectedVersion: 0, mandates })}
        >
          Appoint
        </Button>
      )}
      {query.isError && <AuthorityReadError error={query.error} onRetry={() => void query.fetchNextPage()} />}
      {rows.length === 0 && <Typography role="status">No assignments yet.</Typography>}
      {rows.map((row) => {
        const name = row.user_name ?? 'Name not recorded';
        const mandate = mandates[row.capability];
        const action = row.revoked_at ? 'Reinstate' : 'Revoke';
        return (
          <Paper key={row.id} variant="outlined" sx={{ p: 2 }}>
            <Typography component="h2" variant="subtitle1">
              {name}: {CAPABILITY_LABEL[row.capability] ?? row.capability}
            </Typography>
            <Typography variant="body2" color="text.secondary">
              {row.revoked_at ? `Revoked ${formatDay(row.revoked_at, '')}` : `Current since ${formatDay(row.granted_at, 'an unrecorded date')}`}
            </Typography>
            {mandate && (
              <Button
                variant="outlined"
                sx={{ mt: 1, minBlockSize: 48 }}
                aria-label={`${action}: ${name}`}
                onClick={() =>
                  setRequest({
                    title: `${action} assignment`,
                    step: { kind: row.revoked_at ? 'assignment.reinstate' : 'assignment.revoke', id: row.id },
                    expectedVersion: row.version,
                    mandates: { [row.capability]: mandate },
                  })
                }
              >
                {action}
              </Button>
            )}
          </Paper>
        );
      })}
      {query.hasNextPage && (
        <Button onClick={() => void query.fetchNextPage()} sx={{ minBlockSize: 48 }}>
          {COPY.more}
        </Button>
      )}
      {request && (
        <CeremonyDialog
          schoolId={schoolId}
          request={request}
          onClose={() => setRequest(null)}
          onDone={() => {
            setRequest(null);
            void query.refetch();
          }}
        />
      )}
    </>
  );
}

export default function SafetyAssignmentsPage() {
  const allowed = projectionAdmits(useCapabilityProjection(), SAFETY_ASSIGNMENT_DUTY);
  return (
    <AuthorityFrame title="Conduct safety authority" allowed={allowed}>
      {(schoolId) => (
        <>
          <Assignments schoolId={schoolId} />
          <DraftsPanel schoolId={schoolId} kind="MEASURE" />
          <ResponsibilitiesPanel schoolId={schoolId} />
        </>
      )}
    </AuthorityFrame>
  );
}
