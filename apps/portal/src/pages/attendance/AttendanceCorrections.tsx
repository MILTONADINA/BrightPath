/** Feature 31: correct a submitted mark. Every choice comes from a list; nothing is typed but the reason. */
import { useState } from 'react';
import { Box, Button, Stack, Typography } from '@mui/material';
import { useAuth } from '@/contexts/AuthContext';
import { listCorrectableClasses, listCorrectableRegisters } from '@/lib/api/attendance-corrections';
import { CorrectionSheetView } from './corrections/CorrectionSheetView';
import { PagedList } from './corrections/PagedList';

export default function AttendanceCorrections() {
  const { user, profile } = useAuth();
  const personKey = `${profile?.tenant_id ?? ''}:${user?.id ?? ''}`;
  return <Corrections key={personKey} personKey={personKey} />;
}

function Corrections({ personKey }: { personKey: string }) {
  const [classId, setClassId] = useState<string>();
  const [recordId, setRecordId] = useState<string>();
  return (
    <Box sx={{ p: 2, display: 'flex', flexDirection: 'column', gap: 3 }}>
      <Typography variant="h4" component="h1">Correct attendance</Typography>
      <Box component="section" aria-label="Classes">
        <Typography variant="h6">Class</Typography>
        <PagedList queryKey={['attendance-correctable-classes', personKey]} load={listCorrectableClasses} empty="No class is open to you.">
          {(rows) => (
            <Stack direction="row" spacing={1} useFlexGap flexWrap="wrap">
              {rows.map((row) => (
                <Button key={row.id} sx={{ minHeight: 48 }} variant={row.id === classId ? 'contained' : 'outlined'}
                  onClick={() => { setClassId(row.id); setRecordId(undefined); }}>
                  {row.name}
                </Button>
              ))}
            </Stack>
          )}
        </PagedList>
      </Box>
      {classId && (
        <Box component="section" aria-label="Registers">
          <Typography variant="h6">Day</Typography>
          <PagedList key={classId} queryKey={['attendance-correctable-registers', personKey, classId]}
            load={(cursor) => listCorrectableRegisters(classId, cursor)} empty="No submitted register for this class.">
            {(rows) => (
              <Stack direction="row" spacing={1} useFlexGap flexWrap="wrap">
                {rows.map((row) => (
                  <Button key={row.id} sx={{ minHeight: 48 }} variant={row.id === recordId ? 'contained' : 'outlined'}
                    onClick={() => setRecordId(row.id)}>
                    {row.date} ({row.status})
                  </Button>
                ))}
              </Stack>
            )}
          </PagedList>
        </Box>
      )}
      {recordId && <CorrectionSheetView key={recordId} personKey={personKey} recordId={recordId} />}
    </Box>
  );
}
