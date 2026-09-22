import { useMemo, useState } from 'react';
import { Alert, Box, Button, Chip, Stack, TextField, ToggleButton, ToggleButtonGroup, Typography } from '@mui/material';
import type { Graph, Node } from './model';

export function GraphView({ graph, current }: { graph: Graph; current?: string }) {
  const [mode, setMode] = useState('setup');
  const [query, setQuery] = useState('');
  const [selected, setSelected] = useState<string | null>(null);
  const nodes = useMemo(() => new Map(graph.nodes.map(node => [node.id, node])), [graph]);
  const matches = graph.nodes.filter(node => {
    const scope = mode === 'all' || (mode === 'setup'
      ? node.id.startsWith('GRAPH-') : node.kind !== 'artifact' && !node.id.startsWith('GRAPH-'));
    return scope && `${node.id} ${node.label}`.toLowerCase().includes(query.toLowerCase());
  });
  const visible = matches.slice(0, 100);
  const visibleIds = new Set(visible.map(node => node.id));
  const levels = new Map<string, number>();
  const level = (node: Node, visiting = new Set<string>()): number => {
    if (levels.has(node.id)) return levels.get(node.id)!;
    if (visiting.has(node.id)) return 0;
    const next = new Set(visiting).add(node.id);
    const parents = node.requires.filter(id => visibleIds.has(id)).map(id => nodes.get(id)!);
    const value = parents.length ? 1 + Math.max(...parents.map(parent => level(parent, next))) : 0;
    levels.set(node.id, value);
    return value;
  };
  const columns = new Map<number, number>();
  const positions = new Map(visible.map(node => {
    const row = level(node);
    const column = columns.get(row) ?? 0;
    columns.set(row, column + 1);
    return [node.id, { x: 24 + column * 260, y: 24 + row * 130 }];
  }));
  const width = Math.max(780, ...[...columns.values()].map(count => count * 260 + 24));
  const height = Math.max(350, (Math.max(0, ...levels.values()) + 1) * 130 + 24);
  const detail = selected ? nodes.get(selected) : undefined;
  return <Stack spacing={2}>
    <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2} justifyContent="space-between">
      <ToggleButtonGroup size="small" exclusive value={mode} aria-label="Graph scope"
        onChange={(_, value) => { if (value) setMode(value); }}>
        <ToggleButton value="setup">Graph setup</ToggleButton><ToggleButton value="work">Product work</ToggleButton>
        <ToggleButton value="all">All nodes</ToggleButton>
      </ToggleButtonGroup>
      <TextField size="small" label="Search nodes" value={query} onChange={event => setQuery(event.target.value)} />
    </Stack>
    <Typography variant="caption" color="text.secondary">
      {visible.length} of {matches.length} matching nodes · {graph.total_nodes} total · arrows run from prerequisite to dependent.
      {' '}Source availability is not completion. Select a node for its requirements.
    </Typography>
    {matches.length > visible.length && <Alert severity="info">The canvas is limited to 100 nodes. Narrow your search to inspect the remaining matches.</Alert>}
    <Box sx={{ overflow: 'auto', maxHeight: 580, border: '1px solid', borderColor: 'divider', borderRadius: 2, bgcolor: '#f8fafc' }}>
      <svg width={width} height={height} role="group" aria-label="Dependency graph">
        <defs><marker id="arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
          <path d="M 0 0 L 10 5 L 0 10 z" fill="#94a3b8" /></marker></defs>
        {visible.flatMap(node => node.requires.filter(id => positions.has(id)).map(parent => {
          const a = positions.get(parent)!; const b = positions.get(node.id)!;
          return <path key={`${parent}:${node.id}`} d={`M ${a.x + 115} ${a.y + 78} C ${a.x + 115} ${a.y + 108}, ${b.x + 115} ${b.y - 30}, ${b.x + 115} ${b.y}`}
            fill="none" stroke="#94a3b8" strokeWidth="1.5" markerEnd="url(#arrow)" />;
        }))}
        {visible.map(node => { const p = positions.get(node.id)!; const active = node.id === current;
          return <g key={node.id} transform={`translate(${p.x}, ${p.y})`} role="button" tabIndex={0}
            aria-label={`Inspect ${node.id}`} onClick={() => setSelected(node.id)}
            onKeyDown={event => { if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); setSelected(node.id); } }} style={{ cursor: 'pointer' }}>
            <rect width="230" height="78" rx="10" fill={active ? '#eef2ff' : '#fff'}
              stroke={selected === node.id ? '#1d4ed8' : active ? '#6366f1' : '#cbd5e1'} strokeWidth={active || selected === node.id ? 2 : 1} />
            <text x="13" y="25" fontSize="12" fontWeight="700" fill="#172554">{node.id.length > 28 ? node.id.slice(0, 26) + '…' : node.id}</text>
            <text x="13" y="46" fontSize="11" fill="#475569">{node.label.length > 33 ? node.label.slice(0, 31) + '…' : node.label}</text>
            <text x="13" y="64" fontSize="10" fill={active ? '#4338ca' : '#64748b'}>{active ? 'RETAINED CURRENT TASK' : `${node.kind.toUpperCase()} · ${node.authority}`}</text>
          </g>;
        })}
      </svg>
    </Box>
    {!visible.length && <Alert severity="info">No matching nodes.</Alert>}
    {detail && <Box sx={{ p: 2, bgcolor: '#f8fafc', borderRadius: 2 }}>
      <Typography fontWeight={700}>{detail.id}</Typography><Typography>{detail.label}</Typography>
      <Typography variant="body2" sx={{ my: 1 }}>Declared gaps: {detail.gaps.join('; ') || 'None declared — not proof of completion'}</Typography>
      <Typography variant="caption">Requires</Typography>
      <Stack direction="row" useFlexGap flexWrap="wrap" gap={1} sx={{ mt: 1 }}>
        {detail.requires.map(id => <Chip key={id} size="small" label={id} onClick={() => setSelected(id)} />)}
        {!detail.requires.length && <Typography variant="body2">No declared prerequisites</Typography>}
      </Stack><Button size="small" onClick={() => setSelected(null)} sx={{ mt: 1 }}>Close details</Button>
    </Box>}
  </Stack>;
}
