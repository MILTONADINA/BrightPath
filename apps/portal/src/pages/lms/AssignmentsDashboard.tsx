/**
 * Assignments Dashboard (staff) — Feature 64 US-64.1.
 * Lists assignments with a class filter; "Publish" opens a confirmation showing the due
 * time in school-local time and, once committed, the server-derived audience count. The
 * delivery panel shows per-recipient state for a publication made here. Online-only (LB-18).
 * Feature 65: "New assignment" opens the AssignmentAuthoringForm (draft -> publish with an
 * immutable policy version); the backend decides every create/publish (deny-by-default).
 */
import { useMemo, useState } from 'react';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Paper from '@mui/material/Paper';
import Card from '@mui/material/Card';
import CardContent from '@mui/material/CardContent';
import CardHeader from '@mui/material/CardHeader';
import FormControl from '@mui/material/FormControl';
import InputLabel from '@mui/material/InputLabel';
import MenuItem from '@mui/material/MenuItem';
import Select from '@mui/material/Select';
import Table from '@mui/material/Table';
import TableBody from '@mui/material/TableBody';
import TableCell from '@mui/material/TableCell';
import TableHead from '@mui/material/TableHead';
import TableRow from '@mui/material/TableRow';
import Typography from '@mui/material/Typography';
import PublishIcon from '@mui/icons-material/Publish';
import AddIcon from '@mui/icons-material/Add';
import { PageHeader } from '@/components/shared/PageHeader';
import { useTeacherAssignments } from '@/hooks/useAssignments';
import { useTenantConfig } from '@/hooks/useTenantConfig';
import { useOnlineStatus } from '@/hooks/useOnlineStatus';
import { useCapabilities } from '@/hooks/useCapabilities';
import { AssignmentAuthoringForm } from '@/components/lms/assignment-model/AssignmentAuthoringForm';
import { TOUCH_TARGET_SX } from '@/components/lms/assignment-model/LmsModelStates.helpers';
import type { JourneyPublication } from '@/hooks/queries/useLmsAssignmentJourney';
import { PublishConfirmDialog, type PublishTarget } from '@/components/lms/assignment-journey/PublishConfirmDialog';
import { DeliveryStatusPanel } from '@/components/lms/assignment-journey/DeliveryStatusPanel';
import { formatSchoolLocal } from '@/components/lms/assignment-journey/journeyLabels';
import {
  JourneyEmptyState,
  JourneyErrorNotice,
  JourneyLoadingSkeleton,
  JourneyOfflineNotice,
} from '@/components/lms/assignment-journey/JourneyStateNotice';

import { ParticipationPanel } from "./ParticipationPanel";
import { LmsOfflineBanner } from "@/components/lms-offline/LmsOfflineBanner";
import { AssignmentsDashboardOfflineSection } from "@/components/lms-offline/sections/AssignmentsDashboardOfflineSection";

// Shape GET /assignments returns today (Prisma relations `courses` and `classes`).
// `published_version` is read if the backend projects it; otherwise 0 is sent and a
// stale-version answer tells the teacher a newer version already exists (open question).
interface Assignment {
  id: string;
  title: string;
  status?: string;
  due_date?: string | null;
  class_id?: string | null;
  published_version?: number | null;
  courses?: { course_name?: string } | null;
  classes?: { name?: string } | null;
}

const ALL_CLASSES = '__all__';

