import Box from "@mui/material/Box";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

interface Contract {
  id: string;
  tenant_id: string;
  tenant_name: string;
  contract_number: string;
  type: "standard" | "enterprise" | "custom";
  start_date: string;
  end_date: string;
  value: number;
  currency?: string;
  payment_terms: string;
  sla_level: "basic" | "premium" | "enterprise";
  status: "active" | "expiring" | "expired" | "pending";
  notes?: string;
  auto_renew: boolean;
}

interface ContractEditDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  editing: Contract | null;
  setEditing: (contract: Contract | null) => void;
  onSave: (contract: Contract) => void;
}

export function ContractEditDialog({ open, onOpenChange, editing, setEditing, onSave }: ContractEditDialogProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent sx={{ maxWidth: '2xl' }}>
        <DialogHeader>
          <DialogTitle>{editing?.id.startsWith("contract-") ? "New" : "Edit"} Contract</DialogTitle>
        </DialogHeader>
        {editing && (
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
            <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 2 }}>
              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                <Label>Tenant Name</Label>
                <Input
                  value={editing.tenant_name}
                  onChange={(e) => setEditing({ ...editing, tenant_name: e.target.value })}
                />
              </Box>
              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                <Label>Contract Number</Label>
                <Input
                  value={editing.contract_number}
                  onChange={(e) => setEditing({ ...editing, contract_number: e.target.value })}
                />
              </Box>
            </Box>
            <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gap: 2 }}>
              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                <Label>Type</Label>
                <Select value={editing.type} onValueChange={(v) => setEditing({ ...editing, type: v as Contract["type"] })}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="standard">Standard</SelectItem>
                    <SelectItem value="enterprise">Enterprise</SelectItem>
                    <SelectItem value="custom">Custom</SelectItem>
                  </SelectContent>
                </Select>
              </Box>
              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                <Label>Start Date</Label>
                <Input type="date" value={editing.start_date} onChange={(e) => setEditing({ ...editing, start_date: e.target.value })} />
              </Box>
              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                <Label>End Date</Label>
                <Input type="date" value={editing.end_date} onChange={(e) => setEditing({ ...editing, end_date: e.target.value })} />
              </Box>
            </Box>
            <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gap: 2 }}>
              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                <Label>Value</Label>
                <Input type="number" value={editing.value} onChange={(e) => setEditing({ ...editing, value: parseInt(e.target.value) || 0 })} />
              </Box>
              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                <Label>Currency (ISO 4217)</Label>
                <Input
                  value={editing.currency ?? ""}
                  maxLength={3}
                  placeholder="e.g., KES"
                  onChange={(e) => setEditing({ ...editing, currency: e.target.value.toUpperCase() })}
                />
              </Box>
              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                <Label>Payment Terms</Label>
                <Input value={editing.payment_terms} onChange={(e) => setEditing({ ...editing, payment_terms: e.target.value })} />
              </Box>
              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                <Label>SLA Level</Label>
                <Select value={editing.sla_level} onValueChange={(v) => setEditing({ ...editing, sla_level: v as Contract["sla_level"] })}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="basic">Basic</SelectItem>
                    <SelectItem value="premium">Premium</SelectItem>
                    <SelectItem value="enterprise">Enterprise</SelectItem>
                  </SelectContent>
                </Select>
              </Box>
            </Box>
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
              <Label>Notes</Label>
              <Textarea value={editing.notes || ""} onChange={(e) => setEditing({ ...editing, notes: e.target.value })} />
            </Box>
          </Box>
        )}
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button>
          <Button onClick={() => editing && onSave(editing)}>Save</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
