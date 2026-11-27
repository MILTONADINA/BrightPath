/**
 * Prerequisite graph editor (feature 67, FR-014, US-67.6). Edits the edge set
 * of one course and saves it as a new graph version through
 * PUT /lms/courses/:id/prerequisites with compare-and-set on `baseVersion`.
 * Cycle detection is the server's: a `LMS.PREREQUISITE.CYCLE` refusal is shown
 * with the offending edge it names, and a version conflict asks for a reload.
 * Reordering modules is not offered here and never affects access.
 */

import { useRef, useState } from 'react';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import MenuItem from '@mui/material/MenuItem';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import { useSaveLmsPrerequisiteGraph } from '@/hooks/queries/useLmsUnlocking';
import { newLmsIntentId } from '@/lib/api/lms/topics';
import { LMS_GRAPH_EDGES_MAX, type LmsPrerequisiteEdge } from '@/lib/api/lms/unlocking';
import { describeLmsFailure, useLmsOnline } from '../topics/lmsDiscussionErrors';

export interface PrerequisiteModuleOption {
  id: string;
  label: string;
}

export interface PrerequisiteGraphEditorProps {
  courseId: string;
  organizationId: string;
  /** The server graph version the edges were loaded from (0 when none is saved). */
  baseVersion: number;
  modules: readonly PrerequisiteModuleOption[];
  initialEdges?: readonly LmsPrerequisiteEdge[];
  onSaved?: (graphVersion: number) => void;
}

function cycleEdge(details: Record<string, unknown> | null): LmsPrerequisiteEdge | null {
  const edge = details?.edge;
  if (typeof edge !== 'object' || edge === null) return null;
  const { module_id, requires_module_id } = edge as Record<string, unknown>;
  return typeof module_id === 'string' && typeof requires_module_id === 'string'
    ? { module_id, requires_module_id }
    : null;
}

