import React, { useState } from 'react';
import BarChartIcon from "@mui/icons-material/BarChart";
import EmojiEventsIcon from "@mui/icons-material/EmojiEvents";
import GpsFixedIcon from "@mui/icons-material/GpsFixed";
import MenuBookIcon from "@mui/icons-material/MenuBook";
import PeopleIcon from "@mui/icons-material/People";
import TrendingDownIcon from "@mui/icons-material/TrendingDown";
import TrendingUpIcon from "@mui/icons-material/TrendingUp";
import MilitaryTechIcon from "@mui/icons-material/MilitaryTech";
import { useQuery } from '@tanstack/react-query';
import { useAuth } from '@/contexts/AuthContext';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { format } from 'date-fns';
import { LoadingSpinner } from '@/components/shared/LoadingSpinner';
import { ErrorState } from '@/components/shared/ErrorState';
import { EmptyState } from '@/components/shared/EmptyState';
import { backendApi } from '@/lib/backend-api';
import { useTranslation } from "react-i18next";
import Box from "@mui/material/Box";

// Hook to fetch KCSE analytics data
function useKCSEAnalytics(year: string) {
  const { profile } = useAuth();
  
  return useQuery({
    queryKey: ['kcse-analytics', profile?.tenant_id, year],
    queryFn: async () => {
      const response = await backendApi.get(`/analytics/kcse/${year}`);
      return response.data;
    },
    enabled: !!profile?.tenant_id,
  });
}

