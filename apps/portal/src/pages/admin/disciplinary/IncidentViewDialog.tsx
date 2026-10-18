import { formatDbDate } from '@/lib/db-calendar-date';
import { Badge } from '@/components/ui/badge';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import Box from "@mui/material/Box";
import { type Incident } from './disciplinaryConstants';

interface IncidentViewDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  incident: Incident | null;
}

function Field({ label, value }: { label: string; value: string }) {
  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 0.5 }}>
      <Box component="span" sx={{ fontSize: '0.75rem', fontWeight: 600, color: 'text.secondary' }}>
        {label}
      </Box>
      <Box component="span" sx={{ fontSize: '0.875rem' }}>{value || '-'}</Box>
    </Box>
  );
}

export function IncidentViewDialog({ open, onOpenChange, incident }: IncidentViewDialogProps) {
  const studentName = incident?.students
    ? `${incident.students.first_name ?? ''} ${incident.students.last_name ?? ''}`.trim()
    : '';

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent sx={{ maxWidth: { sm: 'lg' }, maxHeight: '90vh', overflowY: 'auto' }}>
        <DialogHeader>
          <DialogTitle>Incident Details</DialogTitle>
          <DialogDescription>Read-only view of the reported behavior incident</DialogDescription>
        </DialogHeader>

        {incident && (
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
              <Badge variant="outline">{incident.status}</Badge>
              <Badge variant="destructive">{incident.severity}</Badge>
            </Box>
            <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 2 }}>
              <Field label="Student" value={studentName || incident.student_id} />
              <Field
                label="Date"
                value={incident.incident_date ? formatDbDate(incident.incident_date, 'MMM dd, yyyy') : ''}
              />
              <Field label="Category" value={incident.category} />
              <Field label="Location" value={incident.location ?? ''} />
            </Box>
            <Field label="Description" value={incident.description} />
            <Field label="Witnesses" value={incident.witnesses ?? ''} />
          </Box>
        )}
      </DialogContent>
    </Dialog>
  );
}
