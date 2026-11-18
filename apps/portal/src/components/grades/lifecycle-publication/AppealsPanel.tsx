/**
 * FR-012 / US-01.12 — staff Appeals tab. Rendered ONLY when the school's
 * signed policy has an appeal stage (see appeal-stage.ts); there is no
 * learner or guardian appellant surface in FIRST_SCHOOL_PORTAL_V1.
 *
 * Filing starts from a learner's current PUBLISHED version (History tab →
 * "File appeal"). Deciding takes an appeal id; appeals filed in this session
 * are offered for selection. The backend exposes no appeal list read yet
 * (open question in the stage notes), so nothing else is listed.
 */
import { useState } from 'react';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Chip from '@mui/material/Chip';
import Divider from '@mui/material/Divider';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import type { GradeAppealView } from '@/lib/api/academic-publication/grade-appeals';
import type { GradeVersionView } from '@/lib/api/academic-publication/grade-publication';
import { FileAppealForm } from './FileAppealForm';
import { ResolveAppealForm } from './ResolveAppealForm';

interface Props {
  /** The published version chosen for a new appeal, if any. */
  target: GradeVersionView | null;
  onLifecycleChange?: () => void;
}

export function AppealsPanel({ target, onLifecycleChange }: Props) {
  const [sessionAppeals, setSessionAppeals] = useState<GradeAppealView[]>([]);
  const [selected, setSelected] = useState<string | undefined>(undefined);

  const upsert = (appeal: GradeAppealView) =>
    setSessionAppeals((prev) => [appeal, ...prev.filter((a) => a.id !== appeal.id)]);

  return (
    <Box data-testid="appeals-panel">
      <Typography variant="h6" sx={{ mb: 1 }}>
        File an appeal
      </Typography>
      {target && target.state === 'PUBLISHED' ? (
        <FileAppealForm
          version={target}
          onFiled={(appeal) => {
            upsert(appeal);
            setSelected(appeal.id);
          }}
        />
      ) : (
        <Alert severity="info">
          Open a learner&apos;s history and choose &quot;File appeal&quot; on the current published
          grade.
        </Alert>
      )}

      <Divider sx={{ my: 3 }} />

      <Typography variant="h6" sx={{ mb: 1 }}>
        Decide an appeal
      </Typography>
      <Alert severity="info" sx={{ mb: 2 }}>
        Only an impartial reviewer may decide: not the appellant, not a preparer and not an earlier
        reviewer of this grade.
      </Alert>
      {sessionAppeals.length > 0 && (
        <Stack direction="row" spacing={1} sx={{ mb: 2, flexWrap: 'wrap' }}>
          {sessionAppeals.map((a) => (
            <Chip
              key={a.id}
              label={`${a.status.toLowerCase()} · ${a.id.slice(0, 8)}`}
              onClick={() => setSelected(a.id)}
              color={selected === a.id ? 'primary' : 'default'}
              data-testid={`session-appeal-${a.id}`}
            />
          ))}
        </Stack>
      )}
      <ResolveAppealForm
        appealId={selected}
        onResolved={(appeal) => {
          upsert(appeal);
          if (appeal.correction_version_id) onLifecycleChange?.();
        }}
      />
    </Box>
  );
}
