/**
 * TVET Dashboard
 * Overview of Technical and Vocational Education activities
 */

import { useState } from "react";
import { ErrorState } from "@/components/shared/ErrorState";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import AssignmentIcon from "@mui/icons-material/Assignment";
import BusinessIcon from "@mui/icons-material/Business";
import CheckCircleIcon from "@mui/icons-material/CheckCircle";
import SchoolIcon from "@mui/icons-material/School";
import CircularProgress from "@mui/material/CircularProgress";
import { PageHeader } from "@/components/shared/PageHeader";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { useNavigate } from "react-router-dom";
import {
  useCompetencyUnits,
  useCompetencyAssessments,
  useIndustryAttachments,
} from "@/hooks/useTvet";
import { TradeList } from "@/components/tvet/TradeList";
import { PartnerList } from "@/components/tvet/PartnerList";
import { useTranslation } from "react-i18next";

export default function TVETDashboard() {
  const { t } = useTranslation('pages');
  const navigate = useNavigate();
  const [activeTab, setActiveTab] = useState("overview");
  const { data: units, isLoading: unitsLoading, error: unitsError } = useCompetencyUnits();
  const { data: assessments, isLoading: assessmentsLoading, error: assessmentsError } = useCompetencyAssessments();
  const { data: attachments, isLoading: attachmentsLoading, error: attachmentsError } = useIndustryAttachments();

  const isLoading = unitsLoading || assessmentsLoading || attachmentsLoading;

  const stats = {
    totalUnits: units?.length || 0,
    totalAssessments: assessments?.length || 0,
    competentCount: assessments?.filter(a => a.overall_result === 'competent').length || 0,
    activeAttachments: attachments?.filter(a => a.status === 'in_progress').length || 0,
    pendingApproval: attachments?.filter(a => a.status === 'pending').length || 0,
  };

  const competencyRate = stats.totalAssessments > 0 
    ? Math.round((stats.competentCount / stats.totalAssessments) * 100) 
    : 0;

  if (isLoading) {
    return (
      <div className="flex items-center justify-center min-h-[400px]">
        <CircularProgress className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }


  // Error state
  const error = unitsError || assessmentsError || attachmentsError;
  if (error) {
    return (
      <ErrorState
        error={error}
        title="Failed to load TVET dashboard"
        message="Please try again or contact support."
      />
    );
  }
  return (
    <div className="space-y-6">
      <PageHeader
        title="TVET Dashboard"
        description="Technical and Vocational Education Training overview"
      />

      {/* Stats Grid */}
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              Competency Units
            </CardTitle>
            <SchoolIcon className="h-5 w-5 text-primary" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{stats.totalUnits}</div>
            <p className="text-xs text-muted-foreground mt-1">
              Active curriculum units
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              Total Assessments
            </CardTitle>
            <AssignmentIcon className="h-5 w-5 text-blue-500" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{stats.totalAssessments}</div>
            <p className="text-xs text-muted-foreground mt-1">
              Competency assessments recorded
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              Competency Rate
            </CardTitle>
            <CheckCircleIcon className="h-5 w-5 text-green-500" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{competencyRate}%</div>
            <p className="text-xs text-muted-foreground mt-1">
              {stats.competentCount} competent of {stats.totalAssessments}
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              Industry Attachments
            </CardTitle>
            <BusinessIcon className="h-5 w-5 text-orange-500" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{stats.activeAttachments}</div>
            <p className="text-xs text-muted-foreground mt-1">
              Active placements ({stats.pendingApproval} pending)
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Tabs for different sections */}
      <Tabs value={activeTab} onValueChange={setActiveTab}>
        <TabsList>
          <TabsTrigger value="overview">Overview</TabsTrigger>
          <TabsTrigger value="trades">Trades</TabsTrigger>
          <TabsTrigger value="partners">Partners</TabsTrigger>
        </TabsList>

        <TabsContent value="overview" className="space-y-6">
          <div className="grid gap-6 md:grid-cols-2">
            <Card>
              <CardHeader>
                <CardTitle>Quick Actions</CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                <Button
                  className="w-full justify-start"
                  variant="outline"
                  onClick={() => navigate("/tvet/units")}
                >
                  <SchoolIcon className="mr-2 h-4 w-4" />
                  Manage Competency Units
                </Button>
                <Button
                  className="w-full justify-start"
                  variant="outline"
                  onClick={() => navigate("/tvet/assessments")}
                >
                  <AssignmentIcon className="mr-2 h-4 w-4" />
                  Record Assessment
                </Button>
                <Button
                  className="w-full justify-start"
                  variant="outline"
                  onClick={() => navigate("/tvet/attachments")}
                >
                  <BusinessIcon className="mr-2 h-4 w-4" />
                  Industry Attachments
                </Button>
              </CardContent>
            </Card>

            {/* Recent Assessments */}
            <Card>
              <CardHeader>
                <CardTitle>Recent Assessments</CardTitle>
              </CardHeader>
              <CardContent>
                {assessments && assessments.length > 0 ? (
                  <div className="space-y-3">
                    {assessments.slice(0, 5).map((assessment) => (
                      <div
                        key={assessment.id}
                        className="flex items-center justify-between p-2 border rounded"
                      >
                        <div>
                          <p className="text-sm font-medium">
                            {assessment.competency_units?.title || "Unknown Unit"}
                          </p>
                          <p className="text-xs text-muted-foreground">
                            {assessment.students?.first_name} {assessment.students?.last_name}
                          </p>
                        </div>
                        <Badge
                          variant={assessment.overall_result === "competent" ? "default" : "secondary"}
                        >
                          {assessment.overall_result === "competent" ? "C" : "NYC"}
                        </Badge>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="text-sm text-muted-foreground text-center py-8">
                    No assessments recorded yet
                  </p>
                )}
              </CardContent>
            </Card>
          </div>
        </TabsContent>

        <TabsContent value="trades">
          <TradeList />
        </TabsContent>

        <TabsContent value="partners">
          <PartnerList />
        </TabsContent>
      </Tabs>
    </div>
  );
}

