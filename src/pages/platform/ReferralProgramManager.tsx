/**
 * Referral Program Manager
 * Platform Admin - Track referrals, commissions, partner payouts
 */

import { useState } from "react";
import { ErrorState } from "@/components/shared/ErrorState";
import CircularProgress from "@mui/material/CircularProgress";
import ShareIcon from "@mui/icons-material/Share";
import AttachMoneyIcon from "@mui/icons-material/AttachMoney";
import PeopleIcon from "@mui/icons-material/People";
import CheckCircleIcon from "@mui/icons-material/CheckCircle";
import AddIcon from "@mui/icons-material/Add";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useToast } from "@/hooks/useToast";
import { DashboardLayout } from "@/components/DashboardLayout";
import { formatDistanceToNow } from "date-fns";
import {
  usePlatformSettingsValue,
  useSavePlatformSettingsArrayItem,
} from "@/hooks/usePlatformSettings";
import { useTranslation } from "react-i18next";
import Box from "@mui/material/Box";

interface Partner {
  id: string;
  name: string;
  email: string;
  referral_code: string;
  commission_rate: number;
  total_referrals: number;
  successful_conversions: number;
  total_earned: number;
  pending_payout: number;
  created_at: string;
  is_active: boolean;
}

interface Referral {
  id: string;
  partner_id: string;
  partner_name: string;
  tenant_name: string;
  status: "pending" | "converted" | "expired";
  commission_amount: number;
  created_at: string;
}

const DEFAULT_DATA = {
  partners: [
    { id: "partner-1", name: "John Doe", email: "john@example.com", referral_code: "JOHN2026", commission_rate: 15, total_referrals: 12, successful_conversions: 8, total_earned: 24000, pending_payout: 6000, created_at: new Date(Date.now() - 60 * 24 * 60 * 60 * 1000).toISOString(), is_active: true },
    { id: "partner-2", name: "Jane Smith", email: "jane@example.com", referral_code: "JANE2026", commission_rate: 10, total_referrals: 5, successful_conversions: 3, total_earned: 9000, pending_payout: 3000, created_at: new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString(), is_active: true },
  ] as Partner[],
  referrals: [
    { id: "ref-1", partner_id: "partner-1", partner_name: "John Doe", tenant_name: "Demo School A", status: "converted", commission_amount: 3000, created_at: new Date(Date.now() - 5 * 24 * 60 * 60 * 1000).toISOString() },
    { id: "ref-2", partner_id: "partner-1", partner_name: "John Doe", tenant_name: "Demo School B", status: "pending", commission_amount: 3000, created_at: new Date(Date.now() - 2 * 24 * 60 * 60 * 1000).toISOString() },
  ] as Referral[],
};

