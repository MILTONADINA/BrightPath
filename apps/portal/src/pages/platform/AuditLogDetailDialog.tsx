import Box from "@mui/material/Box";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { format } from "date-fns";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

interface AuditLog {
  id: string;
  created_at: string;
  action: string;
  entity_type?: string;
  entity_id?: string;
  user_id?: string;
  tenant_id?: string;
  ip_address?: string | null;
  user_agent?: string | null;
  old_values?: Record<string, unknown> | null;
  new_values?: Record<string, unknown> | null;
  metadata?: Record<string, unknown> | null;
  /** FR-002: the operator view is redacted; payload fields are absent. */
  payload_redacted?: boolean;
}

interface AuditLogDetailDialogProps {
  selectedLog: AuditLog | null;
  onClose: () => void;
}

const REDACTED_LABEL = "Redacted (operator view)";

export function AuditLogDetailDialog({ selectedLog, onClose }: AuditLogDetailDialogProps) {
  const redacted = selectedLog?.payload_redacted === true;
  return (
    <Dialog open={!!selectedLog} onOpenChange={() => onClose()}>
      <DialogContent maxWidth="lg" sx={{ '& .MuiDialog-paper': { maxHeight: '80vh', overflowY: 'auto' } }}>
        <DialogHeader>
          <DialogTitle>Audit Log Details</DialogTitle>
          <DialogDescription>Complete information about this audit log entry</DialogDescription>
        </DialogHeader>
        {selectedLog && (
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
            <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: 2 }}>
              <Box>
                <Label sx={{ fontSize: '0.75rem', color: 'text.secondary' }}>Timestamp</Label>
                <Box component="p" sx={{ fontFamily: 'monospace', fontSize: '0.875rem' }}>
                  {format(new Date(selectedLog.created_at), "PPpp")}
                </Box>
              </Box>
              <Box>
                <Label sx={{ fontSize: '0.75rem', color: 'text.secondary' }}>Action</Label>
                <Badge>{selectedLog.action}</Badge>
              </Box>
              <Box>
                <Label sx={{ fontSize: '0.75rem', color: 'text.secondary' }}>Entity Type</Label>
                <Box component="p">{selectedLog.entity_type || "N/A"}</Box>
              </Box>
              <Box>
                <Label sx={{ fontSize: '0.75rem', color: 'text.secondary' }}>Entity ID</Label>
                <Box component="p" sx={{ fontFamily: 'monospace', fontSize: '0.875rem' }}>{selectedLog.entity_id || "N/A"}</Box>
              </Box>
              <Box>
                <Label sx={{ fontSize: '0.75rem', color: 'text.secondary' }}>User ID</Label>
                <Box component="p" sx={{ fontFamily: 'monospace', fontSize: '0.875rem' }}>{selectedLog.user_id || "System"}</Box>
              </Box>
              <Box>
                <Label sx={{ fontSize: '0.75rem', color: 'text.secondary' }}>Tenant ID</Label>
                <Box component="p" sx={{ fontFamily: 'monospace', fontSize: '0.875rem' }}>{selectedLog.tenant_id || "N/A"}</Box>
              </Box>
              <Box>
                <Label sx={{ fontSize: '0.75rem', color: 'text.secondary' }}>IP Address</Label>
                <Box component="p" sx={{ fontFamily: 'monospace', fontSize: '0.875rem' }}>{redacted ? REDACTED_LABEL : (selectedLog.ip_address || "N/A")}</Box>
              </Box>
              <Box>
                <Label sx={{ fontSize: '0.75rem', color: 'text.secondary' }}>User Agent</Label>
                <Box component="p" sx={{ fontSize: '0.875rem' }}>{redacted ? REDACTED_LABEL : (selectedLog.user_agent || "N/A")}</Box>
              </Box>
            </Box>
            {selectedLog.old_values && Object.keys(selectedLog.old_values).length > 0 && (
              <Box>
                <Label sx={{ fontSize: '0.75rem', color: 'text.secondary' }}>Old Values</Label>
                <Box component="pre" sx={{ mt: 0.5, p: 1.5, bgcolor: 'action.hover', borderRadius: 1, fontSize: '0.75rem', overflowX: 'auto' }}>
                  {JSON.stringify(selectedLog.old_values, null, 2)}
                </Box>
              </Box>
            )}
            {selectedLog.new_values && Object.keys(selectedLog.new_values).length > 0 && (
              <Box>
                <Label sx={{ fontSize: '0.75rem', color: 'text.secondary' }}>New Values</Label>
                <Box component="pre" sx={{ mt: 0.5, p: 1.5, bgcolor: 'action.hover', borderRadius: 1, fontSize: '0.75rem', overflowX: 'auto' }}>
                  {JSON.stringify(selectedLog.new_values, null, 2)}
                </Box>
              </Box>
            )}
            {selectedLog.metadata && Object.keys(selectedLog.metadata).length > 0 && (
              <Box>
                <Label sx={{ fontSize: '0.75rem', color: 'text.secondary' }}>Metadata</Label>
                <Box component="pre" sx={{ mt: 0.5, p: 1.5, bgcolor: 'action.hover', borderRadius: 1, fontSize: '0.75rem', overflowX: 'auto' }}>
                  {JSON.stringify(selectedLog.metadata, null, 2)}
                </Box>
              </Box>
            )}
          </Box>
        )}
      </DialogContent>
    </Dialog>
  );
}
