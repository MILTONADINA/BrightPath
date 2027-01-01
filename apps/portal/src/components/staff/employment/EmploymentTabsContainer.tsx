/**
 * feature-17 tab container mounted from StaffDetails. It first asks the
 * backend whether employment reads are admitted (GET /hr/employments, one
 * row). While the release profile disables the feature the server answers
 * RELEASE.OPERATION.DISABLED (or RELEASE_AUTHORITY_UNAVAILABLE) and only the
 * disabled state renders: no dialog, form or tab is reachable as success
 * (FR-005). Online-only (FR-006): the probe is never persisted and paused
 * while offline; employment state lives in component memory only.
 */
import { useState, type ReactNode } from 'react';
import { useQuery } from '@tanstack/react-query';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Paper from '@mui/material/Paper';
import Tab from '@mui/material/Tab';
import Tabs from '@mui/material/Tabs';
import Typography from '@mui/material/Typography';
import { useOnlineStatus } from '@/hooks/useOnlineStatus';
import { ManageRolesDialog } from '@/components/staff/ManageRolesDialog';
import {
  listEmployments,
  listEmploymentLinkages,
  listPossibleDuplicates,
  type HrEmploymentCreateResult,
  type HrEmploymentVersionRecord,
  type HrExitRecord,
  type StaffDataPartition,
} from '@/lib/api/hr-employments';
import { classifyEmploymentError } from './employmentErrors';
import {
  EmploymentDenied,
  EmploymentDisabled,
  EmploymentEmpty,
  EmploymentErrorAlert,
  EmploymentLoading,
  EmploymentOfflineBanner,
} from './EmploymentStatePanels';
import { HireEmploymentDialog } from './HireEmploymentDialog';
import { EmploymentTermsTimeline } from './EmploymentTermsTimeline';
import { ExitScheduler } from './ExitScheduler';
import { PartitionTabs } from './PartitionTabs';
import { LinkageReview, type ReviewSource } from './LinkageReview';
import { LinkProposals } from './LinkProposals';

export interface EmploymentTabsContainerProps {
  staffId: string;
  userId: string;
  organizationId: string;
  personName: string;
  /**
   * Partitions whose read capability the viewer holds. No capability
   * projection exists for the portal yet, so the default is none (deny by
   * default; a role label never implies one).
   */
  heldPartitions?: readonly StaffDataPartition[];
  /** Partitions the viewer may write. */
  writablePartitions?: readonly StaffDataPartition[];
  /** Holds hr.linkage.verify: shows the propose and confirm screen. */
  canLink?: boolean;
  /** The record the server already holds for this person, to reopen it. */
  initialRecord?: { id: string; version: HrEmploymentVersionRecord; exit: HrExitRecord | null } | null;
  schoolName?: string;
  /** Called after a record, a version or an exit changes. */
  onChanged?: () => void;
}

const TAB_LABELS = ['Employment', 'Staff information', 'Linkage review'] as const;

const employmentProbeKey = (staffId: string) => ['hr-employments-probe', staffId] as const;
const linkageReviewKey = (organizationId: string, list: 'signals' | 'linkages') =>
  ['hr-linkage-review', organizationId, list] as const;

/** Map a linkage-review query onto the screen states (online-only, never persisted). */
function toSource<T>(
  q: { isError: boolean; error: unknown; isSuccess: boolean; data?: { data: T[] }; fetchStatus: string; refetch: () => unknown },
  online: boolean,
): ReviewSource<T> {
  if (q.isError) return { status: 'error', error: classifyEmploymentError(q.error), onRetry: () => void q.refetch() };
  if (q.isSuccess && q.data) return { status: 'ready', data: q.data.data };
  if (!online || q.fetchStatus === 'paused') return { status: 'offline' };
  return { status: 'loading' };
}

function initialVersion(result: HrEmploymentCreateResult): HrEmploymentVersionRecord {
  const e = result.employment;
  return {
    id: e.current_version_id ?? `${e.id}:1`,
    version: e.current_version ?? 1,
    effective_from: e.effective_from ?? null,
    effective_to: e.effective_to ?? null,
    reason: null,
  };
}