export default function ReferralProgramManager() {
  const { t } = useTranslation('pages');
  const { toast, error: toastError } = useToast();
  const [addDialogOpen, setAddDialogOpen] = useState(false);
  const [newPartner, setNewPartner] = useState({ name: "", email: "", commission_rate: 10 });

  // Use hooks instead of inline Supabase calls
  const { data: partners, isLoading, error: partnersError } = usePlatformSettingsValue<Partner[]>("referral_partners");
  const { data: referrals, error: referralsError } = usePlatformSettingsValue<Referral[]>("referrals");
  const saveMutation = useSavePlatformSettingsArrayItem<Partner>();

  const partnersList = partners || DEFAULT_DATA.partners;
  const referralsList = referrals || DEFAULT_DATA.referrals;

  const handleAddPartner = () => {
    const newPartnerData: Partner = {
      id: `partner-${Date.now()}`,
      name: newPartner.name,
      email: newPartner.email,
      referral_code: newPartner.name.toUpperCase().replace(/\s/g, "").slice(0, 6) + "2026",
      commission_rate: newPartner.commission_rate,
      total_referrals: 0,
      successful_conversions: 0,
      total_earned: 0,
      pending_payout: 0,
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
        setNewPartner({ name: "", email: "", commission_rate: 10 });
      },
    });
  };

  const handlePayout = (partnerId: string) => {
    const partner = partnersList.find(p => p.id === partnerId);
    if (partner) {
      saveMutation.mutate({
        key: "referral_partners",
        existingItems: partnersList,
        item: { ...partner, pending_payout: 0 },
      }, {
        onSuccess: () => {
          toast({ title: "Payout processed" });
        },
      });
    }
  };

  const totalPartners = partnersList.length;
  const activePartners = partnersList.filter(p => p.is_active).length;
  const totalReferrals = referralsList.length;
  const pendingReferrals = referralsList.filter(r => r.status === "pending").length;
  const totalCommissions = partnersList.reduce((sum, p) => sum + p.total_earned, 0);
  const pendingPayouts = partnersList.reduce((sum, p) => sum + p.pending_payout, 0);


  if (isLoading) {
    return (
      <DashboardLayout>
        <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: '400px' }}>
          <CircularProgress sx={{ height: 32, width: 32, animation: 'spin 1s linear infinite' }} />
        </Box>
      </DashboardLayout>
    );
  }


  // Error state
  if (error) {
    return (
      <ErrorState
        error={error}
        title="Failed to load"
        message="Please try again or contact support."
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

        {/* Stats */}
        <Box sx={{ gridTemplateColumns: { md: 'repeat(4, 1fr)' } ,  display: 'grid', gap: 2 }}>
          <Card>
            <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
              <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Partners</CardTitle>
              <PeopleIcon sx={{ height: 16, width: 16, color: 'text.secondary' }} />
            </CardHeader>
            <CardContent>
              <Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>{data?.activePartners}/{data?.totalPartners}</Box>
              <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary' }}>Active</Box>
            </CardContent>
          </Card>
          <Card>
            <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
              <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Referrals</CardTitle>
              <ShareIcon sx={{ height: 16, width: 16, color: 'text.secondary' }} />
            </CardHeader>
            <CardContent>
              <Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>{data?.totalReferrals}</Box>
              <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary' }}>{data?.pendingReferrals} pending</Box>
            </CardContent>
          </Card>
          <Card>
            <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
              <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Total Paid</CardTitle>
              <AttachMoneyIcon sx={{ height: 16, width: 16, color: 'success.main' }} />
            </CardHeader>
            <CardContent>
              <Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>KES {data?.totalCommissions.toLocaleString()}</Box>
            </CardContent>
          </Card>
          <Card>
            <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
              <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Pending Payouts</CardTitle>
              <AttachMoneyIcon sx={{ height: 16, width: 16, color: 'warning.main' }} />
            </CardHeader>
            <CardContent>
              <Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'yellow.600' }}>KES {data?.pendingPayouts.toLocaleString()}</Box>
            </CardContent>
          </Card>
        </Box>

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
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Partner</TableHead>
                      <TableHead>Code</TableHead>
                      <TableHead>Commission</TableHead>
                      <TableHead>Conversions</TableHead>
                      <TableHead>Total Earned</TableHead>
                      <TableHead>Pending</TableHead>
                      <TableHead sx={{ textAlign: 'right' }}>Actions</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {partnersList.map((partner) => (
                      <TableRow key={partner.id}>
                        <TableCell>
                          <div>
                            <Box sx={{ fontWeight: 500 }}>{partner.name}</Box>
                            <Box sx={{ fontSize: '0.75rem', color: 'text.secondary' }}>{partner.email}</Box>
                          </div>
                        </TableCell>
                        <TableCell>
                          <Badge variant="outline" sx={{ fontFamily: 'monospace' }}>{partner.referral_code}</Badge>
                        </TableCell>
                        <TableCell>{partner.commission_rate}%</TableCell>
                        <TableCell>
                          {partner.successful_conversions}/{partner.total_referrals}
                        </TableCell>
                        <TableCell sx={{ fontWeight: 500 }}>
                          KES {partner.total_earned.toLocaleString()}
                        </TableCell>
                        <TableCell>
                          <span className={partner.pending_payout > 0 ? "text-yellow-600 font-medium" : ""}>
                            KES {partner.pending_payout.toLocaleString()}
                          </span>
                        </TableCell>
                        <TableCell sx={{ textAlign: 'right' }}>
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => handlePayout(partner.id)}
                            disabled={partner.pending_payout === 0}
                          >
                            <CheckCircleIcon sx={{ height: 16, width: 16, mr: 0.5 }} />
                            Payout
                          </Button>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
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
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Referred Tenant</TableHead>
                      <TableHead>Partner</TableHead>
                      <TableHead>Status</TableHead>
                      <TableHead>Commission</TableHead>
                      <TableHead>Date</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {referralsList.map((referral) => (
                      <TableRow key={referral.id}>
                        <TableCell sx={{ fontWeight: 500 }}>{referral.tenant_name}</TableCell>
                        <TableCell>{referral.partner_name}</TableCell>
                        <TableCell>
                          <Badge
                            variant={
                              referral.status === "converted" ? "default" :
                              referral.status === "pending" ? "secondary" : "destructive"
                            }
                          >
                            {referral.status}
                          </Badge>
                        </TableCell>
                        <TableCell>KES {referral.commission_amount.toLocaleString()}</TableCell>
                        <TableCell sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>
                          {formatDistanceToNow(new Date(referral.created_at), { addSuffix: true })}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>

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
            </Box>
            <DialogFooter>
              <Button variant="outline" onClick={() => setAddDialogOpen(false)}>Cancel</Button>
              <Button onClick={() => addPartnerMutation.mutate()} disabled={addPartnerMutation.isPending}>
                Add Partner
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </Box>
    </DashboardLayout>
  );
}
