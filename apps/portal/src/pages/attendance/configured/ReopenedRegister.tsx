/**
 * A register committed earlier, opened again: the server's commit id and each
 * learner's current version, so a correction names the right base version.
 */
import { useEffect, useState } from 'react';
import Alert from '@mui/material/Alert';
import CircularProgress from '@mui/material/CircularProgress';
import { getCommittedRegister } from '@/lib/api/attendance-commit-read';
import { AttendanceCommittedMarks } from '../correction/AttendanceCommittedMarks';

type Loaded = { rows: unknown[] } | 'failed' | null;

export function ReopenedRegister({ sessionId }: { sessionId: string }) {
  const [loaded, setLoaded] = useState<Loaded>(null);

  useEffect(() => {
    let live = true;
    setLoaded(null);
    getCommittedRegister(sessionId)
      .then(({ commit_id, marks }) => {
        if (!live) return;
        setLoaded({
          rows: marks.map((mark) => ({
            commit_id,
            learner_id: mark.learner_id,
            version_no: mark.version_no,
            status: mark.current_status,
          })),
        });
      })
      .catch(() => live && setLoaded('failed'));
    return () => {
      live = false;
    };
  }, [sessionId]);

  if (loaded === null) return <CircularProgress aria-label="Loading committed register" />;
  if (loaded === 'failed') {
    return (
      <Alert severity="info">The committed register could not be opened for correction.</Alert>
    );
  }
  const { rows } = loaded;
  const labelOf = (row: unknown) => {
    const learnerId = (row as { learner_id: string }).learner_id;
    return `Learner ${rows.indexOf(row) + 1} (${learnerId.slice(0, 8)})`;
  };
  return <AttendanceCommittedMarks rows={rows} learnerLabelOf={labelOf} />;
}
