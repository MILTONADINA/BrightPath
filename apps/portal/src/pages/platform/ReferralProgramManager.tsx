/**
 * Referral Program Manager
 * Platform Admin - Track referrals, commissions, partner payouts
 */

import { useState } from "react";
import { ErrorState } from "@/components/shared/ErrorState";
import CircularProgress from "@mui/material/CircularProgress";
import AddIcon from "@mui/icons-material/Add";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { ReferralPartnersTable } from "./ReferralPartnersTable";
import { ReferralStatsCards } from "./ReferralStatsCards";
import { ReferralsTable, type ReferralRow } from "./ReferralsTable";
import { ReferralPayoutDialog, type ReferralPayoutSubmission } from "./ReferralPayoutDialog";
import { computeReferralStats } from "./referralStats";
import {
  formatReferralMoney,
  normalizeReferralCurrency,
  recordPartnerPayout,
  type ReferralPayoutRecord,
} from "./referralPayout";
import { useToast } from "@/hooks/useToast";
import { useAuth } from "@/contexts/AuthContext";
import { DashboardLayout } from "@/components/DashboardLayout";
import {
  usePlatformSettingsValue,
  useSavePlatformSettingsArrayItem,
} from "@/hooks/usePlatformSettings";

import Box from "@mui/material/Box";

interface Partner {
  id: string;
  name: string;
  email: string;
  referral_code: string;
  commission_rate: number;
  currency?: string | null;
  total_referrals: number;
  successful_conversions: number;
  total_earned: string;
  pending_payout: string;
  /** Settled payouts, proven by recorded transfer references. */
  total_paid?: string;
  payouts?: ReferralPayoutRecord[];
  created_at: string;
  is_active: boolean;
}

