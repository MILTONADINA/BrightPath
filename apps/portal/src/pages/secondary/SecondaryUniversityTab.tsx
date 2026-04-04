import React from 'react';
import BusinessIcon from "@mui/icons-material/Business";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import Box from "@mui/material/Box";

interface UniversityStat {
  university: string;
  applications: number;
  accepted: number;
}

interface SecondaryUniversityTabProps {
  universityStats: UniversityStat[];
}

export const SecondaryUniversityTab: React.FC<SecondaryUniversityTabProps> = ({ universityStats }) => {
  return (
    <>
      {/* University Applications */}
      <Card>
        <CardHeader>
          <CardTitle sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
            <BusinessIcon sx={{ height: 20, width: 20 }} />
            University Application Tracker
          </CardTitle>
          <CardDescription>Form 4 students' university applications</CardDescription>
        </CardHeader>
        <CardContent>
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
            {universityStats.map((uni) => (
              <Box key={uni.university} sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', p: 2, bgcolor: 'action.hover', borderRadius: '8px' }}>
                <div>
                  <Box component="p" sx={{ fontWeight: 500 }}>{uni.university}</Box>
                  <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>
                    {uni.applications} applications
                  </Box>
                </div>
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 2 }}>
                  <Box sx={{ textAlign: 'right' }}>
                    <Box component="p" sx={{ fontSize: '1.25rem', fontWeight: 700, color: 'success.main' }}>{uni.accepted}</Box>
                    <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>Accepted</Box>
                  </Box>
                  <Badge variant="outline">
                    {Math.round((uni.accepted / uni.applications) * 100)}% success
                  </Badge>
                </Box>
              </Box>
            ))}
          </Box>
        </CardContent>
      </Card>

      {/* KUCCPS Summary */}
      <Card>
        <CardHeader>
          <CardTitle>KUCCPS/JAAB Summary</CardTitle>
        </CardHeader>
        <CardContent>
          <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gap: 2, textAlign: 'center' }}>
            <Box sx={{ p: 2, bgcolor: 'green.50', borderRadius: '8px' }}>
              <Box component="p" sx={{ fontSize: '1.875rem', fontWeight: 700, color: 'success.main' }}>156</Box>
              <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>University Placements</Box>
            </Box>
            <Box sx={{ p: 2, bgcolor: 'blue.50', borderRadius: '8px' }}>
              <Box component="p" sx={{ fontSize: '1.875rem', fontWeight: 700, color: 'primary.main' }}>42</Box>
              <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>College Placements</Box>
            </Box>
            <Box sx={{ p: 2, bgcolor: 'purple.50', borderRadius: '8px' }}>
              <Box component="p" sx={{ fontSize: '1.875rem', fontWeight: 700, color: 'secondary.main' }}>18</Box>
              <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>TVET Placements</Box>
            </Box>
          </Box>
        </CardContent>
      </Card>
    </>
  );
};