const KCSEAnalytics: React.FC = () => {
  const { profile } = useAuth();
  const tenantId = profile?.tenant_id;
  const [selectedYear, setSelectedYear] = useState('2025');

  // Fetch KCSE data from API
  const { data: kcseData, isLoading, error: kcseDataError } = useKCSEAnalytics(selectedYear);

  // Use API data if available, otherwise show empty state
  const kcseStats = kcseData || {
    totalCandidates: 185,
    meanScore: 62.5,
    meanGrade: 'B+',
    universityQualified: 142, // C+ and above
    collegeQualified: 35,
    topScore: 'A (87 points)',
    improvement: '+2.3',
    subjectAnalysis: [
      { subject: 'Mathematics', mean: 58.2, grade: 'C+', improvement: '+1.5' },
      { subject: 'English', mean: 62.4, grade: 'B', improvement: '+0.8' },
      { subject: 'Kiswahili', mean: 65.1, grade: 'B', improvement: '+2.1' },
      { subject: 'Physics', mean: 55.8, grade: 'C+', improvement: '-0.5' },
      { subject: 'Chemistry', mean: 54.2, grade: 'C', improvement: '+1.2' },
      { subject: 'Biology', mean: 61.5, grade: 'B-', improvement: '+3.0' },
      { subject: 'History', mean: 68.4, grade: 'B+', improvement: '+1.8' },
      { subject: 'Geography', mean: 64.2, grade: 'B', improvement: '+0.5' }
    ],
    gradeDistribution: [
      { grade: 'A', plain: 5, count: 8 },
      { grade: 'A-', plain: 4, count: 15 },
      { grade: 'B+', plain: 3, count: 28 },
      { grade: 'B', plain: 2, count: 35 },
      { grade: 'B-', plain: 1, count: 32 },
      { grade: 'C+', plain: 0, count: 24 },
      { grade: 'C', plain: -1, count: 18 },
      { grade: 'C-', plain: -2, count: 12 },
      { grade: 'D+', plain: -3, count: 8 },
      { grade: 'D', plain: -4, count: 4 },
      { grade: 'D-', plain: -5, count: 1 },
      { grade: 'E', plain: -6, count: 0 }
    ],
    streamPerformance: [
      { stream: 'Form 4A (Sciences)', mean: 65.2, candidates: 42, topGrade: 'A' },
      { stream: 'Form 4B (Sciences)', mean: 63.8, candidates: 40, topGrade: 'A-' },
      { stream: 'Form 4C (Arts)', mean: 61.5, candidates: 52, topGrade: 'A-' },
      { stream: 'Form 4D (Commerce)', mean: 59.2, candidates: 51, topGrade: 'B+' }
    ],
    yearlyTrend: [
      { year: '2021', mean: 54.2 },
      { year: '2022', mean: 56.8 },
      { year: '2023', mean: 58.5 },
      { year: '2024', mean: 60.2 },
      { year: '2025', mean: 62.5 }
    ]
  };

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
      {/* Header */}
      <Box sx={{ flexDirection: { md: 'row' }, alignItems: { md: 'center' }, justifyContent: { md: 'space-between' } ,  display: 'flex', flexDirection: 'column' }}>
        <div>
          <Box component="h1" className="tracking-tight" sx={{ fontSize: '1.875rem', fontWeight: 700, display: 'flex', alignItems: 'center', gap: 1 }}>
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
      {!isLoading && !error && kcseData && (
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
          {/* Grade Distribution */}
          <Card>
            <CardHeader>
              <CardTitle sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                <EmojiEventsIcon sx={{ height: 20, width: 20 }} />
                Grade Distribution
              </CardTitle>
            </CardHeader>
            <CardContent>
              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.5 }}>
                {kcseStats.gradeDistribution.map((item) => (
                  <Box key={item.grade} sx={{ display: 'flex', alignItems: 'center', gap: 2 }}>
                    <Box sx={{ width: '48px', fontWeight: 700, textAlign: 'center' }}>
                      <Badge variant={item.plain >= 0 ? 'default' : 'secondary'}>
                        {item.grade}
                      </Badge>
                    </Box>
                    <Box sx={{ flex: 1 }}>
                      <Box sx={{ height: '24px', bgcolor: 'action.hover', borderRadius: '9999px', overflow: 'hidden' }}>
                        <div 
                          className={`h-full transition-all ${
                            item.grade.startsWith('A') ? 'bg-yellow-500' :
                            item.grade.startsWith('B') ? 'bg-green-500' :
                            item.grade.startsWith('C') ? 'bg-blue-500' : 'bg-gray-400'
                          }`}
                          style={{ width: `${(item.count / kcseStats.totalCandidates) * 100 * 3}%` }}
                        />
                      </Box>
                    </Box>
                    <Box sx={{ width: '64px', textAlign: 'right', fontWeight: 500 }}>{item.count}</Box>
                  </Box>
                ))}
              </Box>
            </CardContent>
          </Card>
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
              <Box sx={{ gridTemplateColumns: { md: 'repeat(2, 1fr)' } ,  display: 'grid', gridTemplateColumns: 'repeat(1, minmax(0, 1fr))', gap: 2 }}>
                {kcseStats.subjectAnalysis.map((subject) => (
                  <Box key={subject.subject} sx={{ p: 2, border: 1, borderColor: 'divider', borderRadius: '8px' }}>
                    <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', mb: 1 }}>
                      <Box component="h3" sx={{ fontWeight: 700 }}>{subject.subject}</Box>
                      <Badge>{subject.grade}</Badge>
                    </Box>
                    <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                      <Box component="span" sx={{ fontSize: '1.5rem', fontWeight: 700 }}>{subject.mean}%</Box>
                      <span className={`flex items-center gap-1 text-sm ${
                        subject.improvement.startsWith('+') ? 'text-green-600' : 'text-red-600'
                      }`}>
                        {subject.improvement.startsWith('+') ? (
                          <TrendingUpIcon sx={{ height: 16, width: 16 }} />
                        ) : (
                          <TrendingDownIcon sx={{ height: 16, width: 16 }} />
                        )}
                        {subject.improvement}
                      </span>
                    </Box>
                    <Box sx={{ mt: 1, height: '8px', bgcolor: 'action.hover', borderRadius: '9999px' }}>
                      <Box
                        sx={{ height: 8, bgcolor: 'primary.main', borderRadius: '50%', transition: 'all 150ms' }}
                        style={{ width: `${subject.mean}%` }}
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
                        sx={{ height: 12, bgcolor: 'primary.main', borderRadius: '50%', transition: 'all 150ms' }}
                        style={{ width: `${stream.mean}%` }}
                      />
                    </Box>
                  </Box>
                ))}
              </Box>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="trends" sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
          <Card>
            <CardHeader>
              <CardTitle sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                <TrendingUpIcon sx={{ height: 20, width: 20 }} />
                5-Year Performance Trend
              </CardTitle>
            </CardHeader>
            <CardContent>
              <Box sx={{ display: 'flex', alignItems: 'flex-end', gap: 2, height: '256px' }}>
                {kcseStats.yearlyTrend.map((year) => (
                  <Box key={year.year} sx={{ flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
                    <Box 
                      className="rounded-t" sx={{ width: '100%', bgcolor: 'primary.main', transition: 'all 150ms', display: 'flex', alignItems: 'flex-end', justifyContent: 'center' }}
                      style={{ height: `${year.mean * 3}px` }}
                    >
                      <Box component="span" sx={{ color: 'common.white', fontSize: '0.875rem', fontWeight: 700, mb: 1 }}>{year.mean}%</Box>
                    </Box>
                    <Box sx={{ mt: 1, fontWeight: 500 }}>{year.year}</Box>
                  </Box>
                ))}
              </Box>
              <Box sx={{ mt: 3, p: 2, bgcolor: 'green.50', borderRadius: '8px' }}>
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, color: 'green.700' }}>
                  <TrendingUpIcon sx={{ height: 20, width: 20 }} />
                  <Box component="span" sx={{ fontWeight: 500 }}>
                    Consistent improvement over 5 years: +8.3 points from 2021 to 2025
                  </Box>
                </Box>
              </Box>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
        </>
      )}
    </Box>
  );
};

export default KCSEAnalytics;