export function EmploymentTabsContainer(props: EmploymentTabsContainerProps) {
  const { staffId, userId, organizationId, personName, heldPartitions = [], initialRecord, onChanged } = props;
  const { writablePartitions = [], canLink = false } = props;
  const online = useOnlineStatus();
  const [tab, setTab] = useState(0);
  const [hireOpen, setHireOpen] = useState(false);
  const [rolesOpen, setRolesOpen] = useState(false);
  const [employmentId, setEmploymentId] = useState<string | null>(initialRecord?.id ?? null);
  const [versions, setVersions] = useState<HrEmploymentVersionRecord[]>(initialRecord ? [initialRecord.version] : []);
  const [exit, setExit] = useState<HrExitRecord | null>(initialRecord?.exit ?? null);

  const probe = useQuery({
    queryKey: employmentProbeKey(staffId),
    queryFn: () => listEmployments({ limit: 1 }),
    retry: false,
    gcTime: 0,
    staleTime: 0,
    refetchOnWindowFocus: false,
  });

  const probeError = probe.isError ? classifyEmploymentError(probe.error) : null;

  // Linkage review reads load only while that tab is open (first page each).
  const reviewOpen = tab === 2 && probe.isSuccess;
  const reviewQuery = { retry: false, gcTime: 0, staleTime: 0, refetchOnWindowFocus: false, enabled: reviewOpen } as const;
  const signalsQuery = useQuery({
    queryKey: linkageReviewKey(organizationId, 'signals'),
    queryFn: () => listPossibleDuplicates({ organizationId }),
    ...reviewQuery,
  });
  const linkagesQuery = useQuery({
    queryKey: linkageReviewKey(organizationId, 'linkages'),
    queryFn: () => listEmploymentLinkages({ organizationId, state: 'verified' }),
    ...reviewQuery,
  });

  let body: ReactNode;
  if (probeError?.kind === 'disabled') {
    body = <EmploymentDisabled what="Employment records" />;
  } else if (probeError?.kind === 'denied') {
    body = <EmploymentDenied />;
  } else if (probeError) {
    body = <EmploymentErrorAlert error={probeError} onRetry={() => void probe.refetch()} />;
  } else if (probe.fetchStatus === 'paused') {
    body = <EmploymentEmpty>Employment records load when you are back online.</EmploymentEmpty>;
  } else if (probe.isPending) {
    body = <EmploymentLoading label="Loading employment records…" />;
  } else {
    body = (
      <>
        <Tabs value={tab} onChange={(_, v: number) => setTab(v)} aria-label="Employment sections" variant="scrollable" scrollButtons="auto">
          {TAB_LABELS.map((label, i) => (
            <Tab key={label} label={label} id={`employment-tab-${i}`} aria-controls={`employment-panel-${i}`} sx={{ textTransform: 'none' }} />
          ))}
        </Tabs>
        <Box role="tabpanel" id={`employment-panel-${tab}`} aria-labelledby={`employment-tab-${tab}`} sx={{ pt: 2 }}>
          {tab === 0 && (
            employmentId ? (
              <Box sx={{ display: 'grid', gap: 4 }}>
                <EmploymentTermsTimeline employmentId={employmentId} versions={versions} online={online}
                  onVersionAdded={(v) => { setVersions((list) => [...list, v]); onChanged?.(); }} />
                <ExitScheduler employmentId={employmentId} exit={exit} online={online} expectedVersion={versions[versions.length - 1]?.version}
                  onChange={(v) => { setExit(v); onChanged?.(); }} />
              </Box>
            ) : (
              <Box>
                <EmploymentEmpty>No employment record is open on this page.</EmploymentEmpty>
                <Button variant="contained" onClick={() => setHireOpen(true)} disabled={!online}>
                  Record employment
                </Button>
              </Box>
            )
          )}
          {tab === 1 && (
            <PartitionTabs staffId={staffId} heldPartitions={heldPartitions} writablePartitions={writablePartitions}
              employmentId={employmentId} online={online} />
          )}
          {tab === 2 && (
            <LinkageReview organizationId={organizationId} online={online}
              signals={toSource(signalsQuery, online)} linkages={toSource(linkagesQuery, online)}
              canRecord={false} onRecorded={() => void linkagesQuery.refetch()} />
          )}
          {tab === 2 && canLink && (
            <LinkProposals key={`${organizationId}:${staffId}`} staffId={staffId} organizationId={organizationId}
              personName={personName} online={online} />
          )}
        </Box>
        <HireEmploymentDialog
          open={hireOpen}
          onClose={() => setHireOpen(false)}
          staffId={staffId}
          personName={personName}
          organizationId={organizationId}
          online={online}
          schoolName={props.schoolName}
          onHired={(result) => {
            onChanged?.();
            setEmploymentId(result.employment.id);
            setVersions([initialVersion(result)]);
            setExit(null);
          }}
          onOpenGrantWorkflow={userId ? () => setRolesOpen(true) : undefined}
        />
        {userId && (
          <ManageRolesDialog open={rolesOpen} onOpenChange={setRolesOpen} userId={userId} organizationId={organizationId} />
        )}
      </>
    );
  }

  return (
    <Paper variant="outlined" component="section" aria-labelledby="employment-section-heading" sx={{ p: { xs: 2, md: 3 } }}>
      <Typography id="employment-section-heading" variant="h5" component="h2" sx={{ mb: 1 }}>
        Employment and staff information
      </Typography>
      <EmploymentOfflineBanner online={online} />
      {body}
    </Paper>
  );
}
