import React, { useState } from 'react';
import BarChartIcon from "@mui/icons-material/BarChart";
import EmojiEventsIcon from "@mui/icons-material/EmojiEvents";
import GpsFixedIcon from "@mui/icons-material/GpsFixed";
import MenuBookIcon from "@mui/icons-material/MenuBook";
import PeopleIcon from "@mui/icons-material/People";
import TrendingDownIcon from "@mui/icons-material/TrendingDown";
import TrendingUpIcon from "@mui/icons-material/TrendingUp";
import { Medal } from "lucide-react";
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
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center md:justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight flex items-center gap-2">
            <BarChartIcon className="h-8 w-8 text-green-500" />
            KCSE Analytics
          </h1>
          <p className="text-muted-foreground">
            Kenya Certificate of Secondary Education performance analysis
          </p>
        </div>
        <Select value={selectedYear} onValueChange={setSelectedYear}>
          <SelectTrigger className="w-[150px]">
            <SelectValue placeholder="Select year" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="2025">2025</SelectItem>
            <SelectItem value="2024">2024</SelectItem>
            <SelectItem value="2023">2023</SelectItem>
            <SelectItem value="2022">2022</SelectItem>
          </SelectContent>
      </Select>
      </div>

      {/* Loading State */}
      {isLoading && (
        <div className="flex items-center justify-center py-12">
          <LoadingSpinner />
        </div>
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
      <div className="grid gap-4 md:grid-cols-4">
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium">Total Candidates</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{kcseStats.totalCandidates}</div>
            <p className="text-xs text-muted-foreground">Form 4 graduates</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium">Mean Grade</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-green-600">{kcseStats.meanGrade}</div>
            <div className="flex items-center gap-1 text-xs text-green-600">
              <TrendingUpIcon className="h-3 w-3" />
              {kcseStats.improvement} from last year
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium">University Qualified</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-blue-600">{kcseStats.universityQualified}</div>
            <p className="text-xs text-muted-foreground">C+ and above ({Math.round((kcseStats.universityQualified / kcseStats.totalCandidates) * 100)}%)</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium">Top Score</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-yellow-600 flex items-center gap-2">
              <Medal className="h-5 w-5" />
              {kcseStats.topScore}
            </div>
          </CardContent>
        </Card>
      </div>

      <Tabs defaultValue="overview">
        <TabsList>
          <TabsTrigger value="overview">Overview</TabsTrigger>
          <TabsTrigger value="subjects">Subject Analysis</TabsTrigger>
          <TabsTrigger value="streams">Stream Performance</TabsTrigger>
          <TabsTrigger value="trends">Trends</TabsTrigger>
        </TabsList>

        <TabsContent value="overview" className="space-y-4">
          {/* Grade Distribution */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <EmojiEventsIcon className="h-5 w-5" />
                Grade Distribution
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-3">
                {kcseStats.gradeDistribution.map((item) => (
                  <div key={item.grade} className="flex items-center gap-4">
                    <div className="w-12 font-bold text-center">
                      <Badge variant={item.plain >= 0 ? 'default' : 'secondary'}>
                        {item.grade}
                      </Badge>
                    </div>
                    <div className="flex-1">
                      <div className="h-6 bg-muted rounded-full overflow-hidden">
                        <div 
                          className={`h-full transition-all ${
                            item.grade.startsWith('A') ? 'bg-yellow-500' :
                            item.grade.startsWith('B') ? 'bg-green-500' :
                            item.grade.startsWith('C') ? 'bg-blue-500' : 'bg-gray-400'
                          }`}
                          style={{ width: `${(item.count / kcseStats.totalCandidates) * 100 * 3}%` }}
                        />
                      </div>
                    </div>
                    <div className="w-16 text-right font-medium">{item.count}</div>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="subjects" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <MenuBookIcon className="h-5 w-5" />
                Subject Performance Analysis
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {kcseStats.subjectAnalysis.map((subject) => (
                  <div key={subject.subject} className="p-4 border rounded-lg">
                    <div className="flex items-center justify-between mb-2">
                      <h3 className="font-bold">{subject.subject}</h3>
                      <Badge>{subject.grade}</Badge>
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="text-2xl font-bold">{subject.mean}%</span>
                      <span className={`flex items-center gap-1 text-sm ${
                        subject.improvement.startsWith('+') ? 'text-green-600' : 'text-red-600'
                      }`}>
                        {subject.improvement.startsWith('+') ? (
                          <TrendingUpIcon className="h-4 w-4" />
                        ) : (
                          <TrendingDownIcon className="h-4 w-4" />
                        )}
                        {subject.improvement}
                      </span>
                    </div>
                    <div className="mt-2 h-2 bg-muted rounded-full">
                      <div 
                        className="h-2 bg-primary rounded-full transition-all"
                        style={{ width: `${subject.mean}%` }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="streams" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <PeopleIcon className="h-5 w-5" />
                Performance by Stream
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-4">
                {kcseStats.streamPerformance.map((stream) => (
                  <div key={stream.stream} className="p-4 bg-muted rounded-lg">
                    <div className="flex items-center justify-between mb-2">
                      <div>
                        <h3 className="font-bold">{stream.stream}</h3>
                        <p className="text-sm text-muted-foreground">{stream.candidates} candidates</p>
                      </div>
                      <div className="text-right">
                        <div className="text-2xl font-bold">{stream.mean}%</div>
                        <Badge variant="outline">Top: {stream.topGrade}</Badge>
                      </div>
                    </div>
                    <div className="h-3 bg-background rounded-full">
                      <div 
                        className="h-3 bg-primary rounded-full transition-all"
                        style={{ width: `${stream.mean}%` }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="trends" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <TrendingUpIcon className="h-5 w-5" />
                5-Year Performance Trend
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="flex items-end gap-4 h-64">
                {kcseStats.yearlyTrend.map((year) => (
                  <div key={year.year} className="flex-1 flex flex-col items-center">
                    <div 
                      className="w-full bg-primary rounded-t transition-all flex items-end justify-center"
                      style={{ height: `${year.mean * 3}px` }}
                    >
                      <span className="text-white text-sm font-bold mb-2">{year.mean}%</span>
                    </div>
                    <div className="mt-2 font-medium">{year.year}</div>
                  </div>
                ))}
              </div>
              <div className="mt-6 p-4 bg-green-50 rounded-lg">
                <div className="flex items-center gap-2 text-green-700">
                  <TrendingUpIcon className="h-5 w-5" />
                  <span className="font-medium">
                    Consistent improvement over 5 years: +8.3 points from 2021 to 2025
                  </span>
                </div>
              </div>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
        </>
      )}
    </div>
  );
};

export default KCSEAnalytics;