export function PrerequisiteGraphEditor({
  courseId,
  organizationId,
  baseVersion,
  modules,
  initialEdges = [],
  onSaved,
}: PrerequisiteGraphEditorProps) {
  const [edges, setEdges] = useState<LmsPrerequisiteEdge[]>([...initialEdges]);
  const [moduleId, setModuleId] = useState('');
  const [requiresId, setRequiresId] = useState('');
  const [savedVersion, setSavedVersion] = useState<number | null>(null);
  const [announcement, setAnnouncement] = useState('');
  const intent = useRef<{ key: string; id: string } | null>(null);
  const online = useLmsOnline();
  const save = useSaveLmsPrerequisiteGraph();
  const failure = save.error ? describeLmsFailure(save.error) : null;
  const cycle = failure?.kind === 'cycle' ? cycleEdge(failure.details) : null;
  const label = (id: string) => modules.find((m) => m.id === id)?.label ?? `Module ${id.slice(0, 8)}`;

  const duplicate = edges.some((e) => e.module_id === moduleId && e.requires_module_id === requiresId);
  const canAdd = Boolean(moduleId && requiresId) && !duplicate && edges.length < LMS_GRAPH_EDGES_MAX && savedVersion === null;
  const canSave = online && !save.isPending && savedVersion === null;

  const add = () => {
    if (!canAdd) return;
    setEdges((current) => [...current, { module_id: moduleId, requires_module_id: requiresId }]);
    setAnnouncement(`Added: ${label(moduleId)} requires ${label(requiresId)}.`);
    setModuleId('');
    setRequiresId('');
    save.reset();
  };

  const remove = (edge: LmsPrerequisiteEdge) => {
    setEdges((current) => current.filter((e) => e !== edge));
    setAnnouncement(`Removed: ${label(edge.module_id)} requires ${label(edge.requires_module_id)}.`);
    save.reset();
  };

  const submit = () => {
    if (!canSave) return;
    const key = JSON.stringify({ baseVersion, edges });
    if (!intent.current || intent.current.key !== key) {
      intent.current = { key, id: newLmsIntentId() };
    }
    save.mutate(
      { courseId, organizationId, baseVersion, edges, intentId: intent.current.id },
      {
        onSuccess: (result) => {
          setSavedVersion(result.graph_version);
          setAnnouncement(`Prerequisites saved as graph version ${result.graph_version}.`);
          onSaved?.(result.graph_version);
        },
        onError: () => setAnnouncement(''),
      },
    );
  };

  return (
    <Box component="section" aria-labelledby={`lms-graph-heading-${courseId}`} sx={{ display: 'grid', gap: 2 }}>
      <Typography id={`lms-graph-heading-${courseId}`} component="h2" variant="h6">
        Module prerequisites
      </Typography>
      <Typography variant="body2" color="text.secondary">
        Editing version {baseVersion}. A module opens only after each module it requires is completed.
      </Typography>
      <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 2, alignItems: 'flex-start' }}>
        <TextField select label="Module" value={moduleId} onChange={(e) => setModuleId(e.target.value)} sx={{ minWidth: 200 }}>
          {modules.map((m) => <MenuItem key={m.id} value={m.id}>{m.label}</MenuItem>)}
        </TextField>
        <TextField select label="Requires" value={requiresId} onChange={(e) => setRequiresId(e.target.value)} sx={{ minWidth: 200 }}>
          {modules.map((m) => <MenuItem key={m.id} value={m.id}>{m.label}</MenuItem>)}
        </TextField>
        <Button variant="outlined" onClick={add} disabled={!canAdd} sx={{ mt: 1 }}>
          Add prerequisite
        </Button>
      </Box>
      {duplicate && <Typography variant="body2">That prerequisite is already in the list.</Typography>}
      {edges.length === 0 ? (
        <Typography variant="body2">No prerequisites. Every module is open.</Typography>
      ) : (
        <Box component="ul" aria-label="Prerequisites" sx={{ listStyle: 'none', p: 0, m: 0, display: 'grid', gap: 1 }}>
          {edges.map((edge) => {
            const isCycle = cycle?.module_id === edge.module_id && cycle?.requires_module_id === edge.requires_module_id;
            const text = `${label(edge.module_id)} requires ${label(edge.requires_module_id)}`;
            return (
              <Box
                component="li"
                key={`${edge.module_id}>${edge.requires_module_id}`}
                sx={{ display: 'flex', alignItems: 'center', gap: 1, p: 1, border: isCycle ? 2 : 1, borderColor: isCycle ? 'error.main' : 'divider', borderRadius: 1 }}
              >
                <Typography sx={{ flex: 1 }}>
                  {text}
                  {isCycle ? ' — closes a cycle' : ''}
                </Typography>
                <Button size="small" onClick={() => remove(edge)} disabled={savedVersion !== null} aria-label={`Remove: ${text}`}>
                  Remove
                </Button>
              </Box>
            );
          })}
        </Box>
      )}
      {!online && <Alert severity="warning">You are offline. Prerequisites are saved online only; nothing is queued.</Alert>}
      {failure && (
        <Alert severity={failure.kind === 'unavailable' ? 'info' : 'error'} data-error-code={failure.code}>
          {failure.message}
          {cycle && ` The edge “${label(cycle.module_id)} requires ${label(cycle.requires_module_id)}” closes the cycle. Remove or change it, then save again.`}
        </Alert>
      )}
      {savedVersion !== null && <Alert severity="success">Saved as graph version {savedVersion}.</Alert>}
      <Box role="status" aria-live="polite" sx={{ position: 'absolute', width: 1, height: 1, overflow: 'hidden', clip: 'rect(0 0 0 0)' }}>
        {announcement}
      </Box>
      <Box>
        <Button variant="contained" onClick={submit} disabled={!canSave}>
          {save.isPending ? 'Saving…' : 'Save prerequisites'}
        </Button>
      </Box>
    </Box>
  );
}

export default PrerequisiteGraphEditor;
