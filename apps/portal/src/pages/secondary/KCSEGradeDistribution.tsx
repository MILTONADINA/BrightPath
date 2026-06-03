/**
 * KCSE Grade Distribution Chart
 * Bar chart showing grade distribution for KCSE analytics
 */

import EmojiEventsIcon from "@mui/icons-material/EmojiEvents";
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import Box from "@mui/material/Box";

interface GradeDistributionItem {
  grade: string;
  plain: number;
  count: number;
}

interface KCSEGradeDistributionProps {
  gradeDistribution: GradeDistributionItem[];
  totalCandidates: number;
}

export function KCSEGradeDistribution({ gradeDistribution, totalCandidates }: KCSEGradeDistributionProps) {
  return (
    <Card>
      <CardHeader>
        <CardTitle sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
          <EmojiEventsIcon sx={{ height: 20, width: 20 }} />
          Grade Distribution
        </CardTitle>
      </CardHeader>
      <CardContent>
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.5 }}>
          {gradeDistribution.map((item) => (
            <Box key={item.grade} sx={{ display: 'flex', alignItems: 'center', gap: 2 }}>
              <Box sx={{ width: '48px', fontWeight: 700, textAlign: 'center' }}>
                <Badge variant={item.plain >= 0 ? 'default' : 'secondary'}>
                  {item.grade}
                </Badge>
              </Box>
              <Box sx={{ flex: 1 }}>
                <Box sx={{ height: '24px', bgcolor: 'action.hover', borderRadius: '9999px', overflow: 'hidden' }}>
                  <Box
                    className={`h-full transition-all ${
                      item.grade.startsWith('A') ? 'bg-yellow-500' :
                      item.grade.startsWith('B') ? 'bg-green-500' :
                      item.grade.startsWith('C') ? 'bg-blue-500' : 'bg-gray-400'
                    }`}
                    sx={{ width: `${(item.count / totalCandidates) * 100 * 3}%` }}
                  />
                </Box>
              </Box>
              <Box sx={{ width: '64px', textAlign: 'right', fontWeight: 500 }}>{item.count}</Box>
            </Box>
          ))}
        </Box>
      </CardContent>
    </Card>
  );
}
