import React, { useState, type ComponentProps } from 'react';
import BarChartIcon from "@mui/icons-material/BarChart";
import MenuBookIcon from "@mui/icons-material/MenuBook";
import PeopleIcon from "@mui/icons-material/People";
import TrendingDownIcon from "@mui/icons-material/TrendingDown";
import TrendingUpIcon from "@mui/icons-material/TrendingUp";
import MilitaryTechIcon from "@mui/icons-material/MilitaryTech";
import { useQuery } from '@tanstack/react-query';
import { useAuth } from '@/contexts/AuthContext';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';

import { Badge } from '@/components/ui/badge';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';

import { LoadingSpinner } from '@/components/shared/LoadingSpinner';
import { ErrorState } from '@/components/shared/ErrorState';
import { EmptyState } from '@/components/shared/EmptyState';
import { backendApi } from '@/lib/backend-api';
import { KCSEGradeDistribution } from './KCSEGradeDistribution';
import { KCSETrendCard } from './KCSETrendCard';
import type { TrendPoint } from './kcse-trend';

/** Response of GET /analytics/kcse/:year (KcseAnalyticsService.getAnalytics). */
interface KCSEAnalyticsData {
  totalCandidates: number;
  meanScore: number;
  meanGrade: string;
  universityQualified: number;
  collegeQualified: number;
  topScore: string;
  improvement: string;
  subjectAnalysis: { subject: string; mean: number; grade: string; improvement: string }[];
  gradeDistribution: ComponentProps<typeof KCSEGradeDistribution>['gradeDistribution'];
  streamPerformance: { stream: string; mean: number; candidates: number; topGrade: string }[];
  yearlyTrend: TrendPoint[];
}

import Box from "@mui/material/Box";

// Hook to fetch KCSE analytics data
function useKCSEAnalytics(year: string) {
  const { profile } = useAuth();
  
  return useQuery({
    queryKey: ['kcse-analytics', profile?.tenant_id, year],
    queryFn: async () => {
      const response = await backendApi.get<KCSEAnalyticsData>(`/analytics/kcse/${year}`);
      return response.data;
    },
    enabled: !!profile?.tenant_id,
  });
}

