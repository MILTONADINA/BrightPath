/**
 * Course-scoped "Module access" section (feature 67, FR-014, US-67.6).
 *
 * OPEN QUESTION (OQ-67-P6): the spec declares only DiscussionForums and
 * ForumDetail as surfaces and no course page, so this section is mounted
 * inside DiscussionForums, keyed by the course the user selects from the
 * courses of the forums the server returned. No new route is added. Whether
 * module access belongs on a course surface instead is for the product owner.
 *
 * Every control is driven by the server: the unlock list always renders the
 * server's computed state; the prerequisite editor renders only when the
 * unlock-state read lists `lms.unlocking.graph.write`, seeded from
 * GET /lms/courses/:id/prerequisites (its `graph_version` is the editor's
 * compare-and-set base); the keyboard-operable override dialog and the
 * override history render only with `lms.unlocking.override`. A missing
 * capability list grants nothing (deny by default).
 */

import { useState } from 'react';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import MenuItem from '@mui/material/MenuItem';
import Skeleton from '@mui/material/Skeleton';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import { useLmsPrerequisiteGraph, useLmsUnlockState } from '@/hooks/queries/useLmsUnlocking';
import { hasUnlockingCap, LMS_UNLOCKING_CAP } from '@/lib/api/lms/unlocking';
import { OverrideHistory } from './OverrideHistory';
import { PrerequisiteGraphEditor } from './PrerequisiteGraphEditor';
import { UnlockStateList } from './UnlockStateList';
import { moduleLabelFor } from './UnlockStateList.helpers';

export interface ModuleAccessCourse {
  id: string;
  label: string;
}

export interface ModuleAccessSectionProps {
  courses: readonly ModuleAccessCourse[];
  organizationId: string | null;
}

function CourseModuleAccess({ courseId, organizationId }: { courseId: string; organizationId: string }) {
  const state = useLmsUnlockState(courseId, organizationId);
  const canWrite = hasUnlockingCap(state.data, LMS_UNLOCKING_CAP.GRAPH_WRITE);
  const canOverride = hasUnlockingCap(state.data, LMS_UNLOCKING_CAP.OVERRIDE);
  const graph = useLmsPrerequisiteGraph(courseId, organizationId, canWrite);
  const [announcement, setAnnouncement] = useState('');
  const modules = (state.data?.modules ?? []).map((m) => ({
    id: m.module_id,
    label: moduleLabelFor(undefined, m.module_id),
  }));

  return (
    <Box sx={{ display: 'grid', gap: 3 }}>
      <UnlockStateList courseId={courseId} organizationId={organizationId} canOverride={canOverride} />
      {canWrite && graph.isLoading && <Skeleton variant="rectangular" height={80} aria-label="Loading prerequisites" />}
      {canWrite && graph.isError && (
        <Alert severity="error">The saved prerequisites could not be loaded, so they cannot be edited now.</Alert>
      )}
      {canWrite && graph.data && (
        <PrerequisiteGraphEditor
          // A new server graph version re-seeds the editor from the server.
          key={`${courseId}:${graph.data.graph_version}`}
          courseId={courseId}
          organizationId={organizationId}
          baseVersion={graph.data.graph_version}
          modules={modules}
          initialEdges={graph.data.edges}
          onSaved={(v) => setAnnouncement(`Prerequisites saved as graph version ${v}.`)}
        />
      )}
      {canOverride && <OverrideHistory courseId={courseId} organizationId={organizationId} />}
      <Box role="status" aria-live="polite" sx={{ position: 'absolute', width: 1, height: 1, overflow: 'hidden', clip: 'rect(0 0 0 0)' }}>
        {announcement}
      </Box>
    </Box>
  );
}

export function ModuleAccessSection({ courses, organizationId }: ModuleAccessSectionProps) {
  const [courseId, setCourseId] = useState('');
  const selected = courses.find((c) => c.id === courseId) ?? null;
  if (courses.length === 0) return null;

  return (
    <Box
      component="section"
      aria-labelledby="lms-module-access-section"
      sx={{ display: 'grid', gap: 2, borderTop: 1, borderColor: 'divider', pt: 3 }}
    >
      <Typography id="lms-module-access-section" component="h2" variant="h5">
        Course modules
      </Typography>
      <TextField
        select
        label="Course"
        value={selected ? selected.id : ''}
        onChange={(e) => setCourseId(e.target.value)}
        helperText="Choose a course to see which modules are open and what each one needs first."
        sx={{ maxWidth: 360 }}
      >
        {courses.map((c) => (
          <MenuItem key={c.id} value={c.id}>
            {c.label}
          </MenuItem>
        ))}
      </TextField>
      {selected && !organizationId && (
        <Alert severity="info">Module access needs a school. Ask your school administrator to link your account.</Alert>
      )}
      {selected && organizationId && (
        <CourseModuleAccess key={selected.id} courseId={selected.id} organizationId={organizationId} />
      )}
    </Box>
  );
}

export default ModuleAccessSection;
