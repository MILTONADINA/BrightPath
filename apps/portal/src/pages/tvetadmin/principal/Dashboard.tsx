import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import AccessTimeIcon from "@mui/icons-material/AccessTime";
import AddIcon from "@mui/icons-material/Add";
import BuildIcon from "@mui/icons-material/Build";
import BusinessIcon from "@mui/icons-material/Business";
import CheckCircleIcon from "@mui/icons-material/CheckCircle";
import EmojiEventsIcon from "@mui/icons-material/EmojiEvents";
import PeopleIcon from "@mui/icons-material/People";
import SchoolIcon from "@mui/icons-material/School";
import TrendingUpIcon from "@mui/icons-material/TrendingUp";
import WorkIcon from "@mui/icons-material/Work";

import { useAuth } from "@/contexts/AuthContext";
import { useTVETPrincipalStats, useTVETTrades, useTVETPartners, useAttachmentStats, type Trade, type Partner } from "@/hooks/useTvet";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { TradeList } from "@/components/tvet/TradeList";
import { PartnerList } from "@/components/tvet/PartnerList";
import { ErrorState } from "@/components/shared/ErrorState";
import { fetchStudentAttachments } from "@/lib/api/tvet";

import Box from "@mui/material/Box";

export default function TVETPrincipalDashboard() {
  // `tenantId` is not a member of AuthContext — the destructure yielded
  // `undefined`, every `enabled: !!tenantId` query stayed disabled, and the
  // tiles rendered 0 with no spinner and no error. The context exposes
  // getCurrentTenantId().
  const { hasAnyRole, getCurrentTenantId } = useAuth();
  const tenantId = getCurrentTenantId() ?? undefined;
  const [activeTab, setActiveTab] = useState("overview");

  const canReadPrincipalStats = hasAnyRole?.([
    "admin",
    "principal",
    "tvet_principal",
    "tvet_deputy",
    "tvet_registrar",
  ]) ?? false;
  const statsQuery = useTVETPrincipalStats(canReadPrincipalStats ? tenantId : undefined);
  const tradesQuery = useTVETTrades(tenantId);
  const partnersQuery = useTVETPartners(tenantId);
  const attachmentStatsQuery = useAttachmentStats(canReadPrincipalStats ? tenantId : undefined);
  const canListAttachments = canReadPrincipalStats;
  const completedQuery = useQuery({
    queryKey: ["tvet-completed-attachments", tenantId],
    queryFn: () => fetchStudentAttachments(undefined, "completed"),
    enabled: Boolean(tenantId && canListAttachments),
  });
  const queryError = statsQuery.error || tradesQuery.error || partnersQuery.error
    || attachmentStatsQuery.error || completedQuery.error;
  const queriesLoading = statsQuery.isLoading || tradesQuery.isLoading || partnersQuery.isLoading
    || attachmentStatsQuery.isLoading || completedQuery.isLoading;
  const stats = statsQuery.data;
  const trades = tradesQuery.data;
  const partners = partnersQuery.data;
  const attachmentStats = attachmentStatsQuery.data;
  const completedCount = completedQuery.data?.length;

  if (queryError) {
    return <ErrorState error={queryError} title="TVET dashboard unavailable" retry={() => void Promise.all([
      tradesQuery.refetch(), partnersQuery.refetch(),
      ...(canReadPrincipalStats ? [statsQuery.refetch(), attachmentStatsQuery.refetch()] : []),
      ...(canListAttachments ? [completedQuery.refetch()] : []),
    ])} />;
  }
  if (queriesLoading) return <Box sx={{ py: 6, textAlign: 'center' }}>Loading TVET dashboard...</Box>;

  const statCards = [
    { label: "Trainees", value: stats?.students ?? null, icon: SchoolIcon, color: "info.main" },
    { label: "Instructors", value: stats?.instructors ?? null, icon: PeopleIcon, color: "success.main" },
    { label: "Trade Departments", value: stats?.trades ?? trades?.length ?? 0, icon: BuildIcon, color: "warning.main" },
    { label: "Industry Partners", value: stats?.partners ?? partners?.length ?? 0, icon: BusinessIcon, color: "secondary.main" },
    { label: "Active Attachments", value: stats?.activeAttachments ?? null, icon: WorkIcon, color: "info.dark" },
    { label: "Competency Units", value: stats?.competencyUnits ?? null, icon: EmojiEventsIcon, color: "error.light" },
  ];

  return (
    <Box sx={{ maxWidth: 'lg', mx: 'auto', px: 2, p: 3, display: 'flex', flexDirection: 'column', gap: 3 }}>
      {/* Header */}
      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
        <div>
          <Box component="h1" sx={{ fontSize: '1.875rem', fontWeight: 700, letterSpacing: '-0.015em' }}>TVET Principal Dashboard</Box>
          <Box component="p" sx={{ color: 'text.secondary' }}>
            Technical and Vocational Education Training overview
          </Box>
        </div>
        <Box sx={{ display: 'flex', gap: 1 }}>
          <Button onClick={() => setActiveTab("trades")}>
            <AddIcon sx={{ mr: 1, height: 16, width: 16 }} />
            Add Trade
          </Button>
        </Box>
      </Box>

      {/* Stats Grid */}
      <Box sx={{ gridTemplateColumns: { xl: 'repeat(6, 1fr)' } ,  display: 'grid', gap: 2 }}>
        {statCards.map((stat) => (
          <Card key={stat.label}>
            <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
              <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>{stat.label}</CardTitle>
              <stat.icon sx={{ fontSize: 16, color: stat.color }} />
            </CardHeader>
            <CardContent>
              <Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>
                {stat.value === null ? "Unavailable" : stat.value.toLocaleString()}
              </Box>
            </CardContent>
          </Card>
        ))}
      </Box>

      {/* Main Content */}
      <Tabs value={activeTab} onValueChange={setActiveTab}>
        <TabsList>
          <TabsTrigger value="overview">Overview</TabsTrigger>
          <TabsTrigger value="trades">Trades</TabsTrigger>
          <TabsTrigger value="partners">Industry Partners</TabsTrigger>
          <TabsTrigger value="attachments">Attachments</TabsTrigger>
        </TabsList>

        <TabsContent value="overview" sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
          <Box sx={{ gridTemplateColumns: { md: 'repeat(2, 1fr)' } ,  display: 'grid', gap: 2 }}>
            {/* Trade Departments */}
            <Card>
              <CardHeader>
                <CardTitle sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                  <BuildIcon sx={{ height: 20, width: 20 }} />
                  Trade Departments
                </CardTitle>
                <CardDescription>Vocational training departments</CardDescription>
              </CardHeader>
              <CardContent>
                {trades && trades.length > 0 ? (
                  <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.5 }}>
                    {trades.map((trade: Trade) => (
                      <Box
                        key={trade.id} sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', p: 1.5, border: 1, borderColor: 'divider', borderRadius: '8px', '&:hover': { bgcolor: 'action.hover' } }}>
                        <div>
                          <Box component="p" sx={{ fontWeight: 500 }}>{trade.name}</Box>
                          <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>{trade.code}</Box>
                        </div>
                        <Badge variant="outline">{trade.trade_category || "General"}</Badge>
                      </Box>
                    ))}
                  </Box>
                ) : (
                  <Box sx={{ textAlign: 'center', py: 4, color: 'text.secondary' }}>
                    <BuildIcon sx={{ height: 48, width: 48, mx: 'auto', mb: 1, opacity: 0.5 }} />
                    <p>No trade departments configured</p>
                    <Button variant="link" onClick={() => setActiveTab("trades")}>Add Trade Department</Button>
                  </Box>
                )}
              </CardContent>
            </Card>

            {/* Attachment Overview */}
            <Card>
              <CardHeader>
                <CardTitle sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                  <WorkIcon sx={{ height: 20, width: 20 }} />
                  Industrial Attachments
                </CardTitle>
                <CardDescription>Trainee placement status</CardDescription>
              </CardHeader>
              <CardContent sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
                <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.5 }}>
                  <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                      <AccessTimeIcon sx={{ height: 16, width: 16, color: 'warning.main' }} />
                      <span>Pending Placement</span>
                    </Box>
                    <Badge variant="secondary">{canReadPrincipalStats ? attachmentStats?.pending || 0 : "Unavailable"}</Badge>
                  </Box>
                  <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                      <TrendingUpIcon sx={{ height: 16, width: 16, color: 'primary.main' }} />
                      <span>Currently on Attachment</span>
                    </Box>
                    <Badge>{canReadPrincipalStats ? attachmentStats?.active || 0 : "Unavailable"}</Badge>
                  </Box>
                  <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                      <CheckCircleIcon sx={{ height: 16, width: 16, color: 'success.main' }} />
                      <span>Completed</span>
                    </Box>
                    <Badge variant="outline">{completedCount ?? "Unavailable"}</Badge>
                  </Box>
                </Box>

                {/* Progress bar */}
                <div>
                  <Box sx={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.875rem', mb: 0.5 }}>
                    <span>Attachment Progress</span>
                    <span>
                      {attachmentStats?.active || 0} active
                    </span>
                  </Box>
                  {completedCount !== undefined ? (
                    <Progress
                      value={(completedCount / ((attachmentStats?.pending || 0) + (attachmentStats?.active || 0) + completedCount || 1)) * 100}
                      sx={{ height: 8 }}
                    />
                  ) : (
                    <Box sx={{ fontSize: '0.75rem', color: 'text.secondary' }}>Completion count unavailable for this role</Box>
                  )}
                </div>
              </CardContent>
            </Card>
          </Box>

          {/* Industry Partners */}
          <Card>
            <CardHeader>
              <CardTitle sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                <BusinessIcon sx={{ height: 20, width: 20 }} />
                Top Industry Partners
              </CardTitle>
              <CardDescription>Companies partnering for industrial attachments</CardDescription>
            </CardHeader>
            <CardContent>
              {partners && partners.length > 0 ? (
                <Box sx={{ gridTemplateColumns: { lg: 'repeat(3, 1fr)' } ,  display: 'grid', gap: 2 }}>
                  {partners.map((partner: Partner) => (
                    <Box
                      key={partner.id} sx={{ p: 2, border: 1, borderColor: 'divider', borderRadius: '8px', transition: 'box-shadow .2s', '&:hover': { boxShadow: 3 } }}>
                      <Box component="h4" sx={{ fontWeight: 500 }}>{partner.company_name}</Box>
                      <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>{partner.industry_sector}</Box>
                      <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', mt: 1 }}>
                        <Box component="span" sx={{ fontSize: '0.875rem' }}>
                          {partner.current_attachments}/{partner.max_attachment_slots} slots
                        </Box>
                        <Badge variant={partner.is_active ? "default" : "secondary"}>
                          {partner.partnership_type}
                        </Badge>
                      </Box>
                    </Box>
                  ))}
                </Box>
              ) : (
                <Box sx={{ textAlign: 'center', py: 4, color: 'text.secondary' }}>
                  <BusinessIcon sx={{ height: 48, width: 48, mx: 'auto', mb: 1, opacity: 0.5 }} />
                  <p>No industry partners registered</p>
                  <Button variant="link" onClick={() => setActiveTab("partners")}>Add Industry Partner</Button>
                </Box>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="trades">
          <TradeList />
        </TabsContent>

        <TabsContent value="partners">
          <PartnerList />
        </TabsContent>

        <TabsContent value="attachments">
          <Card>
            <CardHeader>
              <CardTitle>Industrial Attachment Overview</CardTitle>
              <CardDescription>Track trainee placements and progress</CardDescription>
            </CardHeader>
            <CardContent>
              <Box sx={{ color: 'text.secondary' }}>Attachment management is available only through an authorized placement workflow.</Box>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </Box>
  );
}
