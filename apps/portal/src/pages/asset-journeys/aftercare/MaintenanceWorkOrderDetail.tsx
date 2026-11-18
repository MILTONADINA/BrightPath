/** US-58.3: work-order detail with parts, cost amount + currency and evidence. */
import Box from '@mui/material/Box';
import Chip from '@mui/material/Chip';
import Table from '@mui/material/Table';
import TableBody from '@mui/material/TableBody';
import TableCell from '@mui/material/TableCell';
import TableHead from '@mui/material/TableHead';
import TableRow from '@mui/material/TableRow';
import Typography from '@mui/material/Typography';
import type { WorkOrderRecord } from '@/lib/api/asset-journeys-aftercare';

export function MaintenanceWorkOrderDetail({ order }: { order: WorkOrderRecord }) {
  const parts = Array.isArray(order.parts) ? order.parts : [];
  return (
    <Box component="section" aria-labelledby={`asj-wo-${order.id}`} sx={{ display: 'grid', gap: 1 }}>
      <Box sx={{ display: 'flex', gap: 1, alignItems: 'center', flexWrap: 'wrap' }}>
        <Typography id={`asj-wo-${order.id}`} variant="h6" component="h3">
          Work order
        </Typography>
        <Chip
          size="small"
          label={order.state === 'ACCEPTED' ? 'Accepted' : 'Awaiting independent acceptance'}
          color={order.state === 'ACCEPTED' ? 'success' : 'warning'}
        />
      </Box>
      <Box component="dl" sx={{ display: 'grid', gridTemplateColumns: 'max-content 1fr', columnGap: 2, rowGap: 0.5, m: 0 }}>
        <Typography component="dt" variant="body2" color="text.secondary">Reference</Typography>
        <Typography component="dd" variant="body2" sx={{ m: 0 }}>{order.id}</Typography>
        <Typography component="dt" variant="body2" color="text.secondary">Asset</Typography>
        <Typography component="dd" variant="body2" sx={{ m: 0 }}>{order.asset_id}</Typography>
        <Typography component="dt" variant="body2" color="text.secondary">Performer</Typography>
        <Typography component="dd" variant="body2" sx={{ m: 0 }}>{order.performer_id}</Typography>
        <Typography component="dt" variant="body2" color="text.secondary">Cost</Typography>
        {/* Exact decimal string with its own currency; never converted or summed. */}
        <Typography component="dd" variant="body2" sx={{ m: 0 }}>
          {order.cost_amount} {order.cost_currency}
        </Typography>
        <Typography component="dt" variant="body2" color="text.secondary">Evidence reference</Typography>
        <Typography component="dd" variant="body2" sx={{ m: 0 }}>{order.evidence_ref}</Typography>
        <Typography component="dt" variant="body2" color="text.secondary">Resolution</Typography>
        <Typography component="dd" variant="body2" sx={{ m: 0 }}>
          {order.resolution ?? 'Not recorded'}
        </Typography>
      </Box>
      {parts.length === 0 ? (
        <Typography variant="body2" color="text.secondary">No parts recorded.</Typography>
      ) : (
        <Table size="small" aria-label="Work order parts">
          <TableHead>
            <TableRow>
              <TableCell>Part</TableCell>
              <TableCell align="right">Quantity</TableCell>
              <TableCell>Unit</TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {parts.map((p, i) => (
              <TableRow key={`${p.name}-${i}`}>
                <TableCell>{p.name}</TableCell>
                <TableCell align="right">{p.quantity}</TableCell>
                <TableCell>{p.unit}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      )}
    </Box>
  );
}
