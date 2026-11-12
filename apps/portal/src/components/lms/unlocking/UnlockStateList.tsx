/**
 * Module unlock state for the caller (feature 67, FR-014, US-67.6). Every
 * value shown comes from GET /lms/courses/:id/unlock-state: which modules are
 * open and which prerequisite blocks each one. The list never reads display
 * order or a cached completion; it is rendered in the server's order and
 * labels are cosmetic. Sequential unlocking looks unavailable unless the
 * server answers with a saved graph version; a disabled-operation, release or
 * capability code renders the unavailable state. State is carried by icon and
 * text, never colour alone. The override control appears only when the caller
 * passes a server-granted override capability (`canOverride`); it defaults to
 * hidden (deny by default).
 */

import { useRef, useState } from 'react';
import Alert from '@mui/material/Alert';
import AlertTitle from '@mui/material/AlertTitle';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Skeleton from '@mui/material/Skeleton';
import Typography from '@mui/material/Typography';
import LockIcon from '@mui/icons-material/Lock';
import LockOpenIcon from '@mui/icons-material/LockOpen';
import { useLmsUnlockState } from '@/hooks/queries/useLmsUnlocking';
import { describeLmsFailure } from '../topics/lmsDiscussionErrors';
import { OverrideDialog } from './OverrideDialog';

export interface UnlockStateListProps {
  courseId: string;
  organizationId: string;
  /** Display names keyed by module id; ids without a name get a neutral label. */
  moduleLabels?: Readonly<Record<string, string>>;
  /** True only when the server grants `lms.unlocking.override` to the caller. */
  canOverride?: boolean;
}

export function moduleLabelFor(labels: Readonly<Record<string, string>> | undefined, id: string): string {
  return labels?.[id] ?? `Module ${id.slice(0, 8)}`;
}

export function UnlockStateList({ courseId, organizationId, moduleLabels, canOverride = false }: UnlockStateListProps) {
  const state = useLmsUnlockState(courseId, organizationId);
  const [overrideFor, setOverrideFor] = useState<string | null>(null);
  const headingId = `lms-unlock-heading-${courseId}`;
  const lastTrigger = useRef<HTMLButtonElement | null>(null);

  if (state.isLoading) {
    return (
      <Box aria-busy="true" aria-labelledby={headingId}>
        <Typography id={headingId} component="h2" variant="h6">Module access</Typography>
        <Skeleton variant="rectangular" height={40} sx={{ mt: 1 }} />
        <Skeleton variant="rectangular" height={40} sx={{ mt: 1 }} />
        <Box role="status" aria-live="polite" sx={{ position: 'absolute', width: 1, height: 1, overflow: 'hidden', clip: 'rect(0 0 0 0)' }}>
          Loading module access…
        </Box>
      </Box>
    );
  }

  if (state.error) {
    const failure = describeLmsFailure(state.error);
    return (
      <Box aria-labelledby={headingId}>
        <Typography id={headingId} component="h2" variant="h6">Module access</Typography>
        <Alert severity={failure.kind === 'unavailable' ? 'info' : 'error'} sx={{ mt: 1 }}>
          <AlertTitle>{failure.kind === 'unavailable' ? 'Sequential unlocking is unavailable' : 'Module access could not be loaded'}</AlertTitle>
          {failure.kind === 'unavailable'
            ? 'Sequential unlocking is not enabled for your school.'
            : failure.message}
        </Alert>
      </Box>
    );
  }

  const view = state.data;
  if (!view || view.graph_version < 1) {
    return (
      <Box aria-labelledby={headingId}>
        <Typography id={headingId} component="h2" variant="h6">Module access</Typography>
        <Alert severity="info" sx={{ mt: 1 }}>
          <AlertTitle>Sequential unlocking is unavailable</AlertTitle>
          No prerequisite graph is saved for this course, so sequential unlocking is not in use.
        </Alert>
      </Box>
    );
  }

  const modules = view.modules;
  const overrideModule = overrideFor ? modules.find((m) => m.module_id === overrideFor) : undefined;

  return (
    <Box component="section" aria-labelledby={headingId}>
      <Typography id={headingId} component="h2" variant="h6">Module access</Typography>
      <Typography variant="body2" color="text.secondary" sx={{ mb: 1 }}>
        Prerequisite graph version {view.graph_version}. Access is decided by the server from completed prerequisites, not from the module order.
      </Typography>
      {modules.length === 0 ? (
        <Typography variant="body2">This course has no modules yet.</Typography>
      ) : (
        <Box component="ul" sx={{ listStyle: 'none', p: 0, m: 0, display: 'grid', gap: 1 }}>
          {modules.map((m) => {
            const label = moduleLabelFor(moduleLabels, m.module_id);
            const blockers = m.blocked_by.map((id) => moduleLabelFor(moduleLabels, id));
            return (
              <Box
                component="li"
                key={m.module_id}
                sx={{ display: 'flex', alignItems: 'center', gap: 1.5, p: 1.5, border: 1, borderColor: 'divider', borderRadius: 1 }}
              >
                {m.unlocked ? (
                  <LockOpenIcon aria-hidden sx={{ color: 'success.main' }} />
                ) : (
                  <LockIcon aria-hidden sx={{ color: 'text.secondary' }} />
                )}
                <Box sx={{ flex: 1 }}>
                  <Typography sx={{ fontWeight: 600 }}>{label}</Typography>
                  <Typography variant="body2" color="text.secondary">
                    {m.unlocked
                      ? 'Unlocked'
                      : `Locked — complete first: ${blockers.join(', ')}`}
                  </Typography>
                </Box>
                {canOverride && (
                  <Button
                    size="small"
                    variant="outlined"
                    aria-haspopup="dialog"
                    aria-label={`Correct unlocking for ${label}`}
                    onClick={(e) => {
                      lastTrigger.current = e.currentTarget;
                      setOverrideFor(m.module_id);
                    }}
                  >
                    Correct
                  </Button>
                )}
              </Box>
            );
          })}
        </Box>
      )}
      {canOverride && overrideModule && (
        <OverrideDialog
          open
          courseId={courseId}
          organizationId={organizationId}
          moduleId={overrideModule.module_id}
          moduleLabel={moduleLabelFor(moduleLabels, overrideModule.module_id)}
          onClose={() => {
            setOverrideFor(null);
            // Return focus to the control that opened the dialog.
            requestAnimationFrame(() => lastTrigger.current?.focus());
          }}
        />
      )}
    </Box>
  );
}

export default UnlockStateList;