export default function AssignmentsDashboard() {
  const online = useOnlineStatus();
  const { locale } = useTenantConfig();
  const { data, isLoading, error, refetch } = useTeacherAssignments();
  const [classFilter, setClassFilter] = useState(ALL_CLASSES);
  const [target, setTarget] = useState<PublishTarget | null>(null);
  const [published, setPublished] = useState<Record<string, JourneyPublication>>({});
  const [panelFor, setPanelFor] = useState<string | null>(null);
  const [authoring, setAuthoring] = useState(false);
  // Presentation only: the backend decides create/publish with role + exact-capability checks.
  const canAuthor = useCapabilities().canAccessRoute('/teacher/assignments');

  const assignments = useMemo(() => (data ?? []) as Assignment[], [data]);
  const classes = useMemo(() => {
    const seen = new Map<string, string>();
    for (const a of assignments) if (a.class_id) seen.set(a.class_id, a.classes?.name || 'Unnamed class');
    return [...seen.entries()];
  }, [assignments]);
  const visible = classFilter === ALL_CLASSES ? assignments : assignments.filter((a) => a.class_id === classFilter);

  const onPublished = (assignmentId: string, publication: JourneyPublication) => {
    setPublished((prev) => ({ ...prev, [assignmentId]: publication }));
    setPanelFor(assignmentId);
  };

  const openPublish = (a: Assignment) =>
    setTarget({
      id: a.id,
      title: a.title,
      className: a.classes?.name ?? null,
      dueAt: a.due_date ?? null,
      knownVersion: published[a.id]?.version ?? a.published_version ?? 0,
    });

  const panelAssignment = panelFor ? assignments.find((a) => a.id === panelFor) : undefined;
  const panelPublication = panelFor ? published[panelFor] : undefined;

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
      <LmsOfflineBanner />
      <PageHeader title="Assignments" description="Publish assignments to your classes and follow delivery" />

      {!online && <JourneyOfflineNotice />}

      {canAuthor && !authoring && (
        <Box sx={{ display: 'flex', justifyContent: 'flex-end' }}>
          <Button variant="contained" startIcon={<AddIcon />} disabled={!online} onClick={() => setAuthoring(true)} sx={TOUCH_TARGET_SX}>
            New assignment
          </Button>
        </Box>
      )}
      {authoring && (
        <Paper variant="outlined" sx={{ p: { xs: 2, md: 3 } }}>
          <AssignmentAuthoringForm onCancel={() => setAuthoring(false)} />
        </Paper>
      )}

      <Card variant="outlined">
        <CardHeader
          title="Assignments"
          subheader={isLoading ? 'Loading…' : `${visible.length} assignment${visible.length === 1 ? '' : 's'}`}
          action={
            classes.length > 0 && (
              <FormControl size="small" sx={{ minWidth: 200 }}>
                <InputLabel id="assignment-class-filter">Class</InputLabel>
                <Select labelId="assignment-class-filter" label="Class" value={classFilter} onChange={(e) => setClassFilter(e.target.value)}>
                  <MenuItem value={ALL_CLASSES}>All classes</MenuItem>
                  {classes.map(([id, name]) => <MenuItem key={id} value={id}>{name}</MenuItem>)}
                </Select>
              </FormControl>
            )
          }
        />
        <CardContent>
          {isLoading && <JourneyLoadingSkeleton label="Loading assignments" />}
          {!isLoading && error && (
            <JourneyErrorNotice
              error={error}
              onRetry={() => void refetch()}
              fallbackTitle="Could not load assignments"
              copy={{ denied: 'You are not assigned to this class.' }}
            />
          )}
          {!isLoading && !error && visible.length === 0 && (
            <JourneyEmptyState message="No assignments yet" detail="Assignments you create for your classes appear here." />
          )}
          {!isLoading && !error && visible.length > 0 && (
            <Table aria-label="Assignments">
              <TableHead>
                <TableRow>
                  <TableCell>Title</TableCell>
                  <TableCell>Course</TableCell>
                  <TableCell>Class</TableCell>
                  <TableCell>Due (school time)</TableCell>
                  <TableCell>Status</TableCell>
                  <TableCell align="right">Actions</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {visible.map((a) => {
                  const publication = published[a.id];
                  return (
                    <TableRow key={a.id}>
                      <TableCell sx={{ fontWeight: 500 }}>{a.title}</TableCell>
                      <TableCell>{a.courses?.course_name || '—'}</TableCell>
                      <TableCell>{a.classes?.name || '—'}</TableCell>
                      <TableCell>{formatSchoolLocal(a.due_date, locale.timezone)}</TableCell>
                      <TableCell>
                        <Typography variant="body2">
                          {publication ? `Published (version ${publication.version})` : a.status || 'draft'}
                        </Typography>
                      </TableCell>
                      <TableCell align="right">
                        <Box sx={{ display: 'inline-flex', gap: 1 }}>
                          {publication && (
                            <Button size="small" onClick={() => setPanelFor(a.id)} aria-label={`Show delivery status for ${a.title}`}>
                              Delivery
                            </Button>
                          )}
                          <Button
                            size="small"
                            variant="outlined"
                            startIcon={<PublishIcon aria-hidden />}
                            disabled={!online}
                            onClick={() => openPublish(a)}
                            aria-label={`Publish ${a.title}`}
                          >
                            Publish
                          </Button>
                        </Box>
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      {/* Feature 63 US-63.1: transparent, contestable participation indicators (teacher). */}
      <Card>
        <CardContent><ParticipationPanel /></CardContent>
      </Card>

      {panelFor && panelPublication && (
        <DeliveryStatusPanel
          assignmentId={panelFor}
          publicationId={panelPublication.publicationId}
          title={panelAssignment?.title ?? 'Assignment'}
        />
      )}

      <PublishConfirmDialog
        open={Boolean(target)}
        target={target}
        timeZone={locale.timezone}
        onClose={() => setTarget(null)}
        onPublished={onPublished}
      />
      <AssignmentsDashboardOfflineSection />
    </Box>
  );
}
