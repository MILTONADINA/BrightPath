import { useEffect, useRef, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Alert, Box, Button, Skeleton, Stack, TextField, Typography } from '@mui/material';
import { useAuth } from '@/contexts/AuthContext';
import { useCapabilityProjection } from '@/components/navigation/capability-projection/useCapabilityProjection';
import { useStepUp } from '@/components/web-session/useStepUp';

import { newIntentId } from '@/lib/domain-persistence/intent-id';
import { grantAdmission, soleGrantSchool } from './grant-access';
import {
  fetchGrantCandidates,
  fetchGrants,
  grantError,
  isDefiniteGrantRefusal,
  sendGrantRequest,
  type GrantRequest,
  type IssueBody,
} from './grants-api';
import { GrantListPanel } from './GrantListPanel';
import { GrantIssueDialog } from './GrantIssueDialog';
import { GrantRevokeDialog } from './GrantRevokeDialog';
import { GrantRequestStatus } from './GrantRequestStatus';
import { SCHOOL_POLICY_LINKS } from '@/pages/governed-policies/policy-links';
import { PolicySetupLinks } from '@/pages/governed-policies/PolicySetupLinks';
import { PrincipalSessionRevokePanel } from './PrincipalSessionRevokePanel';
import { sessionRevokeAdmitted } from './session-revoke-api';
import { useGuardedLeave, useUnsavedInputGuard } from '@/hooks/useUnsavedInputGuard';
import { EMPTY_GRANT_ISSUE, hasGrantIssueInput } from './grant-issue-draft';
import { useRevocationDraft } from './useRevocationDraft';

export default function RoleGrantsPage() {
  const { profile, getCurrentOrganizationId } = useAuth();
  const projection = useCapabilityProjection();
  const access = grantAdmission(projection);
  const profileSchool = getCurrentOrganizationId();
  const admitted = access.issue || access.revoke;
  // An invited administrator's profile names no school: read the caller's own ACTIVE grants (guarded) instead.
  const ownGrants = useQuery({
    queryKey: ['grant-own-school', profile?.tenant_id, profile?.id],
    queryFn: () =>
      fetchGrants({ page: 1, limit: 100, principalId: profile?.id ?? '', status: 'active' }),
    enabled: admitted && !profileSchool && !!profile?.id,
    staleTime: 0,
  });
  const school = profileSchool ?? (ownGrants.data ? soleGrantSchool(ownGrants.data.data) : null);
  if (projection.status === 'loading' || (admitted && !profileSchool && ownGrants.isLoading)) {
    return <Skeleton aria-label="Loading access" />;
  }
  if (!admitted || !school) {
    return (
      <Alert severity="warning">
        School access management is not available for this account or school.
      </Alert>
    );
  }
  // Context changes unmount all in-memory staff, grants and retry details.
  return (
    <GrantWorkspace
      key={`${profile?.id}:${profile?.tenant_id}:${school}`}
      school={school}
      access={access}
      sessionRevoke={sessionRevokeAdmitted(projection)}
    />
  );
}

