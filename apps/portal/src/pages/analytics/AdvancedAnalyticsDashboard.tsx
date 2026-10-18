/**
 * Advanced Analytics Dashboard
 * View comprehensive school analytics
 */

import AnalyticsIcon from "@mui/icons-material/Analytics";
import { ErrorState } from "@/components/shared/ErrorState";
import TrendingUpIcon from "@mui/icons-material/TrendingUp";
import WarningIcon from "@mui/icons-material/Warning";
import SchoolIcon from "@mui/icons-material/School";
import CircularProgress from "@mui/material/CircularProgress";
import { PageHeader } from "@/components/shared/PageHeader";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useStudentsAtRisk, useStudentEngagement, useClassComparison } from "@/hooks/useAdvancedAnalytics";

import Box from "@mui/material/Box";

interface StudentAtRisk { id: string; name: string; className: string; riskScore: number; reasons: string[]; }
interface Engagement { id: string; name: string; engagementScore: number; attendanceRate: number; }
interface ClassPerf { id: string; name: string; averageScore: number; studentCount: number; }

export default function AdvancedAnalyticsDashboard() {
  const { data: atRisk, isLoading: riskLoading, error: riskError, refetch: refetchRisk } = useStudentsAtRisk();
  const { data: engagement, isLoading: engagementLoading, error: engagementError, refetch: refetchEngagement } = useStudentEngagement();
  const { data: classComparison, isLoading: classLoading, error: classError, refetch: refetchClasses } = useClassComparison();

  const isLoading = riskLoading || engagementLoading || classLoading;

  if (isLoading) {
    return <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: '400px' }}><CircularProgress size={32} sx={{ color: 'primary.main' }} /></Box>;
  }


  const error = riskError || engagementError || classError;
  // INV-TRUTH-001: no failed analytics slice may become a zero KPI or a reassuring empty panel.
  if (error) {
    return (
      <ErrorState
        error={error}
        title="Failed to load"
        message="Please try again or contact support."
        retry={() => { void Promise.all([refetchRisk(), refetchEngagement(), refetchClasses()]); }}
      />
    );
  }
  const typedAtRisk = (atRisk || []) as StudentAtRisk[];
  const typedEngagement = (engagement || []) as Engagement[];
  const typedClasses = (classComparison || []) as ClassPerf[];

  const avgEngagement = typedEngagement.length > 0 ? (typedEngagement.reduce((s, e) => s + e.engagementScore, 0) / typedEngagement.length).toFixed(1) : "0";
  const avgClassScore = typedClasses.length > 0 ? (typedClasses.reduce((s, c) => s + c.averageScore, 0) / typedClasses.length).toFixed(1) : "0";

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
      <PageHeader title="Advanced Analytics" description="View comprehensive school analytics and insights" />

      <Box sx={{ gridTemplateColumns: { md: 'repeat(4, 1fr)' } ,  display: 'grid', gap: 2 }}>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>At-Risk Students</CardTitle>
            <WarningIcon sx={{ height: 16, width: 16, color: 'error.main' }} />
          </CardHeader>
          <CardContent><Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'red.600' }}>{typedAtRisk.length}</Box></CardContent>
        </Card>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Avg Engagement</CardTitle>
            <TrendingUpIcon sx={{ height: 16, width: 16, color: 'success.main' }} />
          </CardHeader>
          <CardContent><Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'green.600' }}>{avgEngagement}%</Box></CardContent>
        </Card>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Class Avg Score</CardTitle>
            <SchoolIcon sx={{ height: 16, width: 16, color: 'secondary.main' }} />
          </CardHeader>
          <CardContent><Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'purple.600' }}>{avgClassScore}%</Box></CardContent>
        </Card>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Classes Tracked</CardTitle>
            <AnalyticsIcon sx={{ height: 16, width: 16, color: 'primary.main' }} />
          </CardHeader>
          <CardContent><Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'blue.600' }}>{typedClasses.length}</Box></CardContent>
        </Card>
      </Box>

      <Tabs defaultValue="risk" sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
        <TabsList><TabsTrigger value="risk">At-Risk</TabsTrigger><TabsTrigger value="engagement">Engagement</TabsTrigger><TabsTrigger value="classes">Classes</TabsTrigger></TabsList>

        <TabsContent value="risk">
          <Card>
            <CardHeader><CardTitle>Students At Risk</CardTitle><CardDescription>{typedAtRisk.length} students need attention</CardDescription></CardHeader>
            <CardContent>
              {typedAtRisk.length > 0 ? (
                <Table>
                  <TableHeader><TableRow><TableHead>Student</TableHead><TableHead>Class</TableHead><TableHead>Risk Score</TableHead><TableHead>Reasons</TableHead></TableRow></TableHeader>
                  <TableBody>
                    {typedAtRisk.slice(0, 15).map((s) => (
                      <TableRow key={s.id}>
                        <TableCell sx={{ fontWeight: 500 }}>{s.name}</TableCell>
                        <TableCell>{s.className}</TableCell>
                        <TableCell><Badge className={s.riskScore > 70 ? "bg-red-100 text-red-800" : "bg-yellow-100 text-yellow-800"}>{s.riskScore}%</Badge></TableCell>
                        <TableCell>{s.reasons?.join(", ") || "-"}</TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              ) : (<Box sx={{ textAlign: 'center', py: 4, color: 'green.600' }}>✓ No students at risk</Box>)}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="engagement">
          <Card>
            <CardHeader><CardTitle>Student Engagement</CardTitle><CardDescription>{typedEngagement.length} students</CardDescription></CardHeader>
            <CardContent>
              {typedEngagement.length > 0 ? (
                <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
                  {typedEngagement.slice(0, 10).map((e) => (
                    <Box key={e.id} sx={{ display: 'flex', alignItems: 'center', gap: 2 }}>
                      <Box sx={{ width: '128px', fontWeight: 500, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{e.name}</Box>
                      <Box sx={{ flex: 1 }}><Progress value={e.engagementScore} sx={{ height: 8 }} /></Box>
                      <Box sx={{ width: '64px', textAlign: 'right' }}>{e.engagementScore}%</Box>
                    </Box>
                  ))}
                </Box>
              ) : (<Box sx={{ textAlign: 'center', py: 4, color: 'text.secondary' }}>No engagement data</Box>)}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="classes">
          <Card>
            <CardHeader><CardTitle>Class Performance</CardTitle><CardDescription>{typedClasses.length} classes</CardDescription></CardHeader>
            <CardContent>
              {typedClasses.length > 0 ? (
                <Table>
                  <TableHeader><TableRow><TableHead>Class</TableHead><TableHead sx={{ textAlign: 'center' }}>Students</TableHead><TableHead sx={{ textAlign: 'center' }}>Avg Score</TableHead></TableRow></TableHeader>
                  <TableBody>
                    {typedClasses.slice(0, 15).map((c) => (
                      <TableRow key={c.id}>
                        <TableCell sx={{ fontWeight: 500 }}>{c.name}</TableCell>
                        <TableCell sx={{ textAlign: 'center' }}>{c.studentCount}</TableCell>
                        <TableCell sx={{ textAlign: 'center' }}><Badge className={c.averageScore >= 70 ? "bg-green-100 text-green-800" : "bg-yellow-100 text-yellow-800"}>{c.averageScore}%</Badge></TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              ) : (<Box sx={{ textAlign: 'center', py: 4, color: 'text.secondary' }}>No class data</Box>)}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </Box>
  );
}
