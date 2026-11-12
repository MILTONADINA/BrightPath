import React from 'react';
import AssignmentTurnedInIcon from "@mui/icons-material/AssignmentTurnedIn";

import EmojiEventsIcon from "@mui/icons-material/EmojiEvents";
import MenuBookIcon from "@mui/icons-material/MenuBook";
import PeopleIcon from "@mui/icons-material/People";
import PersonAddIcon from "@mui/icons-material/PersonAdd";
import SchoolIcon from "@mui/icons-material/School";
import ScienceIcon from "@mui/icons-material/Science";
import TrendingUpIcon from "@mui/icons-material/TrendingUp";
import WorkIcon from "@mui/icons-material/Work";
import { useAuth } from '@/contexts/AuthContext';
import { useSchoolStats } from '@/hooks/useSchoolStats';
import { useSubjectPathways } from '@/hooks/jss/useSubjectPathways';
import { useStudentClubs } from '@/hooks/jss/useStudentClubs';
import { ErrorState } from '@/components/shared/ErrorState';
import { LoadingSpinner } from '@/components/shared/LoadingSpinner';

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';

import { Link } from 'react-router-dom';
import { format } from 'date-fns';

import Box from "@mui/material/Box";
const JSSPrincipalDashboard: React.FC = () => {
  const { profile } = useAuth();
  const tenantId = profile?.tenant_id ?? undefined;

  // Use existing hooks instead of inline queries — all values are real,
  // tenant-scoped backend data (no fabricated figures or student names).
  const { data: schoolStats, isLoading: statsLoading, error: statsError, refetch: refetchStats } = useSchoolStats();
  const { data: pathways, isLoading: pathwaysLoading } = useSubjectPathways(tenantId);
  const { data: clubs, isLoading: clubsLoading } = useStudentClubs(tenantId);

  if (statsLoading) {
    return <Box sx={{ display: 'flex', justifyContent: 'center', minHeight: 400 }}><LoadingSpinner /></Box>;
  }
  if (statsError || !schoolStats) {
    return <ErrorState error={statsError || new Error('School statistics unavailable')}
      title="Failed to load school statistics" retry={() => void refetchStats()} />;
  }

  // Stats cards
  const statsCards = [
    {
      title: 'Total Students',
      value: schoolStats.totalStudents,
      icon: PeopleIcon,
      color: '#3b82f6',
      bgColor: '#eff6ff'
    },
    {
      title: 'Teaching Staff',
      value: schoolStats.totalStaff,
      icon: SchoolIcon,
      color: '#22c55e',
      bgColor: '#f0fdf4'
    },
    {
      title: 'Classes',
      value: schoolStats.totalClasses,
      icon: MenuBookIcon,
      color: '#a855f7',
      bgColor: '#faf5ff'
    },
    {
      title: 'Attendance',
      value: `${schoolStats.attendanceRate}%`,
      icon: AssignmentTurnedInIcon,
      color: '#f97316',
      bgColor: '#fff7ed'
    }
  ];

  // Quick actions
  const quickActions = [
    { label: 'Subject Streaming', href: '/jss/streaming', icon: MenuBookIcon },
    { label: 'Practical Assessments', href: '/jss/practicals', icon: ScienceIcon },
    { label: 'Clubs & Societies', href: '/jss/clubs', icon: PersonAddIcon },
    { label: 'Career Exploration', href: '/jss/career-exploration', icon: WorkIcon },
    { label: 'BECE Preparation', href: '/jss/bece', icon: SchoolIcon },
    { label: 'View Reports', href: '/reports', icon: TrendingUpIcon }
  ];

  const activePathways = pathways?.filter((p) => p.is_active) ?? [];
  const activeClubs = clubs?.filter((c) => c.is_active) ?? [];

  return (
    <>
      <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
        {/* Header */}
        <Box sx={{ display: 'flex', flexDirection: { xs: 'column', md: 'row' }, alignItems: { md: 'center' }, justifyContent: { md: 'space-between' } }}>
          <div>
            <Box component="h1" sx={{ fontSize: '1.875rem', fontWeight: 700, display: 'flex', alignItems: 'center', gap: 1 }}>
              <SchoolIcon sx={{ height: 32, width: 32, color: 'primary.main' }} />
              Junior Secondary Dashboard
            </Box>
            <Box component="p" sx={{ color: 'text.secondary' }}>
              Principal Overview • {format(new Date(), 'EEEE, MMMM d, yyyy')}
            </Box>
          </div>
          <Box sx={{ mt: { xs: 2, md: 0 }, display: 'flex', gap: 1 }}>
            <Button variant="outline" asChild>
              <Link to="/admin/announcements">Announcements</Link>
            </Button>
            <Button asChild>
              <Link to="/jss/bece">
                <EmojiEventsIcon sx={{ mr: 1, height: 16, width: 16 }} />
                BECE Prep
              </Link>
            </Button>
          </Box>
        </Box>

        {/* Stats Cards */}
        <Box sx={{ gridTemplateColumns: { lg: 'repeat(4, 1fr)' } ,  display: 'grid', gap: 2 }}>
          {statsCards.map((stat) => (
            <Card key={stat.title}>
              <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
                <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>{stat.title}</CardTitle>
                <Box sx={{ p: 1, borderRadius: '8px', bgcolor: stat.bgColor }}>
                  <stat.icon sx={{ height: 16, width: 16, color: stat.color }} />
                </Box>
              </CardHeader>
              <CardContent>
                <Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>{stat.value}</Box>
              </CardContent>
            </Card>
          ))}
        </Box>

        {/* Quick Actions */}
        <Card>
          <CardHeader>
            <CardTitle>Quick Actions</CardTitle>
          </CardHeader>
          <CardContent>
            <Box sx={{ display: 'grid', gridTemplateColumns: { xs: 'repeat(2, minmax(0, 1fr))', md: 'repeat(6, 1fr)' }, gap: 1.5 }}>
              {quickActions.map((action) => (
                <Button
                  key={action.label}
                  variant="outline"
                  sx={{ height: 'auto', py: 2, display: 'flex', flexDirection: 'column', gap: 1 }}
                  asChild
                >
                  <Link to={action.href}>
                    <action.icon sx={{ height: 20, width: 20 }} />
                    <Box component="span" sx={{ fontSize: '0.75rem', textAlign: 'center' }}>{action.label}</Box>
                  </Link>
                </Button>
              ))}
            </Box>
          </CardContent>
        </Card>

        {/* Subject Pathways — real tenant-configured pathways */}
        <Card>
          <CardHeader>
            <CardTitle sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
              <MenuBookIcon sx={{ height: 20, width: 20 }} />
              Subject Pathways
            </CardTitle>
            <CardDescription>Academic tracks configured for your school</CardDescription>
          </CardHeader>
          <CardContent>
            {pathwaysLoading ? (
              <Box component="p" sx={{ color: 'text.secondary' }}>Loading pathways…</Box>
            ) : activePathways.length === 0 ? (
              <Box sx={{ textAlign: 'center', py: 4, color: 'text.secondary' }}>
                <Box component="p" sx={{ fontWeight: 500 }}>No pathways configured yet</Box>
                <Box component="p" sx={{ fontSize: '0.875rem' }}>
                  Set up subject pathways in <Box component={Link} to="/jss/streaming" sx={{ color: 'primary.main' }}>Subject Streaming</Box>.
                </Box>
              </Box>
            ) : (
              <Box sx={{ display: 'grid', gridTemplateColumns: { xs: 'repeat(2, minmax(0, 1fr))', md: 'repeat(4, 1fr)' }, gap: 2 }}>
                {activePathways.map((pathway) => (
                  <Box
                    key={pathway.id} sx={{ transition: 'color 150ms, background-color 150ms', p: 2, borderRadius: '8px', border: 2, borderColor: 'grey.100', '&:hover': { borderColor: 'primary.light' } }}>
                    <Box component="h4" sx={{ fontWeight: 500 }}>{pathway.name}</Box>
                    <Badge variant="outline" sx={{ mt: 1 }}>
                      {pathway.is_active ? 'Active' : 'Inactive'}
                    </Badge>
                    {pathway.description && (
                      <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary', mt: 1 }}>{pathway.description}</Box>
                    )}
                  </Box>
                ))}
              </Box>
            )}
          </CardContent>
        </Card>

        {/* Clubs & Societies — real tenant clubs */}
        <Card>
          <CardHeader>
            <CardTitle sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
              <PersonAddIcon sx={{ height: 20, width: 20 }} />
              Clubs &amp; Societies
            </CardTitle>
            <CardDescription>Active extracurricular clubs at your school</CardDescription>
          </CardHeader>
          <CardContent>
            {clubsLoading ? (
              <Box component="p" sx={{ color: 'text.secondary' }}>Loading clubs…</Box>
            ) : activeClubs.length === 0 ? (
              <Box sx={{ textAlign: 'center', py: 4, color: 'text.secondary' }}>
                <Box component="p" sx={{ fontWeight: 500 }}>No clubs yet</Box>
                <Box component="p" sx={{ fontSize: '0.875rem' }}>
                  Create clubs in <Box component={Link} to="/jss/clubs" sx={{ color: 'primary.main' }}>Clubs &amp; Societies</Box>.
                </Box>
              </Box>
            ) : (
              <Box sx={{ display: 'grid', gridTemplateColumns: { xs: 'repeat(2, minmax(0, 1fr))', md: 'repeat(4, 1fr)' }, gap: 2 }}>
                {activeClubs.map((club) => (
                  <Box key={club.id} sx={{ p: 1.5, bgcolor: 'gray.50', borderRadius: '8px' }}>
                    <Box component="p" sx={{ fontWeight: 500 }}>{club.name}</Box>
                    {club.meeting_schedule && (
                      <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>{club.meeting_schedule}</Box>
                    )}
                    <Badge variant="outline" sx={{ mt: 1 }}>{club.category}</Badge>
                  </Box>
                ))}
              </Box>
            )}
          </CardContent>
        </Card>
      </Box>
    </>
  );
};

export default JSSPrincipalDashboard;
