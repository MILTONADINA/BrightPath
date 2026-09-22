import Box from '@mui/material/Box';
import DescriptionIcon from '@mui/icons-material/Description';
import EmojiEventsIcon from '@mui/icons-material/EmojiEvents';
import TrendingUpIcon from '@mui/icons-material/TrendingUp';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { formatScoreRange } from './classReportExport';

interface ClassPerformanceSummaryProps {
  performance: {
    avgScore: number | string;
    totalStudents: number;
    passRate: number | string;
    lowestScore: number | null | undefined;
    highestScore: number | null | undefined;
  };
}

export function ClassPerformanceSummary({ performance }: ClassPerformanceSummaryProps) {
  return (
    <Box
      sx={{
        display: 'grid',
        gap: 2,
        gridTemplateColumns: { xs: '1fr', md: 'repeat(3, 1fr)' },
      }}
    >
      <Card>
        <CardHeader sx={{ pb: 1.5 }}>
          <Box
            sx={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
            }}
          >
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>
              Average Score
            </CardTitle>
            <TrendingUpIcon sx={{ height: 16, width: 16, color: 'text.secondary' }} />
          </Box>
        </CardHeader>
        <CardContent>
          <Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>{performance.avgScore}%</Box>
          <Box
            component="p"
            sx={{ fontSize: '0.75rem', color: 'text.secondary', mt: 0.5 }}
          >
            Across {performance.totalStudents} students
          </Box>
        </CardContent>
      </Card>

      <Card>
        <CardHeader sx={{ pb: 1.5 }}>
          <Box
            sx={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
            }}
          >
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Pass Rate</CardTitle>
            <EmojiEventsIcon sx={{ height: 16, width: 16, color: 'text.secondary' }} />
          </Box>
        </CardHeader>
        <CardContent>
          <Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>{performance.passRate}%</Box>
          <Box
            component="p"
            sx={{ fontSize: '0.75rem', color: 'text.secondary', mt: 0.5 }}
          >
            Students scoring 50% or above
          </Box>
        </CardContent>
      </Card>

      <Card>
        <CardHeader sx={{ pb: 1.5 }}>
          <Box
            sx={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
            }}
          >
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Score Range</CardTitle>
            <DescriptionIcon sx={{ height: 16, width: 16, color: 'text.secondary' }} />
          </Box>
        </CardHeader>
        <CardContent>
          <Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>
            {formatScoreRange(performance.lowestScore, performance.highestScore)}
          </Box>
          <Box
            component="p"
            sx={{ fontSize: '0.75rem', color: 'text.secondary', mt: 0.5 }}
          >
            Lowest to highest
          </Box>
        </CardContent>
      </Card>
    </Box>
  );
}
