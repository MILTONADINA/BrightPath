import SaveIcon from "@mui/icons-material/Save";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import Box from "@mui/material/Box";
import type { ReportDefinition } from "@/hooks/usePlatform";

interface DataSource {
  id: string;
  name: string;
  columns: string[];
}

interface ReportBuilderDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  editing: ReportDefinition | null;
  onEditingChange: (report: ReportDefinition) => void;
  onSave: (report: ReportDefinition) => void;
  dataSources: DataSource[];
}

export function ReportBuilderDialog({
  open,
  onOpenChange,
  editing,
  onEditingChange,
  onSave,
  dataSources,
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
            <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 2 }}>
              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                <Label>Report Name</Label>
                <Input value={editing.name} onChange={(e) => onEditingChange({ ...editing, name: e.target.value })} />
              </Box>
              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                <Label>Data Source</Label>
                <Select value={editing.data_source} onValueChange={(v) => onEditingChange({ ...editing, data_source: v, columns: [] })}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {dataSources.map((source) => (
                      <SelectItem key={source.id} value={source.id}>{source.name}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </Box>
            </Box>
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
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button>
          <Button onClick={() => editing && onSave(editing)}>
            <SaveIcon sx={{ height: 16, width: 16, mr: 0.5 }} /> Save Report
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
