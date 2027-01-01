/**
 * Feature 88 FR-025: the university course catalogue. One person drafts, a
 * different person publishes and retires; the server enforces both. The buttons
 * only follow the capabilities the server reports.
 */
import { useState } from 'react';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Dialog from '@mui/material/Dialog';
import DialogActions from '@mui/material/DialogActions';
import DialogContent from '@mui/material/DialogContent';
import DialogTitle from '@mui/material/DialogTitle';
import LinearProgress from '@mui/material/LinearProgress';
import Typography from '@mui/material/Typography';
import { useIsOperationAdmitted } from '@/components/navigation/capability-projection/useCapabilityProjection';
import {
  createDraft, discardDraft, editDraft, publishDraft, retireCourse,
  type CourseFields, type CourseView,
} from '@/lib/api/university/course-catalogue';
import { ReadFailed, WriteRefused } from './CatalogueFailure';
import { CourseForm, type FormTarget } from './CourseForm';
import { CoursesTable } from './CoursesTable';
import { DraftsTable } from './DraftsTable';
import { useCourseCatalogueReads, useCourseCatalogueWrite } from './useCourseCatalogue';

export default function CourseCataloguePage() {
  const mayDraft = useIsOperationAdmitted('university.course.draft');
  const mayPublish = useIsOperationAdmitted('university.course.publish');
  const { courses, drafts, departments } = useCourseCatalogueReads();
  const [target, setTarget] = useState<FormTarget>(null);
  const [round, setRound] = useState(0);
  const [retiring, setRetiring] = useState<CourseView | null>(null);
  const { write, send } = useCourseCatalogueWrite(() => {
    setTarget(null);
    setRound((n) => n + 1);
  });

  const save = (fields: CourseFields, departmentId: string) => {
    if (target?.kind === 'draft') {
      const { id, revision } = target.row;
      const body = { ...fields, expected_revision: revision };
      send(['edit', id, body], (key) => editDraft(id, body, key));
      return;
    }
    const scope = target ? { course_id: target.row.id } : { department_id: departmentId };
    const body = { ...fields, ...scope };
    send(['create', body], (intent_id) => createDraft({ ...body, intent_id }));
  };

  const failed = [courses, drafts, departments].find((q) => q.isError && !q.isFetchNextPageError);
  const loading = [courses, drafts, departments].some((q) => q.isPending);
  const counts = courses.data?.pages[0]?.counts;

  const body = () => {
    if (failed) {
      return <ReadFailed error={failed.error} retry={() => {
        void courses.refetch(); void drafts.refetch(); void departments.refetch();
      }} />;
    }
    if (loading) return <LinearProgress aria-label="Loading courses" />;
    const courseRows = courses.data?.pages.flatMap((p) => p.items) ?? [];
    const draftRows = drafts.data?.pages.flatMap((p) => p.items) ?? [];
    const departmentRows = departments.data?.pages.flatMap((p) => p.items) ?? [];
    return (
      <>
        {counts && (
          <Box sx={{ display: 'flex', gap: 3, flexWrap: 'wrap' }}>
            <Typography>{`Published courses: ${counts.published}`}</Typography>
            <Typography>{`Drafts: ${counts.drafts}`}</Typography>
            <Typography>{`Retired: ${counts.retired}`}</Typography>
          </Box>
        )}
        {write.isError && <WriteRefused error={write.error} />}
        {mayDraft && (
          <CourseForm
            key={`${target?.row.id ?? 'new'}-${round}`}
            target={target}
            departments={departmentRows}
            moreDepartments={departments.hasNextPage}
            busy={write.isPending}
            onCancel={() => setTarget(null)}
            onSave={save}
          />
        )}
        <Typography variant="h6" component="h2">Drafts</Typography>
        {draftRows.length === 0 ? <Alert severity="info" role="status">No draft is open.</Alert> : (
          <DraftsTable drafts={draftRows} mayDraft={mayDraft} mayPublish={mayPublish} busy={write.isPending}
            onEdit={(row) => setTarget({ kind: 'draft', row })}
            onPublish={(row) => send(['publish', row.id, row.revision], (key) => publishDraft(row.id, row.revision, key))}
            onDiscard={(row) => send(['discard', row.id], (key) => discardDraft(row.id, key))} />
        )}
        {drafts.hasNextPage && (
          <Button onClick={() => void drafts.fetchNextPage()} sx={{ alignSelf: 'flex-start', minHeight: 48 }}>
            Load more drafts
          </Button>
        )}
        <Typography variant="h6" component="h2">Courses</Typography>
        {courseRows.length === 0 ? <Alert severity="info" role="status">No course is published yet.</Alert> : (
          <CoursesTable courses={courseRows} mayDraft={mayDraft} mayPublish={mayPublish} busy={write.isPending}
            onNewVersion={(row) => setTarget({ kind: 'version', row })} onRetire={setRetiring} />
        )}
        {courses.hasNextPage && (
          <Button onClick={() => void courses.fetchNextPage()} sx={{ alignSelf: 'flex-start', minHeight: 48 }}>
            Load more courses
          </Button>
        )}
      </>
    );
  };

  return (
    <Box sx={{ p: { xs: 2, md: 3 }, display: 'flex', flexDirection: 'column', gap: 2 }}>
      <Typography variant="h4" component="h1">Course catalogue</Typography>
      {body()}
      <Dialog open={retiring !== null} onClose={() => setRetiring(null)}>
        <DialogTitle>{`Retire ${retiring?.code ?? ''}?`}</DialogTitle>
        <DialogContent>
          The course takes no new section. Its history, sections and enrolments are kept.
          Any open draft of it is removed.
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setRetiring(null)} sx={{ minHeight: 48 }}>Cancel</Button>
          <Button color="warning" variant="contained" sx={{ minHeight: 48 }} onClick={() => {
            const id = retiring!.id;
            setRetiring(null);
            send(['retire', id], (key) => retireCourse(id, key));
          }}>
            Retire course
          </Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
}
