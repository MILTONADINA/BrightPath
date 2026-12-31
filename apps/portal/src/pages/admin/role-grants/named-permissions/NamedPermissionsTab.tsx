import { useEffect, useMemo, useState } from 'react';
import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Alert, Button, Skeleton, Stack } from '@mui/material';
import { useAuth } from '@/contexts/AuthContext';
import { useStepUp } from '@/components/web-session/useStepUp';
import { newIntentId } from '@/lib/domain-persistence/intent-id';
import { NamedPermissionForm } from './NamedPermissionForm';
import { NamedPermissionList } from './NamedPermissionList';
import {
  fetchNamedPermissions,
  fetchPermissionChoices,
  isDefinitePermissionRefusal,
  isNotOffered,
  permissionError,
  sendPermissionRequest,
  type IssuePermissionBody,
  type PermissionRequest,
} from './named-permissions-api';

/** Feature 30 FR-086 and FR-095 to FR-097: the administrator grants and withdraws named permissions. */
export default function NamedPermissionsTab({
  school,
  appointmentEnd,
  canIssue,
  canWithdraw,
}: {
  school: string;
  appointmentEnd: string | null;
  canIssue: boolean;
  canWithdraw: boolean;
}) {
  const { profile } = useAuth();
  const { runWithStepUp } = useStepUp();
  const queryClient = useQueryClient();
  const [online, setOnline] = useState(navigator.onLine);
  const [lastRequest, setLastRequest] = useState<PermissionRequest | null>(null);
  const [notice, setNotice] = useState('');
  const [formKey, setFormKey] = useState(0);
  useEffect(() => {
    const update = () => setOnline(navigator.onLine);
    window.addEventListener('online', update);
    window.addEventListener('offline', update);
    return () => {
      window.removeEventListener('online', update);
      window.removeEventListener('offline', update);
    };
  }, []);
  const choices = useQuery({
    queryKey: ['named-permission-choices', school],
    queryFn: () => fetchPermissionChoices(school),
    retry: false,
  });
  const grants = useInfiniteQuery({
    queryKey: ['named-permissions', school],
    queryFn: ({ pageParam }) => fetchNamedPermissions(school, pageParam),
    initialPageParam: null as string | null,
    getNextPageParam: (page) => page.next_cursor,
    retry: false,
  });
  const labels = useMemo(() => new Map((choices.data ?? []).map((c) => [c.capability, c.label])), [choices.data]);
  const mutation = useMutation({
    mutationFn: async (request: PermissionRequest) => {
      if (!navigator.onLine) throw new Error('Offline');
      return runWithStepUp('ROLE_GRANT', () => sendPermissionRequest(school, request));
    },
    retry: false,
    onSuccess: (_row, request) => {
      void queryClient.invalidateQueries({ queryKey: ['named-permissions', school] });
      setLastRequest(null);
      if (request.kind === 'issue') setFormKey((key) => key + 1);
      setNotice(request.kind === 'issue' ? 'Permission granted.' : 'Permission withdrawn.');
    },
  });
  const send = (request: PermissionRequest) => {
    setNotice('');
    setLastRequest(request);
    mutation.mutate(request);
  };
  const issue = (body: Omit<IssuePermissionBody, 'intent_id'>) =>
    send({ kind: 'issue', body: { ...body, intent_id: newIntentId() } });
  const withdraw = (id: string, reason: string) =>
    send({ kind: 'withdraw', id, body: { intent_id: newIntentId(), reason } });

  if (isNotOffered(choices.error) || isNotOffered(grants.error)) {
    return <Alert severity="info">Named permissions are not available in this release.</Alert>;
  }
  if (choices.isLoading || grants.isLoading) return <Skeleton aria-label="Loading named permissions" />;
  if (choices.isError || grants.isError) {
    return (
      <Alert severity="error">
        Could not load named permissions.{' '}
        <Button
          onClick={() => {
            void choices.refetch();
            void grants.refetch();
          }}
        >
          Retry
        </Button>
      </Alert>
    );
  }
  const unresolved = mutation.isError && !isDefinitePermissionRefusal(mutation.error);
  const blocked = !online || mutation.isPending || unresolved;
  return (
    <Stack spacing={2}>
      {!online && <Alert severity="warning">Permission changes need a connection.</Alert>}
      {notice && <Alert severity="success">{notice}</Alert>}
      {mutation.isError && (
        <Alert severity="error">
          {permissionError(mutation.error)}{' '}
          {unresolved && lastRequest && <Button onClick={() => mutation.mutate(lastRequest)}>Retry same request</Button>}
        </Alert>
      )}
      {canIssue && (
        <NamedPermissionForm
          school={school}
          choices={choices.data ?? []}
          appointmentEnd={appointmentEnd}
          disabled={blocked}
          formKey={formKey}
          onSubmit={issue}
        />
      )}
      <NamedPermissionList
        rows={grants.data?.pages.flatMap((page) => page.items) ?? []}
        labels={labels}
        me={profile?.id}
        canWithdraw={canWithdraw && !blocked}
        onWithdraw={withdraw}
      />
      {grants.hasNextPage && (
        <Button disabled={grants.isFetchingNextPage} onClick={() => void grants.fetchNextPage()}>
          Show more
        </Button>
      )}
    </Stack>
  );
}
