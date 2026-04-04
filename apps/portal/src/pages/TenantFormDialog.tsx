import CircularProgress from "@mui/material/CircularProgress";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Switch } from "@/components/ui/switch";
import type { Tenant } from "@/hooks/useTenants";
import Box from "@mui/material/Box";

const COUNTRIES = [
  { code: "KE", name: "Kenya", currency: "KES" },
  { code: "NG", name: "Nigeria", currency: "NGN" },
  { code: "UG", name: "Uganda", currency: "UGX" },
  { code: "ZA", name: "South Africa", currency: "ZAR" },
  { code: "TZ", name: "Tanzania", currency: "TZS" },
  { code: "RW", name: "Rwanda", currency: "RWF" },
  { code: "GH", name: "Ghana", currency: "GHS" },
  { code: "ET", name: "Ethiopia", currency: "ETB" },
];

const TIERS = [
  { value: "free", label: "Free" },
  { value: "silver", label: "Silver" },
  { value: "gold", label: "Gold" },
  { value: "platinum", label: "Platinum" },
  { value: "diamond", label: "Diamond" },
  { value: "custom", label: "Custom" },
];

export type TenantFormData = Omit<Tenant, "id" | "created_at" | "updated_at">;

interface TenantFormFieldsProps {
  formData: TenantFormData;
  onChange: (data: TenantFormData) => void;
  idPrefix: string;
}

function TenantFormFields({ formData, onChange, idPrefix }: TenantFormFieldsProps) {
  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
      <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
        <Label htmlFor={`${idPrefix}-name`}>Tenant Name</Label>
        <Input id={`${idPrefix}-name`} value={formData.name} onChange={(e) => onChange({ ...formData, name: e.target.value })} placeholder="ABC School" />
      </Box>
      <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 2 }}>
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
          <Label htmlFor={`${idPrefix}-country`}>Country</Label>
          <Select value={formData.country_code} onValueChange={(value) => { const country = COUNTRIES.find((c) => c.code === value); onChange({ ...formData, country_code: value, currency: country?.currency || "KES" }); }}>
            <SelectTrigger><SelectValue /></SelectTrigger>
            <SelectContent>{COUNTRIES.map((country) => (<SelectItem key={country.code} value={country.code}>{country.name}</SelectItem>))}</SelectContent>
          </Select>
        </Box>
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
          <Label htmlFor={`${idPrefix}-tier`}>Tier</Label>
          <Select value={formData.tier} onValueChange={(value: typeof formData.tier) => onChange({ ...formData, tier: value })}>
            <SelectTrigger><SelectValue /></SelectTrigger>
            <SelectContent>{TIERS.map((tier) => (<SelectItem key={tier.value} value={tier.value}>{tier.label}</SelectItem>))}</SelectContent>
          </Select>
        </Box>
      </Box>
      <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
        <Label htmlFor={`${idPrefix}-subdomain`}>Subdomain (optional)</Label>
        <Input id={`${idPrefix}-subdomain`} value={formData.subdomain} onChange={(e) => onChange({ ...formData, subdomain: e.target.value })} placeholder="abc-school" />
      </Box>
      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
        <Switch id={`${idPrefix}-active`} checked={formData.active} onCheckedChange={(checked) => onChange({ ...formData, active: checked })} />
        <Label htmlFor={`${idPrefix}-active`}>Active</Label>
      </Box>
    </Box>
  );
}

interface CreateTenantDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  formData: TenantFormData;
  onChange: (data: TenantFormData) => void;
  onCreate: () => void;
  isPending: boolean;
  trigger: React.ReactNode;
}

export function CreateTenantDialog({ open, onOpenChange, formData, onChange, onCreate, isPending, trigger }: CreateTenantDialogProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogTrigger asChild>{trigger}</DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Create New Tenant</DialogTitle>
          <DialogDescription>Add a new tenant to the system</DialogDescription>
        </DialogHeader>
        <TenantFormFields formData={formData} onChange={onChange} idPrefix="create" />
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)} sx={{ minHeight: { sm: '44px' } }}>Cancel</Button>
          <Button onClick={onCreate} disabled={isPending} sx={{ minHeight: { sm: '44px' } }}>
            {isPending && <CircularProgress sx={{ mr: { sm: 1 }, height: { sm: 16 }, width: { sm: 16 }, animation: 'spin 1s linear infinite' }} />}
            Create
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

interface EditTenantDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  formData: TenantFormData;
  onChange: (data: TenantFormData) => void;
  onEdit: () => void;
  isPending: boolean;
}

export function EditTenantDialog({ open, onOpenChange, formData, onChange, onEdit, isPending }: EditTenantDialogProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Edit Tenant</DialogTitle>
          <DialogDescription>Update tenant information</DialogDescription>
        </DialogHeader>
        <TenantFormFields formData={formData} onChange={onChange} idPrefix="edit" />
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)} sx={{ minHeight: { sm: '44px' } }}>Cancel</Button>
          <Button onClick={onEdit} disabled={isPending} sx={{ minHeight: { sm: '44px' } }}>
            {isPending && <CircularProgress sx={{ mr: { sm: 1 }, height: { sm: 16 }, width: { sm: 16 }, animation: 'spin 1s linear infinite' }} />}
            Save Changes
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

export { COUNTRIES, TIERS };
