/**
 * Dialog components for Alumni Dashboard:
 * RecordDonationDialog, CreateAlumniEventDialog
 */

import { useEffect, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import {
  useAlumni,
  useRecordAlumniDonation,
  useCreateAlumniEvent,
} from '@/hooks/queries/useDocumentsAlumni';
import { toast } from 'sonner';
import Box from "@mui/material/Box";
import { useTenantConfig } from '@/hooks/useTenantConfig';
import { tenantToday } from '@/lib/date/tenant-day';
import { isExactMoney, isExactMoneyAtLeast } from '@/lib/exact-money';

type DonationType = 'monetary' | 'in_kind' | 'scholarship' | 'infrastructure';
type EventType = 'reunion' | 'networking' | 'fundraising' | 'mentorship' | 'social' | 'other';

// ISO-4217 codes (3 chars) — backend CreateContributionDto.currency is @MaxLength(3),
// so a free-text field could overflow and 400 the whole donation POST. Constrain to valid codes.
const CURRENCY_CODES = ['KES', 'NGN', 'GHS', 'ZAR', 'USD', 'EUR', 'GBP', 'TZS', 'UGX', 'RWF'] as const;

interface AlumniOption {
  id: string;
  graduation_year?: number;
  students?: { first_name?: string; last_name?: string } | null;
}

// INV-MONEY-002: `amount` is the TEXT the officer typed. CreateContributionDto
// .amount is `@IsExactMoney` — it accepts only an exact decimal string and 400s
// on a JSON number, and a float round-trip cannot represent every cent anyway.
const emptyDonationForm = (donationDate = '') => ({
  alumni_id: '', amount: '', currency: 'KES',
  donation_type: 'monetary' as DonationType,
  purpose: '', payment_method: '', payment_reference: '',
  donation_date: donationDate, is_anonymous: false,
});

export function RecordDonationDialog({ open, onOpenChange }: { open: boolean; onOpenChange: (open: boolean) => void }) {
  const [formData, setFormData] = useState(() => emptyDonationForm());
  const { locale, isLoading: configLoading } = useTenantConfig();
  useEffect(() => {
    if (!open || configLoading) return;
    // INV-TIME-001: alumni_contributions.contribution_date is DATE; refresh
    // the form from the tenant calendar whenever this dialog is opened.
    setFormData(emptyDonationForm(tenantToday(locale.timezone)));
  }, [configLoading, locale.timezone, open]);

  const recordMutation = useRecordAlumniDonation();
  const { data: alumniData } = useAlumni({});
  const alumniOptions = (Array.isArray(alumniData) ? alumniData : []) as AlumniOption[];

  const handleSubmit = async () => {
    if (!formData.alumni_id) return;
    await recordMutation.mutateAsync(formData);
    toast.success('Donation recorded successfully');
    onOpenChange(false);
  };

  const alumniLabel = (a: AlumniOption) => {
    const name = `${a.students?.first_name ?? ''} ${a.students?.last_name ?? ''}`.trim();
    const base = name || 'Unnamed alumnus';
    return a.graduation_year ? `${base} (Class of ${a.graduation_year})` : base;
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Record Alumni Donation</DialogTitle>
          <DialogDescription>Document a donation from an alumnus</DialogDescription>
        </DialogHeader>
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
            <Label>Alumnus *</Label>
            <Select value={formData.alumni_id} onValueChange={(v) => setFormData({ ...formData, alumni_id: v })}>
              <SelectTrigger><SelectValue placeholder="Select an alumnus" /></SelectTrigger>
              <SelectContent>
                {alumniOptions.map((a) => (
                  <SelectItem key={a.id} value={a.id}>{alumniLabel(a)}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </Box>
          <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 2 }}>
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
              <Label>Amount *</Label>
              <Input
                type="number"
                min={0}
                step="0.01"
                value={formData.amount}
                onChange={(e) => setFormData({ ...formData, amount: e.target.value })}
              />
              {formData.amount !== '' && !isExactMoney(formData.amount) && (
                <Box component="p" sx={{ fontSize: '0.75rem', color: 'error.main' }}>
                  Enter an amount with at most 2 decimal places.
                </Box>
              )}
            </Box>
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
              <Label>Currency</Label>
              <Select value={formData.currency} onValueChange={(v) => setFormData({ ...formData, currency: v })}>
                <SelectTrigger><SelectValue placeholder="Select currency" /></SelectTrigger>
                <SelectContent>
                  {CURRENCY_CODES.map((code) => (
                    <SelectItem key={code} value={code}>{code}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </Box>
          </Box>
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
            <Label>Donation Type *</Label>
            <Select value={formData.donation_type} onValueChange={(v) => setFormData({ ...formData, donation_type: v as DonationType })}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="monetary">Monetary</SelectItem>
                <SelectItem value="in_kind">In-Kind</SelectItem>
                <SelectItem value="scholarship">Scholarship</SelectItem>
                <SelectItem value="infrastructure">Infrastructure</SelectItem>
              </SelectContent>
            </Select>
          </Box>
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
            <Label>Purpose</Label>
            <Textarea value={formData.purpose} onChange={(e) => setFormData({ ...formData, purpose: e.target.value })} />
          </Box>
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
            <Label>Date</Label>
            <Input type="date" value={formData.donation_date} onChange={(e) => setFormData({ ...formData, donation_date: e.target.value })} />
          </Box>
        </Box>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button>
          <Button onClick={handleSubmit} disabled={!formData.alumni_id || !isExactMoneyAtLeast(formData.amount, '0.01') || configLoading}>Record Donation</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

export function CreateAlumniEventDialog({ open, onOpenChange }: { open: boolean; onOpenChange: (open: boolean) => void }) {
  const [formData, setFormData] = useState({
    title: '',
    description: '',
    event_date: '',
    location: '',
    event_type: 'reunion' as EventType,
  });

  const createMutation = useCreateAlumniEvent();

  const handleSubmit = async () => {
    await createMutation.mutateAsync(formData);
    toast.success('Event created successfully');
    onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Create Alumni Event</DialogTitle>
          <DialogDescription>Schedule a new alumni event</DialogDescription>
        </DialogHeader>
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
            <Label>Event Title *</Label>
            <Input value={formData.title} onChange={(e) => setFormData({ ...formData, title: e.target.value })} />
          </Box>
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
            <Label>Event Type</Label>
            <Select value={formData.event_type} onValueChange={(v) => setFormData({ ...formData, event_type: v as EventType })}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="reunion">Reunion</SelectItem>
                <SelectItem value="networking">Networking</SelectItem>
                <SelectItem value="fundraising">Fundraising</SelectItem>
                <SelectItem value="mentorship">Mentorship</SelectItem>
                <SelectItem value="social">Social</SelectItem>
                <SelectItem value="other">Other</SelectItem>
              </SelectContent>
            </Select>
          </Box>
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
            <Label>Date *</Label>
            <Input type="date" value={formData.event_date} onChange={(e) => setFormData({ ...formData, event_date: e.target.value })} />
          </Box>
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
            <Label>Location</Label>
            <Input value={formData.location} onChange={(e) => setFormData({ ...formData, location: e.target.value })} />
          </Box>
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
            <Label>Description</Label>
            <Textarea value={formData.description} onChange={(e) => setFormData({ ...formData, description: e.target.value })} rows={3} />
          </Box>
        </Box>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button>
          <Button onClick={handleSubmit} disabled={!formData.title || !formData.event_date}>Create Event</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
