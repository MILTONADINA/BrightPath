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
import { useTranslation } from "react-i18next";

interface StudentAtRisk { id: string; name: string; className: string; riskScore: number; reasons: string[]; }
interface Engagement { id: string; name: string; engagementScore: number; attendanceRate: number; }
interface ClassPerf { id: string; name: string; averageScore: number; studentCount: number; }

export default function AdvancedAnalyticsDashboard() {
  const { t } = useTranslation('pages');
  const { data: atRisk, isLoading: atRiskLoading, error: atRiskError } = useStudentsAtRisk();
  const { data: engagement, isLoading: engagementLoading, error: engagementError } = useStudentEngagement();
  const { data: classComparison, isLoading: classComparisonLoading, error: classComparisonError } = useClassComparison();

  const isLoading = riskLoading || engagementLoading || classLoading;

  if (isLoading) {
    return <div className="flex items-center justify-center min-h-[400px]"><CircularProgress className="h-8 w-8 animate-spin text-primary" /></div>;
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
  const typedAtRisk = (atRisk || []) as StudentAtRisk[];
  const typedEngagement = (engagement || []) as Engagement[];
  const typedClasses = (classComparison || []) as ClassPerf[];

  const avgEngagement = typedEngagement.length > 0 ? (typedEngagement.reduce((s, e) => s + e.engagementScore, 0) / typedEngagement.length).toFixed(1) : "0";
  const avgClassScore = typedClasses.length > 0 ? (typedClasses.reduce((s, c) => s + c.averageScore, 0) / typedClasses.length).toFixed(1) : "0";

  return (
    <div className="space-y-6">
      <PageHeader title="Advanced Analytics" description="View comprehensive school analytics and insights" />

      <div className="grid gap-4 md:grid-cols-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">At-Risk Students</CardTitle>
            <WarningIcon className="h-4 w-4 text-red-500" />
          </CardHeader>
          <CardContent><div className="text-2xl font-bold text-red-600">{typedAtRisk.length}</div></CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Avg Engagement</CardTitle>
            <TrendingUpIcon className="h-4 w-4 text-green-500" />
          </CardHeader>
          <CardContent><div className="text-2xl font-bold text-green-600">{avgEngagement}%</div></CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Class Avg Score</CardTitle>
            <SchoolIcon className="h-4 w-4 text-purple-500" />
          </CardHeader>
          <CardContent><div className="text-2xl font-bold text-purple-600">{avgClassScore}%</div></CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Classes Tracked</CardTitle>
            <AnalyticsIcon className="h-4 w-4 text-blue-500" />
          </CardHeader>
          <CardContent><div className="text-2xl font-bold text-blue-600">{typedClasses.length}</div></CardContent>
        </Card>
      </div>

      <Tabs defaultValue="risk" className="space-y-4">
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
                        <TableCell className="font-medium">{s.name}</TableCell>
                        <TableCell>{s.className}</TableCell>
                        <TableCell><Badge className={s.riskScore > 70 ? "bg-red-100 text-red-800" : "bg-yellow-100 text-yellow-800"}>{s.riskScore}%</Badge></TableCell>
                        <TableCell>{s.reasons?.join(", ") || "-"}</TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              ) : (<div className="text-center py-8 text-green-600">✓ No students at risk</div>)}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="engagement">
          <Card>
            <CardHeader><CardTitle>Student Engagement</CardTitle><CardDescription>{typedEngagement.length} students</CardDescription></CardHeader>
            <CardContent>
              {typedEngagement.length > 0 ? (
                <div className="space-y-4">
                  {typedEngagement.slice(0, 10).map((e) => (
                    <div key={e.id} className="flex items-center gap-4">
                      <div className="w-32 font-medium truncate">{e.name}</div>
                      <div className="flex-1"><Progress value={e.engagementScore} className="h-2" /></div>
                      <div className="w-16 text-right">{e.engagementScore}%</div>
                    </div>
                  ))}
                </div>
              ) : (<div className="text-center py-8 text-muted-foreground">No engagement data</div>)}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="classes">
          <Card>
            <CardHeader><CardTitle>Class Performance</CardTitle><CardDescription>{typedClasses.length} classes</CardDescription></CardHeader>
            <CardContent>
              {typedClasses.length > 0 ? (
                <Table>
                  <TableHeader><TableRow><TableHead>Class</TableHead><TableHead className="text-center">Students</TableHead><TableHead className="text-center">Avg Score</TableHead></TableRow></TableHeader>
                  <TableBody>
                    {typedClasses.slice(0, 15).map((c) => (
                      <TableRow key={c.id}>
                        <TableCell className="font-medium">{c.name}</TableCell>
                        <TableCell className="text-center">{c.studentCount}</TableCell>
                        <TableCell className="text-center"><Badge className={c.averageScore >= 70 ? "bg-green-100 text-green-800" : "bg-yellow-100 text-yellow-800"}>{c.averageScore}%</Badge></TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              ) : (<div className="text-center py-8 text-muted-foreground">No class data</div>)}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}