export default function ReferralProgramManager() {
  const { toast, } = useToast();
  const { profile } = useAuth();
  const [addDialogOpen, setAddDialogOpen] = useState(false);
  const [newPartner, setNewPartner] = useState({ name: "", email: "", commission_rate: 10, currency: "" });
  const [payoutPartnerId, setPayoutPartnerId] = useState<string | null>(null);
  const [payoutError, setPayoutError] = useState<string | null>(null);

  // Use hooks instead of inline Supabase calls
  const { data: partners, isLoading, error: partnersError, refetch: refetchPartners } = usePlatformSettingsValue<Partner[]>("referral_partners");
  const { data: referrals, isLoading: referralsLoading, error: referralsError, refetch: refetchReferrals } = usePlatformSettingsValue<ReferralRow[]>("referrals");
  const saveMutation = useSavePlatformSettingsArrayItem<Partner>();

  const partnersList = partners || [];
  const referralsList = referrals || [];
  const data = computeReferralStats(partnersList, referralsList);
  const payoutPartner = partnersList.find((p) => p.id === payoutPartnerId) ?? null;

  const handleAddPartner = () => {
    const currency = normalizeReferralCurrency(newPartner.currency);
    if (!currency) {
      toast({ title: "Currency required", description: "Enter a three-letter ISO currency code." });
      return;
    }
    const newPartnerData: Partner = {
      id: `partner-${Date.now()}`,
      name: newPartner.name,
      email: newPartner.email,
      referral_code: newPartner.name.toUpperCase().replace(/\s/g, "").slice(0, 6) + "2026",
      commission_rate: newPartner.commission_rate,
      currency,
      total_referrals: 0,
      successful_conversions: 0,
      total_earned: '0.00',
      pending_payout: '0.00',
      total_paid: '0.00',
      payouts: [],
      created_at: new Date().toISOString(),
      is_active: true,
    };

    saveMutation.mutate({
      key: "referral_partners",
      existingItems: partnersList,
      item: newPartnerData,
    }, {
      onSuccess: () => {
        toast({ title: "Partner added" });
        setAddDialogOpen(false);
        setNewPartner({ name: "", email: "", commission_rate: 10, currency: "" });
      },
    });
  };

  // Opening the dialog is the ONLY thing the Payout button does. There is no
  // payout provider route, so clicking it must never settle anything on its own
  // — it previously wrote `pending_payout: 0` and reported "Payout processed"
  // while no money moved and no settlement record existed.
  const handlePayout = (partnerId: string) => {
    setPayoutError(null);
    setPayoutPartnerId(partnerId);
  };

  const handleConfirmPayout = (submission: ReferralPayoutSubmission) => {
    if (!payoutPartner) return;
    const result = recordPartnerPayout(payoutPartner, {
      amount: submission.amount,
      reference: submission.reference,
      method: submission.method,
      paidAt: new Date().toISOString(),
      recordedBy: profile?.id ?? "unknown",
    });
    if (!result.ok) {
      setPayoutError(result.error);
      return;
    }
    setPayoutError(null);
    saveMutation.mutate({
      key: "referral_partners",
      existingItems: partnersList,
      item: result.partner,
    }, {
      onSuccess: () => {
        toast({
          title: "Payout recorded",
          description: `${formatReferralMoney(result.settlement.amount, result.settlement.currency)} settled — ref ${result.settlement.reference}`,
        });
        setPayoutPartnerId(null);
      },
    });
  };

  if (isLoading || referralsLoading) {
    return (
      <DashboardLayout>
        <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: '400px' }}>
          <CircularProgress size={32} />
        </Box>
      </DashboardLayout>
    );
  }


  // INV-TRUTH-001: partner/referral outages are not zero referrals, revenue,
  // or commissions, and must not leave an empty list available for writes.
  const readError = partnersError ?? referralsError;
  if (readError) {
    return (
      <ErrorState
        error={readError}
        title="Failed to load"
        message="Please try again or contact support."
        retry={() => { void Promise.all([refetchPartners(), refetchReferrals()]); }}
      />
    );
  }
  return (
    <DashboardLayout>
      <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
        <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <div>
            <Box component="h1" sx={{ fontSize: '1.875rem', fontWeight: 700 }}>Referral Program</Box>
            <Box component="p" sx={{ color: 'text.secondary' }}>
              Manage partners, referrals, and commissions
            </Box>
          </div>
          <Button onClick={() => setAddDialogOpen(true)}>
            <AddIcon sx={{ height: 16, width: 16, mr: 1 }} />
            Add Partner
          </Button>
        </Box>

        <ReferralStatsCards stats={data} />

        <Tabs defaultValue="partners" sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
          <TabsList>
            <TabsTrigger value="partners">Partners</TabsTrigger>
            <TabsTrigger value="referrals">Referrals</TabsTrigger>
          </TabsList>

          {/* Partners */}
          <TabsContent value="partners">
            <Card>
              <CardHeader>
                <CardTitle>Referral Partners</CardTitle>
              </CardHeader>
              <CardContent>
                <ReferralPartnersTable partners={partnersList} onPayout={handlePayout} />
              </CardContent>
            </Card>
          </TabsContent>

          {/* Referrals */}
          <TabsContent value="referrals">
            <Card>
              <CardHeader>
                <CardTitle>Referrals</CardTitle>
              </CardHeader>
              <CardContent>
                <ReferralsTable referrals={referralsList} />
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>

        {payoutPartner ? (
          <ReferralPayoutDialog
            partner={payoutPartner}
            open={!!payoutPartner}
            onOpenChange={(open) => { if (!open) { setPayoutPartnerId(null); setPayoutError(null); } }}
            onConfirm={handleConfirmPayout}
            isSaving={saveMutation.isPending}
            error={payoutError}
          />
        ) : null}

        {/* Add Partner Dialog */}
        <Dialog open={addDialogOpen} onOpenChange={setAddDialogOpen}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Add Referral Partner</DialogTitle>
            </DialogHeader>
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                <Label>Name</Label>
                <Input
                  value={newPartner.name}
                  onChange={(e) => setNewPartner({ ...newPartner, name: e.target.value })}
                  placeholder="Partner name"
                />
              </Box>
              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                <Label>Email</Label>
                <Input
                  type="email"
                  value={newPartner.email}
                  onChange={(e) => setNewPartner({ ...newPartner, email: e.target.value })}
                  placeholder="partner@example.com"
                />
              </Box>
              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                <Label>Commission Rate (%)</Label>
                <Input
                  type="number"
                  value={newPartner.commission_rate}
                  onChange={(e) => setNewPartner({ ...newPartner, commission_rate: parseInt(e.target.value) || 0 })}
                />
              </Box>
              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                <Label>Commission Currency (ISO)</Label>
                <Input
                  value={newPartner.currency}
                  maxLength={3}
                  onChange={(e) => setNewPartner({ ...newPartner, currency: e.target.value.toUpperCase() })}
                  placeholder="USD"
                />
              </Box>
            </Box>
            <DialogFooter>
              <Button variant="outline" onClick={() => setAddDialogOpen(false)}>Cancel</Button>
              <Button onClick={handleAddPartner} disabled={saveMutation.isPending || !normalizeReferralCurrency(newPartner.currency)}>
                Add Partner
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </Box>
    </DashboardLayout>
  );
}
