import SaveIcon from "@mui/icons-material/Save";
import Alert from "@mui/material/Alert";
import TextField from "@mui/material/TextField";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import Box from "@mui/material/Box";
import type { BuilderReport } from "./custom-report-model";

interface DataSource {
  id: string;
  name: string;
  columns: string[];
}

interface ReportBuilderDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  editing: BuilderReport | null;
  onEditingChange: (report: BuilderReport) => void;
  onSave: (report: BuilderReport) => void;
  dataSources: DataSource[];
  schools?: { id: string; name: string }[];
  /** Shown when the save failed; the dialog stays open. */
  problem?: string | null;
  saving?: boolean;
}

export function ReportBuilderDialog({
  open,
  onOpenChange,
  editing,
  onEditingChange,
  onSave,
  dataSources,
  schools = [],
  problem = null,
  saving = false,
}: ReportBuilderDialogProps) {
  const getDataSourceColumns = (sourceId: string) => {
    return dataSources.find(s => s.id === sourceId)?.columns || [];
  };

  const toggleColumn = (column: string) => {
    if (!editing) return;
    const columns = editing.columns.includes(column)
      ? editing.columns.filter(c => c !== column)
      : [...editing.columns, column];
    onEditingChange({ ...editing, columns });
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent sx={{ maxWidth: '2xl' }}>
        <DialogHeader>
          <DialogTitle>{editing?.id.startsWith("report-") ? "New" : "Edit"} Report</DialogTitle>
        </DialogHeader>
        {editing && (
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
            <TextField
              select label="School" value={editing.tenant_id ?? ""}
              onChange={(e) => onEditingChange({ ...editing, tenant_id: e.target.value })}
              slotProps={{ select: { native: true }, inputLabel: { shrink: true } }}
            >
              <option value="">Choose a school</option>
              {schools.map((school) => <option key={school.id} value={school.id}>{school.name}</option>)}
            </TextField>
            <TextField
              label="Report Name" value={editing.name}
              onChange={(e) => onEditingChange({ ...editing, name: e.target.value })}
              slotProps={{ htmlInput: { maxLength: 200 } }}
            />
            <TextField
              select label="Data Source" value={editing.data_source}
              onChange={(e) => onEditingChange({ ...editing, data_source: e.target.value, columns: [] })}
              slotProps={{ select: { native: true } }}
            >
              {dataSources.map((source) => <option key={source.id} value={source.id}>{source.name}</option>)}
            </TextField>
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
              <Label>Description</Label>
              <Input value={editing.description} onChange={(e) => onEditingChange({ ...editing, description: e.target.value })} />
            </Box>
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
              <Label>Columns</Label>
              <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 1 }}>
                {getDataSourceColumns(editing.data_source).map((col) => (
                  <Box key={col} sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
                    <Checkbox
                      checked={editing.columns.includes(col)}
                      onCheckedChange={() => toggleColumn(col)}
                      id={`col-${col}`}
                    />
                    <label htmlFor={`col-${col}`} style={{ fontSize: '0.875rem' }}>{col}</label>
                  </Box>
                ))}
              </Box>
            </Box>
          </Box>
        )}
        {problem && <Alert severity="error">{problem}</Alert>}
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button>
          <Button
            disabled={saving || !editing?.tenant_id || !editing.name.trim() || editing.columns.length === 0}
            onClick={() => editing && onSave(editing)}
          >
            <SaveIcon sx={{ height: 16, width: 16, mr: 0.5 }} /> Save Report
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
