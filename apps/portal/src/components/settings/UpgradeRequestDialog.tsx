import { useState } from 'react';
import CircularProgress from '@mui/material/CircularProgress';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { backendApi } from '@/lib/backend-api';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Badge } from '@/components/ui/badge';
import { useToast } from '@/hooks/useToast';
import type { PlanInstance } from '@/types/common';
import { Box } from '@mui/material';
import { formatCurrency } from '@/lib/utils';
import { normalizeExactMoney } from '@/lib/exact-money';

function monthlyPriceLabel(pricing: unknown): string | null {
  if (!pricing || typeof pricing !== 'object' || !('base_monthly' in pricing)) return null;
  const record = pricing as Record<string, unknown>;
  const amount = normalizeExactMoney(record.base_monthly);
  const currency = typeof record.currency === 'string' ? record.currency.trim().toUpperCase() : '';
  if (amount === null || !/^[A-Z]{3}$/.test(currency)) {
    return 'Currency unavailable';
  }
  return `${formatCurrency(amount, currency)}/mo`;
}

/** Fields of a GET /plan-templates item this dialog reads. */
interface PlanTemplateOption {
  id: string;
  name: string;
  pricing?: unknown;
}

type UpgradeRequestDialogProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  currentPlan: PlanInstance | null;
};

export function UpgradeRequestDialog({
  open,
  onOpenChange,
  currentPlan,
}: UpgradeRequestDialogProps) {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [selectedTemplate, setSelectedTemplate] = useState<string>('');
  const [reason, setReason] = useState('');

  // Fetch available plan templates
  const templatesQuery = useQuery({
    queryKey: ['available-templates'],
    queryFn: async () => {
      const response = await backendApi.get<{ items: PlanTemplateOption[] }>('/plan-templates', {
        params: { status: 'active', limit: 20 },
      });
      return response.data.items;
    },
  });
  const templates = templatesQuery.data;

  const submitRequest = useMutation({
    mutationFn: async () => {
      // Only DTO-whitelisted fields — backend derives tenant + requester +
      // status from the JWT. requested_template_id must be a real template UUID:
      // the "custom" sentinel (and empty) are sent as undefined so the optional
      // @IsUUID() validation passes. Optional UUIDs use undefined, never null.
      await backendApi.post('/upgrade-requests', {
        current_plan_id: currentPlan?.id || undefined,
        requested_template_id:
          selectedTemplate && selectedTemplate !== 'custom' ? selectedTemplate : undefined,
        reason,
      });
    },
    onSuccess: () => {
      toast({
        title: 'Request submitted',
        description: 'Your upgrade request has been sent to the vendor for review',
      });
      void queryClient.invalidateQueries({ queryKey: ['upgrade-requests'] });
      onOpenChange(false);
      setSelectedTemplate('');
      setReason('');
    },
    onError: (error: Error) => {
      toast({
        title: 'Error',
        description: error.message,
        variant: 'destructive',
      });
    },
  });

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Request Plan Upgrade</DialogTitle>
          <DialogDescription>Submit a request to upgrade your subscription plan</DialogDescription>
        </DialogHeader>

        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
            <Label>Current Plan</Label>
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
              <Badge variant="outline">
                {(currentPlan?.template_snapshot as { name?: string } | undefined)?.name || 'Free'}
              </Badge>
            </Box>
          </Box>

          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
            <Label htmlFor="new-plan">Requested Plan (Optional)</Label>
            {templatesQuery.error ? (
              <Box
                sx={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: 1,
                  color: 'error.main',
                }}
              >
                <Box component="p">Plan list unavailable</Box>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => {
                    void templatesQuery.refetch();
                  }}
                >
                  Retry
                </Button>
              </Box>
            ) : (
              <Select
                value={selectedTemplate}
                onValueChange={setSelectedTemplate}
                disabled={templatesQuery.isLoading}
              >
                <SelectTrigger id="new-plan">
                  <SelectValue placeholder="Select a plan or request custom" />
                </SelectTrigger>
                <SelectContent>
                  {templates?.map((template) => (
                    <SelectItem key={template.id} value={template.id}>
                      {template.name}
                      {monthlyPriceLabel(template.pricing) && (
                        <Box component="span" sx={{ color: 'text.secondary', ml: 1 }}>
                          - {monthlyPriceLabel(template.pricing)}
                        </Box>
                      )}
                    </SelectItem>
                  ))}
                  <SelectItem value="custom">Custom Plan</SelectItem>
                </SelectContent>
              </Select>
            )}
          </Box>

          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
            <Label htmlFor="reason">Reason for Upgrade</Label>
            <Textarea
              id="reason"
              placeholder="Tell us what features or capacity you need..."
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              rows={4}
            />
            <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary' }}>
              Describe your needs and our team will review your request
            </Box>
          </Box>

          <Button
            onClick={() => submitRequest.mutate()}
            disabled={submitRequest.isPending || !reason}
            sx={{ width: '100%' }}
          >
            {submitRequest.isPending && <CircularProgress size={16} sx={{ mr: 1 }} />}
            Submit Request
          </Button>
        </Box>
      </DialogContent>
    </Dialog>
  );
}
