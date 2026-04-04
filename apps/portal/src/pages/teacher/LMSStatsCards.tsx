import AssignmentIcon from "@mui/icons-material/Assignment";
import ForumIcon from "@mui/icons-material/Forum";
import MenuBookIcon from "@mui/icons-material/MenuBook";
import PendingIcon from "@mui/icons-material/Pending";
import { Card, CardContent, CardDescription, CardHeader } from "@/components/ui/card";
import Box from "@mui/material/Box";

interface LMSStats {
  totalAssignments: number;
  pendingSubmissions: number;
  gradedSubmissions: number;
  totalForums: number;
  totalMaterials: number;
  recentActivity: number;
}

interface LMSStatsCardsProps {
  stats: LMSStats | undefined;
}

export function LMSStatsCards({ stats }: LMSStatsCardsProps) {
  return (
    <Box sx={{ display: 'grid', gap: 2, gridTemplateColumns: { xs: 'repeat(2, minmax(0, 1fr))', md: 'repeat(4, 1fr)' } }}>
      <Card>
        <CardHeader sx={{ pb: 1 }}>
          <CardDescription sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
            <AssignmentIcon sx={{ height: 16, width: 16 }} />
            Assignments
          </CardDescription>
        </CardHeader>
        <CardContent>
          <Box component="p" sx={{ fontSize: '1.875rem', fontWeight: 700 }}>{stats?.totalAssignments || 0}</Box>
        </CardContent>
      </Card>

      <Card>
        <CardHeader sx={{ pb: 1 }}>
          <CardDescription sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
            <PendingIcon sx={{ height: 16, width: 16, color: 'warning.main' }} />
            Pending Grading
          </CardDescription>
        </CardHeader>
        <CardContent>
          <Box component="p" sx={{ fontSize: '1.875rem', fontWeight: 700, color: 'warning.main' }}>
            {stats?.pendingSubmissions || 0}
          </Box>
        </CardContent>
      </Card>

      <Card>
        <CardHeader sx={{ pb: 1 }}>
          <CardDescription sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
            <ForumIcon sx={{ height: 16, width: 16 }} />
            Discussion Forums
          </CardDescription>
        </CardHeader>
        <CardContent>
          <Box component="p" sx={{ fontSize: '1.875rem', fontWeight: 700 }}>{stats?.totalForums || 0}</Box>
        </CardContent>
      </Card>

      <Card>
        <CardHeader sx={{ pb: 1 }}>
          <CardDescription sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
            <MenuBookIcon sx={{ height: 16, width: 16 }} />
            Course Materials
          </CardDescription>
        </CardHeader>
        <CardContent>
          <Box component="p" sx={{ fontSize: '1.875rem', fontWeight: 700 }}>{stats?.totalMaterials || 0}</Box>
        </CardContent>
      </Card>
    </Box>
  );
}