const KCSEAnalytics: React.FC = () => {
  const [selectedYear, setSelectedYear] = useState('2025');

  // Fetch KCSE data from API
  const { data: kcseData, isLoading, error } = useKCSEAnalytics(selectedYear);

  /*
   * `kcseStats` used to be `kcseData || { totalCandidates: 185, meanScore:
   * 62.5, … }` — a whole invented cohort: eight subject means, a twelve-band
   * grade distribution, four streams and a five-year trend. It was unreachable
   * only because the render block below gates on `kcseData`; one gate change
   * away from painting a school's KCSE results out of thin air. There is no
   * fallback now: the empty state is the answer when there is no data.
   */
  const kcseStats = kcseData;

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
      {/* Header */}
      <Box sx={{ display: 'flex', flexDirection: { xs: 'column', md: 'row' }, alignItems: { md: 'center' }, justifyContent: { md: 'space-between' } }}>
        <div>
          <Box component="h1" sx={{ fontSize: '1.875rem', fontWeight: 700, display: 'flex', alignItems: 'center', gap: 1 }}>
            <BarChartIcon sx={{ height: 32, width: 32, color: 'success.main' }} />
            KCSE Analytics
          </Box>
          <Box component="p" sx={{ color: 'text.secondary' }}>
            Kenya Certificate of Secondary Education performance analysis
          </Box>
        </div>
        <Select value={selectedYear} onValueChange={setSelectedYear}>
          <SelectTrigger sx={{ width: '150px' }}>
            <SelectValue placeholder="Select year" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="2025">2025</SelectItem>
            <SelectItem value="2024">2024</SelectItem>
            <SelectItem value="2023">2023</SelectItem>
            <SelectItem value="2022">2022</SelectItem>
          </SelectContent>
      </Select>
      </Box>

      {/* Loading State */}
      {isLoading && (
        <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', py: 6 }}>
          <LoadingSpinner />
        </Box>
      )}

      {/* Error State */}
      {error && !isLoading && (
        <ErrorState
          error={error}
          title="Failed to load KCSE analytics"
          message="Please try again or contact support if the problem persists."
          retry={() => window.location.reload()}
        />
      )}

      {/* Empty State - when API returns no data */}
      {!isLoading && !error && !kcseData && (
        <EmptyState
          title="No KCSE Results Available"
          description="KCSE results for the selected year have not been uploaded yet. Results will appear here once they are imported."
        />
      )}

      {/* Main Content - only show when we have data */}
      {!isLoading && !error && kcseStats && (
        <>
      {/* Key Metrics */}
      <Box sx={{ gridTemplateColumns: { md: 'repeat(4, 1fr)' } ,  display: 'grid', gap: 2 }}>
        <Card>
          <CardHeader sx={{ pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Total Candidates</CardTitle>
          </CardHeader>
          <CardContent>
            <Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>{kcseStats.totalCandidates}</Box>
            <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary' }}>Form 4 graduates</Box>
          </CardContent>
        </Card>
        <Card>
          <CardHeader sx={{ pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Mean Grade</CardTitle>
          </CardHeader>
          <CardContent>
            <Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'green.600' }}>{kcseStats.meanGrade}</Box>
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5, fontSize: '0.75rem', color: 'green.600' }}>
              <TrendingUpIcon sx={{ height: 12, width: 12 }} />
              {kcseStats.improvement} from last year
            </Box>
          </CardContent>
        </Card>
        <Card>
          <CardHeader sx={{ pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>University Qualified</CardTitle>
          </CardHeader>
          <CardContent>
            <Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'blue.600' }}>{kcseStats.universityQualified}</Box>
            <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary' }}>C+ and above ({Math.round((kcseStats.universityQualified / kcseStats.totalCandidates) * 100)}%)</Box>
          </CardContent>
        </Card>
        <Card>
          <CardHeader sx={{ pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Top Score</CardTitle>
          </CardHeader>
          <CardContent>
            <Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'yellow.600', display: 'flex', alignItems: 'center', gap: 1 }}>
              <MilitaryTechIcon sx={{ height: 20, width: 20 }} />
              {kcseStats.topScore}
            </Box>
          </CardContent>
        </Card>
      </Box>

      <Tabs defaultValue="overview">
        <TabsList>
          <TabsTrigger value="overview">Overview</TabsTrigger>
          <TabsTrigger value="subjects">Subject Analysis</TabsTrigger>
          <TabsTrigger value="streams">Stream Performance</TabsTrigger>
          <TabsTrigger value="trends">Trends</TabsTrigger>
        </TabsList>

        <TabsContent value="overview" sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
          <KCSEGradeDistribution
            gradeDistribution={kcseStats.gradeDistribution}
            totalCandidates={kcseStats.totalCandidates}
          />
        </TabsContent>

        <TabsContent value="subjects" sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
          <Card>
            <CardHeader>
              <CardTitle sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                <MenuBookIcon sx={{ height: 20, width: 20 }} />
                Subject Performance Analysis
              </CardTitle>
            </CardHeader>
            <CardContent>
              <Box sx={{ display: 'grid', gridTemplateColumns: { xs: 'repeat(1, minmax(0, 1fr))', md: 'repeat(2, 1fr)' }, gap: 2 }}>
                {kcseStats.subjectAnalysis.map((subject) => (
                  <Box key={subject.subject} sx={{ p: 2, border: 1, borderColor: 'divider', borderRadius: '8px' }}>
                    <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', mb: 1 }}>
                      <Box component="h3" sx={{ fontWeight: 700 }}>{subject.subject}</Box>
                      <Badge>{subject.grade}</Badge>
                    </Box>
                    <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                      <Box component="span" sx={{ fontSize: '1.5rem', fontWeight: 700 }}>{subject.mean}%</Box>
                      <Box component="span" sx={{ display: 'flex', alignItems: 'center', gap: 0.5, fontSize: '0.875rem', color: subject.improvement.startsWith('+') ? 'success.main' : 'error.main' }}>
                        {subject.improvement.startsWith('+') ? (
                          <TrendingUpIcon sx={{ height: 16, width: 16 }} />
                        ) : (
                          <TrendingDownIcon sx={{ height: 16, width: 16 }} />
                        )}
                        {subject.improvement}
                      </Box>
                    </Box>
                    <Box sx={{ mt: 1, height: '8px', bgcolor: 'action.hover', borderRadius: '9999px' }}>
                      <Box
                        sx={{ height: 8, bgcolor: 'primary.main', borderRadius: '50%', transition: 'all 150ms', width: `${subject.mean}%` }}
                      />
                    </Box>
                  </Box>
                ))}
              </Box>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="streams" sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
          <Card>
            <CardHeader>
              <CardTitle sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                <PeopleIcon sx={{ height: 20, width: 20 }} />
                Performance by Stream
              </CardTitle>
            </CardHeader>
            <CardContent>
              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
                {kcseStats.streamPerformance.map((stream) => (
                  <Box key={stream.stream} sx={{ p: 2, bgcolor: 'action.hover', borderRadius: '8px' }}>
                    <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', mb: 1 }}>
                      <div>
                        <Box component="h3" sx={{ fontWeight: 700 }}>{stream.stream}</Box>
                        <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>{stream.candidates} candidates</Box>
                      </div>
                      <Box sx={{ textAlign: 'right' }}>
                        <Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>{stream.mean}%</Box>
                        <Badge variant="outline">Top: {stream.topGrade}</Badge>
                      </Box>
                    </Box>
                    <Box sx={{ height: '12px', bgcolor: 'background.default', borderRadius: '9999px' }}>
                      <Box
                        sx={{ height: 12, bgcolor: 'primary.main', borderRadius: '50%', transition: 'all 150ms', width: `${stream.mean}%` }}
                      />
                    </Box>
                  </Box>
                ))}
              </Box>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="trends" sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
          <KCSETrendCard yearlyTrend={kcseStats.yearlyTrend} />
        </TabsContent>
      </Tabs>
        </>
      )}
    </Box>
  );
};

export default KCSEAnalytics;