function GrantWorkspace({
  school,
  access,
  sessionRevoke,
}: {
  school: string;
  access: { issue: boolean; revoke: boolean };
  sessionRevoke: boolean;
}) {
  const { profile } = useAuth();
  const { runWithStepUp } = useStepUp();
  const queryClient = useQueryClient();
  const [online, setOnline] = useState(navigator.onLine);
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [issueOpen, setIssueOpen] = useState(false);
  const [issueDraft, setIssueDraft] = useState(EMPTY_GRANT_ISSUE);
  const { revokeOpen, setRevokeOpen, grantId, reason, setReason, closeRevoke, openRevoke } =
    useRevocationDraft();
  const [lastRequest, setLastRequest] = useState<GrantRequest | null>(null);
  const [ambiguous, setAmbiguous] = useState(false);
  const [notice, setNotice] = useState('');
  useUnsavedInputGuard(
    !!lastRequest || hasGrantIssueInput(issueDraft) || grantId.length > 0,
    JSON.stringify([lastRequest, issueDraft, grantId, reason])
  );
  const guardedLeave = useGuardedLeave();
  const closeIssue = () => {
    setIssueOpen(false);
    setIssueDraft(EMPTY_GRANT_ISSUE);
  };

  const cancelRevoke = () => void guardedLeave(async () => closeRevoke());
  const resultRef = useRef<HTMLDivElement>(null);
  const mounted = useRef(true);
  const admitted = useRef(access);
  admitted.current = access;
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);
  const staff = useQuery({
    queryKey: ['grant-staff', profile?.tenant_id, school, search, page],
    queryFn: () => fetchGrantCandidates({ schoolId: school, q: search, page, limit: 25 }),
    enabled: access.issue && online,
    retry: false,
  });
  useEffect(() => {
    const update = () => setOnline(navigator.onLine);
    window.addEventListener('online', update);
    window.addEventListener('offline', update);
    return () => {
      window.removeEventListener('online', update);
      window.removeEventListener('offline', update);
    };
  }, []);
  const mutation = useMutation({
    mutationFn: async (request: GrantRequest) => {
      if (!navigator.onLine) throw new Error('Offline');
      if (!mounted.current || !admitted.current[request.kind]) throw new Error('Workspace changed');
      if (!navigator.onLine) throw new Error('Offline');
      return runWithStepUp('ROLE_GRANT', () => {
        if (!mounted.current || !admitted.current[request.kind] || !navigator.onLine)
          throw new Error('Workspace changed');
        return sendGrantRequest(request);
      });
    },
    retry: false,
    onError: (error) => {
      if (!isDefiniteGrantRefusal(error)) setAmbiguous(true);
    },
    onSuccess: (_grant, request) => {
      void queryClient.invalidateQueries({ queryKey: ['role-grants'] });
      setLastRequest(null);
      if (request.kind === 'issue') setIssueDraft(EMPTY_GRANT_ISSUE);
      else closeRevoke();
      setNotice(
        request.kind === 'issue'
          ? 'Access granted.'
          : 'Access removed. Other grants and the staff account are unchanged.'
      );
    },
    onSettled: () => {
      setTimeout(() => resultRef.current?.focus(), 0);
    },
  });
  const busy = mutation.isPending;
  const pending = !!lastRequest;
  const submit = (request: GrantRequest) => {
    setNotice('');
    setAmbiguous(false);
    setLastRequest(request);
    setIssueOpen(false);
    setRevokeOpen(false);
    mutation.mutate(request);
  };
  const issue = (body: Omit<IssueBody, 'intent_id'>) =>
    submit({ kind: 'issue', body: { ...body, intent_id: newIntentId() } });
  const candidates = (staff.data?.data ?? []).filter((person) => person.id !== profile?.id);
  const errorMessage =
    mutation.error instanceof Error && mutation.error.message === 'VERIFICATION_CANCELLED'
      ? 'Verification was not completed. No access change was sent.'
      : grantError(mutation.error);
  return (
    <Box component="main" sx={{ p: { xs: 2, md: 3 }, maxWidth: 1000, mx: 'auto' }}>
      <Stack spacing={2}>
        <Typography variant="h4" component="h1">
          People · School access
        </Typography>
        <Typography>
          You can grant only what you can do yourself within your delegation authority. Access
          changes need a connection.
        </Typography>
        <PolicySetupLinks links={SCHOOL_POLICY_LINKS} />
        {!online && (
          <Alert severity="warning">
            Access changes need a connection. Reconnect before retrying.
          </Alert>
        )}
        <GrantRequestStatus
          ref={resultRef}
          notice={notice}
          error={mutation.isError ? errorMessage : null}
          busy={busy}
          pending={pending}
          online={online}
          canCorrect={!ambiguous && isDefiniteGrantRefusal(mutation.error)}
          onRetry={() => lastRequest && mutation.mutate(lastRequest)}
          onCorrect={() => {
            mutation.reset();
            setLastRequest(null);
          }}
        />
        {access.issue && (
          <>
            <TextField
              label="Search staff"
              value={search}
              disabled={pending}
              slotProps={{ htmlInput: { maxLength: 100 } }}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
            />
            {staff.isLoading && <Skeleton aria-label="Loading staff" />}
            {staff.isError && (
              <Alert severity="error">
                Staff lookup failed. {grantError(staff.error)}{' '}
                <Button onClick={() => void staff.refetch()}>Retry staff lookup</Button>
              </Alert>
            )}
            {!staff.isLoading && !staff.isError && candidates.length === 0 && (
              <Typography>
                No eligible staff found on this page. Try a search or another page.
              </Typography>
            )}
            <Stack direction="row" spacing={1}>
              <Button
                disabled={page === 1 || pending || staff.isFetching}
                onClick={() => setPage(page - 1)}
              >
                Previous staff page
              </Button>
              <Button
                disabled={
                  !staff.data ||
                  page * staff.data.meta.limit >= staff.data.meta.total ||
                  pending ||
                  staff.isFetching
                }
                onClick={() => setPage(page + 1)}
              >
                Next staff page
              </Button>
            </Stack>
            <Button
              variant="contained"
              disabled={
                !online || pending || !candidates.length || staff.isFetching || staff.isError
              }
              onClick={() => setIssueOpen(true)}
            >
              Grant access
            </Button>
            {issueOpen && (
              <GrantIssueDialog
                open
                staff={candidates}
                schoolId={school}
                draft={issueDraft}
                onDraftChange={setIssueDraft}
                onClose={closeIssue}
                onConfirm={issue}
              />
            )}
          </>
        )}
        <GrantListPanel
          school={school}
          tenant={profile?.tenant_id}
          online={online}
          canRevoke={access.revoke && !pending}
          onRevoke={openRevoke}
        />
        <GrantRevokeDialog
          open={revokeOpen}
          grantId={grantId}
          reason={reason}
          onReasonChange={setReason}
          onCancel={cancelRevoke}
          onConfirm={() =>
            submit({
              kind: 'revoke',
              id: grantId.trim(),
              body: { intent_id: newIntentId(), ...(reason ? { reason } : {}) },
            })
          }
        />
        {sessionRevoke && <PrincipalSessionRevokePanel school={school} />}
      </Stack>
    </Box>
  );
}
