import { useState } from "react";
import AccessTimeIcon from "@mui/icons-material/AccessTime";
import AddIcon from "@mui/icons-material/Add";
import BuildIcon from "@mui/icons-material/Build";
import BusinessIcon from "@mui/icons-material/Business";
import CheckCircleIcon from "@mui/icons-material/CheckCircle";
import EmojiEventsIcon from "@mui/icons-material/EmojiEvents";
import PeopleIcon from "@mui/icons-material/People";
import SchoolIcon from "@mui/icons-material/School";
import SettingsIcon from "@mui/icons-material/Settings";
import TrendingUpIcon from "@mui/icons-material/TrendingUp";
import WorkIcon from "@mui/icons-material/Work";
import { ErrorState } from "@/components/shared/ErrorState";
import { useAuth } from "@/contexts/AuthContext";
import { useTVETPrincipalStats, useTVETTrades, useTVETPartners, useAttachmentStats, type Trade, type Partner } from "@/hooks/useTvet";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { useTranslation } from "react-i18next";
import Box from "@mui/material/Box";

export default function TVETPrincipalDashboard() {
  const { t } = useTranslation('pages');
  const { user, tenantId, error: authError } = useAuth();
  const [activeTab, setActiveTab] = useState("overview");

  // Use hooks instead of inline queries
  const { data: stats, isLoading, error: statsError } = useTVETPrincipalStats(tenantId);
  const { data: trades, error: tradesError } = useTVETTrades(tenantId);
  const { data: partners, error: partnersError } = useTVETPartners(tenantId);
  const { data: attachmentStats, error: attachmentStatsError } = useAttachmentStats(tenantId);

  const statCards = [
    { label: "Trainees", value: stats?.students || 0, icon: SchoolIcon, color: "text-blue-600" },
    { label: "Instructors", value: stats?.instructors || 0, icon: PeopleIcon, color: "text-green-600" },
    { label: "Trade Departments", value: stats?.trades || 0, icon: BuildIcon, color: "text-orange-600" },
    { label: "Industry Partners", value: stats?.partners || 0, icon: BusinessIcon, color: "text-purple-600" },
    { label: "Active Attachments", value: stats?.activeAttachments || 0, icon: WorkIcon, color: "text-cyan-600" },
    { label: "Competency Units", value: stats?.competencyUnits || 0, icon: EmojiEventsIcon, color: "text-pink-600" },
  ];

  return (
    <Box sx={{ maxWidth: 'lg', mx: 'auto', px: 2, p: 3, display: 'flex', flexDirection: 'column', gap: 3 }}>
      {/* Header */}
      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
        <div>
          <Box component="h1" className="tracking-tight" sx={{ fontSize: '1.875rem', fontWeight: 700 }}>TVET Principal Dashboard</Box>
          <Box component="p" sx={{ color: 'text.secondary' }}>
            Technical and Vocational Education Training overview
          </Box>
        </div>
        <Box sx={{ display: 'flex', gap: 1 }}>
          <Button variant="outline">
            <SettingsIcon sx={{ mr: 1, height: 16, width: 16 }} />
            Institution Settings
          </Button>
          <Button>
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
              <stat.icon className={`h-4 w-4 ${stat.color}`} />
            </CardHeader>
            <CardContent>
              <Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>
                {isLoading ? "..." : stat.value.toLocaleString()}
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
                        key={trade.id} className="hover:bg-muted/50" sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', p: 1.5, border: 1, borderColor: 'divider', borderRadius: '8px' }}>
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
                    <Button variant="link">Add Trade Department</Button>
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
                    <Badge variant="secondary">{attachmentStats?.pending || 0}</Badge>
                  </Box>
                  <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                      <TrendingUpIcon sx={{ height: 16, width: 16, color: 'primary.main' }} />
                      <span>Currently on Attachment</span>
                    </Box>
                    <Badge>{attachmentStats?.active || 0}</Badge>
                  </Box>
                  <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                      <CheckCircleIcon sx={{ height: 16, width: 16, color: 'success.main' }} />
                      <span>Completed</span>
                    </Box>
                    <Badge variant="outline">{attachmentStats?.completed || 0}</Badge>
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
                  <Progress
                    value={((attachmentStats?.completed || 0) / 
                      ((attachmentStats?.pending || 0) + (attachmentStats?.active || 0) + (attachmentStats?.completed || 0) || 1)) * 100}
                    sx={{ height: 8 }}
                  />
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
                      key={partner.id} className="hover:shadow-md transition-shadow" sx={{ p: 2, border: 1, borderColor: 'divider', borderRadius: '8px' }}>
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
                  <Button variant="link">Add Industry Partner</Button>
                </Box>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="trades">
          <Card>
            <CardHeader>
              <CardTitle>Trade Department Management</CardTitle>
              <CardDescription>Manage vocational training departments and instructors</CardDescription>
            </CardHeader>
              {/* <Box component="p" sx={{ color: 'text.secondary' }}>Full trade management coming soon...</Box> */}
          </Card>
        </TabsContent>

        <TabsContent value="partners">
          <Card>
            <CardHeader>
              <CardTitle>Industry Partnership Management</CardTitle>
              <CardDescription>Manage partnerships, MOUs, and company relationships</CardDescription>
            </CardHeader>
              {/* <Box component="p" sx={{ color: 'text.secondary' }}>Partner management coming soon...</Box> */}
          </Card>
        </TabsContent>

        <TabsContent value="attachments">
          <Card>
            <CardHeader>
              <CardTitle>Industrial Attachment Overview</CardTitle>
              <CardDescription>Track trainee placements and progress</CardDescription>
            </CardHeader>
              {/* <Box component="p" sx={{ color: 'text.secondary' }}>Attachment tracking coming soon...</Box> */}
          </Card>
        </TabsContent>
      </Tabs>
    </Box>
  );
}
