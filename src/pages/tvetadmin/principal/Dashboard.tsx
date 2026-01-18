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
    <div className="container mx-auto p-6 space-y-6">
      {/* Header */}
      <div className="flex justify-between items-start">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">TVET Principal Dashboard</h1>
          <p className="text-muted-foreground">
            Technical and Vocational Education Training overview
          </p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline">
            <SettingsIcon className="mr-2 h-4 w-4" />
            Institution Settings
          </Button>
          <Button>
            <AddIcon className="mr-2 h-4 w-4" />
            Add Trade
          </Button>
        </div>
      </div>

      {/* Stats Grid */}
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
        {statCards.map((stat) => (
          <Card key={stat.label}>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">{stat.label}</CardTitle>
              <stat.icon className={`h-4 w-4 ${stat.color}`} />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">
                {isLoading ? "..." : stat.value.toLocaleString()}
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Main Content */}
      <Tabs value={activeTab} onValueChange={setActiveTab}>
        <TabsList>
          <TabsTrigger value="overview">Overview</TabsTrigger>
          <TabsTrigger value="trades">Trades</TabsTrigger>
          <TabsTrigger value="partners">Industry Partners</TabsTrigger>
          <TabsTrigger value="attachments">Attachments</TabsTrigger>
        </TabsList>

        <TabsContent value="overview" className="space-y-4">
          <div className="grid gap-4 md:grid-cols-2">
            {/* Trade Departments */}
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <BuildIcon className="h-5 w-5" />
                  Trade Departments
                </CardTitle>
                <CardDescription>Vocational training departments</CardDescription>
              </CardHeader>
              <CardContent>
                {trades && trades.length > 0 ? (
                  <div className="space-y-3">
                    {trades.map((trade: Trade) => (
                      <div
                        key={trade.id}
                        className="flex items-center justify-between p-3 border rounded-lg hover:bg-muted/50"
                      >
                        <div>
                          <p className="font-medium">{trade.name}</p>
                          <p className="text-sm text-muted-foreground">{trade.code}</p>
                        </div>
                        <Badge variant="outline">{trade.trade_category || "General"}</Badge>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="text-center py-8 text-muted-foreground">
                    <BuildIcon className="h-12 w-12 mx-auto mb-2 opacity-50" />
                    <p>No trade departments configured</p>
                    <Button variant="link">Add Trade Department</Button>
                  </div>
                )}
              </CardContent>
            </Card>

            {/* Attachment Overview */}
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <WorkIcon className="h-5 w-5" />
                  Industrial Attachments
                </CardTitle>
                <CardDescription>Trainee placement status</CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <AccessTimeIcon className="h-4 w-4 text-yellow-600" />
                      <span>Pending Placement</span>
                    </div>
                    <Badge variant="secondary">{attachmentStats?.pending || 0}</Badge>
                  </div>
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <TrendingUpIcon className="h-4 w-4 text-blue-600" />
                      <span>Currently on Attachment</span>
                    </div>
                    <Badge>{attachmentStats?.active || 0}</Badge>
                  </div>
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <CheckCircleIcon className="h-4 w-4 text-green-600" />
                      <span>Completed</span>
                    </div>
                    <Badge variant="outline">{attachmentStats?.completed || 0}</Badge>
                  </div>
                </div>

                {/* Progress bar */}
                <div>
                  <div className="flex justify-between text-sm mb-1">
                    <span>Attachment Progress</span>
                    <span>
                      {attachmentStats?.active || 0} active
                    </span>
                  </div>
                  <Progress
                    value={((attachmentStats?.completed || 0) / 
                      ((attachmentStats?.pending || 0) + (attachmentStats?.active || 0) + (attachmentStats?.completed || 0) || 1)) * 100}
                    className="h-2"
                  />
                </div>
              </CardContent>
            </Card>
          </div>

          {/* Industry Partners */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <BusinessIcon className="h-5 w-5" />
                Top Industry Partners
              </CardTitle>
              <CardDescription>Companies partnering for industrial attachments</CardDescription>
            </CardHeader>
            <CardContent>
              {partners && partners.length > 0 ? (
                <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
                  {partners.map((partner: Partner) => (
                    <div
                      key={partner.id}
                      className="p-4 border rounded-lg hover:shadow-md transition-shadow"
                    >
                      <h4 className="font-medium">{partner.company_name}</h4>
                      <p className="text-sm text-muted-foreground">{partner.industry_sector}</p>
                      <div className="flex items-center justify-between mt-2">
                        <span className="text-sm">
                          {partner.current_attachments}/{partner.max_attachment_slots} slots
                        </span>
                        <Badge variant={partner.is_active ? "default" : "secondary"}>
                          {partner.partnership_type}
                        </Badge>
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="text-center py-8 text-muted-foreground">
                  <BusinessIcon className="h-12 w-12 mx-auto mb-2 opacity-50" />
                  <p>No industry partners registered</p>
                  <Button variant="link">Add Industry Partner</Button>
                </div>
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
              {/* <p className="text-muted-foreground">Full trade management coming soon...</p> */}
          </Card>
        </TabsContent>

        <TabsContent value="partners">
          <Card>
            <CardHeader>
              <CardTitle>Industry Partnership Management</CardTitle>
              <CardDescription>Manage partnerships, MOUs, and company relationships</CardDescription>
            </CardHeader>
              {/* <p className="text-muted-foreground">Partner management coming soon...</p> */}
          </Card>
        </TabsContent>

        <TabsContent value="attachments">
          <Card>
            <CardHeader>
              <CardTitle>Industrial Attachment Overview</CardTitle>
              <CardDescription>Track trainee placements and progress</CardDescription>
            </CardHeader>
              {/* <p className="text-muted-foreground">Attachment tracking coming soon...</p> */}
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}
