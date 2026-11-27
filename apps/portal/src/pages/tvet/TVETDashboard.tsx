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

import Box from "@mui/material/Box";

/**
 * GET /tvet/assessments returns the RAW competency_units relation whose column
 * is `unit_title` (schema) — not the normalized `title`. Read unit_title with a
 * title fallback (parity with CompetencyAssessments.tsx) so the cell resolves.
 */
const unitTitle = (cu?: { unit_title?: string; title?: string }): string =>
  cu?.unit_title ?? cu?.title ?? "Unknown Unit";

export default function TVETDashboard() {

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
    activeAttachments: attachments?.filter(a => a.status === 'ongoing').length || 0,
    pendingApproval: attachments?.filter(a => a.status === 'pending').length || 0,
  };

  // FR-011 / US-91.6: no rate here. competent / assessments treated every
  // non-competent row as a failure and implied a denominator this read does
  // not have; the learner Progress view states the full denominator.

  if (isLoading) {
    return (
      <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: '400px' }}>
        <CircularProgress size={32} sx={{ color: 'primary.main' }} />
      </Box>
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
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
      <PageHeader
        title="TVET Dashboard"
        description="Technical and Vocational Education Training overview"
      />

      {/* Stats Grid */}
      <Box sx={{ gridTemplateColumns: { lg: 'repeat(4, 1fr)' } ,  display: 'grid', gap: 2 }}>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500, color: 'text.secondary' }}>
              Competency Units
            </CardTitle>
            <SchoolIcon sx={{ height: 20, width: 20, color: 'primary.main' }} />
          </CardHeader>
          <CardContent>
            <Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>{stats.totalUnits}</Box>
            <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary', mt: 0.5 }}>
              Active curriculum units
            </Box>
          </CardContent>
        </Card>

        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500, color: 'text.secondary' }}>
              Total Assessments
            </CardTitle>
            <AssignmentIcon sx={{ height: 20, width: 20, color: 'primary.main' }} />
          </CardHeader>
          <CardContent>
            <Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>{stats.totalAssessments}</Box>
            <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary', mt: 0.5 }}>
              Competency assessments recorded
            </Box>
          </CardContent>
        </Card>

        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500, color: 'text.secondary' }}>
              Competent Results Recorded
            </CardTitle>
            <CheckCircleIcon sx={{ height: 20, width: 20, color: 'success.main' }} />
          </CardHeader>
          <CardContent>
            <Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>{stats.competentCount}</Box>
            <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary', mt: 0.5 }}>
              A count, not a rate. See a learner&apos;s Progress for the full denominator.
            </Box>
          </CardContent>
        </Card>

        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500, color: 'text.secondary' }}>
              Industry Attachments
            </CardTitle>
            <BusinessIcon sx={{ height: 20, width: 20, color: 'warning.main' }} />
          </CardHeader>
          <CardContent>
            <Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>{stats.activeAttachments}</Box>
            <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary', mt: 0.5 }}>
              Active placements ({stats.pendingApproval} pending)
            </Box>
          </CardContent>
        </Card>
      </Box>

      {/* Tabs for different sections */}
      <Tabs value={activeTab} onValueChange={setActiveTab}>
        <TabsList>
          <TabsTrigger value="overview">Overview</TabsTrigger>
          <TabsTrigger value="trades">Trades</TabsTrigger>
          <TabsTrigger value="partners">Partners</TabsTrigger>
        </TabsList>

        <TabsContent value="overview" sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
          <Box sx={{ gridTemplateColumns: { md: 'repeat(2, 1fr)' } ,  display: 'grid', gap: 3 }}>
            <Card>
              <CardHeader>
                <CardTitle>Quick Actions</CardTitle>
              </CardHeader>
              <CardContent sx={{ display: 'flex', flexDirection: 'column', gap: 1.5 }}>
                <Button
                  sx={{ width: '100%', justifyContent: 'flex-start' }}
                  variant="outline"
                  onClick={() => { void navigate("/tvet/units"); }}
                >
                  <SchoolIcon sx={{ mr: 1, height: 16, width: 16 }} />
                  Manage Competency Units
                </Button>
                <Button
                  sx={{ width: '100%', justifyContent: 'flex-start' }}
                  variant="outline"
                  onClick={() => { void navigate("/tvet/assessments"); }}
                >
                  <AssignmentIcon sx={{ mr: 1, height: 16, width: 16 }} />
                  Record Assessment
                </Button>
                <Button
                  sx={{ width: '100%', justifyContent: 'flex-start' }}
                  variant="outline"
                  onClick={() => { void navigate("/tvet/attachments"); }}
                >
                  <BusinessIcon sx={{ mr: 1, height: 16, width: 16 }} />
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
                  <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.5 }}>
                    {assessments.slice(0, 5).map((assessment) => (
                      <Box
                        key={assessment.id} sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', p: 1, border: 1, borderColor: 'divider', borderRadius: 1 }}>
                        <div>
                          <Box component="p" sx={{ fontSize: '0.875rem', fontWeight: 500 }}>
                            {unitTitle(assessment.competency_units)}
                          </Box>
                          <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary' }}>
                            {assessment.students?.first_name} {assessment.students?.last_name}
                          </Box>
                        </div>
                        <Badge
                          variant={assessment.overall_result === "competent" ? "default" : "secondary"}
                        >
                          {assessment.overall_result === "competent" ? "C" : "NYC"}
                        </Badge>
                      </Box>
                    ))}
                  </Box>
                ) : (
                  <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary', textAlign: 'center', py: 4 }}>
                    No assessments recorded yet
                  </Box>
                )}
              </CardContent>
            </Card>
          </Box>
        </TabsContent>

        <TabsContent value="trades">
          <TradeList />
        </TabsContent>

        <TabsContent value="partners">
          <PartnerList />
        </TabsContent>
      </Tabs>
    </Box>
  );
}

