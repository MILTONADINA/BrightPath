import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import type { PrefectBoardMember, PrefectDutyAssignment } from '@/lib/api/institution';
import Box from "@mui/material/Box";

interface PrefectStatsCardsProps {
  prefects: PrefectBoardMember[] | undefined;
  dutyRoster: PrefectDutyAssignment[] | undefined;
}

export function PrefectStatsCards({ prefects, dutyRoster }: PrefectStatsCardsProps) {
  return (
    <Box sx={{ gridTemplateColumns: { md: 'repeat(4, 1fr)' }, display: 'grid', gap: 2 }}>
      <Card>
        <CardHeader sx={{ pb: 1 }}><CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Total Prefects</CardTitle></CardHeader>
        <CardContent><Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>{prefects?.length || 0}</Box></CardContent>
      </Card>
      <Card>
        <CardHeader sx={{ pb: 1 }}><CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>School Prefects</CardTitle></CardHeader>
        <CardContent>
          <Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'blue.600' }}>
            {prefects?.filter((p: PrefectBoardMember) => p.category === 'school').length || 0}
          </Box>
        </CardContent>
      </Card>
      <Card>
        <CardHeader sx={{ pb: 1 }}><CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>House Prefects</CardTitle></CardHeader>
        <CardContent>
          <Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'purple.600' }}>
            {prefects?.filter((p: PrefectBoardMember) => p.category === 'house').length || 0}
          </Box>
        </CardContent>
      </Card>
      <Card>
        <CardHeader sx={{ pb: 1 }}><CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Duties This Week</CardTitle></CardHeader>
        <CardContent><Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'green.600' }}>{dutyRoster?.length || 0}</Box></CardContent>
      </Card>
    </Box>
  );
}
