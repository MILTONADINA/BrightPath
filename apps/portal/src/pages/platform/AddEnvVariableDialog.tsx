import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import Box from "@mui/material/Box";

interface EnvVariable {
  key: string;
  value: string;
  is_secret: boolean;
  category: "general" | "api" | "email" | "sms" | "payment" | "storage";
  description?: string;
  updated_at: string;
}

interface AddEnvVariableDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  newVar: Partial<EnvVariable>;
  setNewVar: (v: Partial<EnvVariable>) => void;
  onAdd: () => void;
}

export function AddEnvVariableDialog({ open, onOpenChange, newVar, setNewVar, onAdd }: AddEnvVariableDialogProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Add Environment Variable</DialogTitle>
        </DialogHeader>
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
            <Label>Key</Label>
            <Input
              value={newVar.key || ""}
              onChange={(e) => setNewVar({ ...newVar, key: e.target.value.toUpperCase() })}
              placeholder="MY_VARIABLE"
              sx={{ fontFamily: 'monospace' }}
            />
          </Box>
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
            <Label>Value</Label>
            <Input
              value={newVar.value || ""}
              onChange={(e) => setNewVar({ ...newVar, value: e.target.value })}
              placeholder="value"
            />
          </Box>
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
            <Label>Category</Label>
            <Select
              value={newVar.category}
              onValueChange={(v) => setNewVar({ ...newVar, category: v as EnvVariable["category"] })}
            >
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="general">General</SelectItem>
                <SelectItem value="api">API</SelectItem>
                <SelectItem value="email">Email</SelectItem>
                <SelectItem value="sms">SMS</SelectItem>
                <SelectItem value="payment">Payment</SelectItem>
                <SelectItem value="storage">Storage</SelectItem>
              </SelectContent>
            </Select>
          </Box>
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
            <Label>Description (optional)</Label>
            <Input
              value={newVar.description || ""}
              onChange={(e) => setNewVar({ ...newVar, description: e.target.value })}
              placeholder="What this variable does"
            />
          </Box>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
            <Switch
              checked={newVar.is_secret || false}
              onCheckedChange={(v) => setNewVar({ ...newVar, is_secret: v })}
            />
            <Label>Mark as secret</Label>
          </Box>
        </Box>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button>
          <Button onClick={onAdd} disabled={!newVar.key || !newVar.value}>Add Variable</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
