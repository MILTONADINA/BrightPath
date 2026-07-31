import type { Metadata } from 'next';
import { Box, Typography, Container, Grid, Card, CardContent } from '@mui/material';

export const metadata: Metadata = {
  title: 'Features — BrightPath',
  description: 'Explore BrightPath features for attendance, grade management, fee collection, messaging, and school administration.',
};
import SchoolIcon from '@mui/icons-material/School';
import GroupsIcon from '@mui/icons-material/Groups';
import PaymentsIcon from '@mui/icons-material/Payments';
import SettingsIcon from '@mui/icons-material/Settings';
import CheckCircleIcon from '@mui/icons-material/CheckCircle';
import WifiOffIcon from '@mui/icons-material/WifiOff';
import PhoneAndroidIcon from '@mui/icons-material/PhoneAndroid';
import SecurityIcon from '@mui/icons-material/Security';

const categories = [
  {
    title: 'Academic Management',
    icon: SchoolIcon,
    color: '#0A0A0A',
    features: [
      { name: 'Attendance Tracking', desc: 'Record and review attendance in the connected web portal. Offline mobile attendance is coming soon.', for: 'Teachers' },
      { name: 'Grade Management', desc: 'Enter grades, calculate averages, generate report cards automatically.', for: 'Teachers, Admins' },
      { name: 'Timetable Builder', desc: 'Create and manage class schedules. Students and teachers see their daily timetable.', for: 'Admins, Teachers' },
      { name: 'Exam Management', desc: 'Schedule exams, assign rooms, publish results. Supports KCSE, BECE, WASSCE formats.', for: 'Exam Officers' },
      { name: 'Student Profiles', desc: 'Complete student records: enrollment history, grades, attendance, health, discipline.', for: 'Admins, Teachers' },
    ],
  },
  {
    title: 'Communication',
    icon: GroupsIcon,
    color: '#0A0A0A',
    features: [
      { name: 'Teacher-Parent Messaging', desc: 'Direct messaging between teachers and parents. Push notifications on mobile.', for: 'Teachers, Parents' },
      { name: 'Announcements', desc: 'Broadcast announcements to entire school, specific classes, or individual parents.', for: 'Admins' },
      { name: 'SMS Integration', desc: 'Send SMS notifications for fees, attendance, and emergencies via Africa\'s Talking.', for: 'Admins' },
    ],
  },
  {
    title: 'Finance & Payments',
    icon: PaymentsIcon,
    color: '#0A0A0A',
    features: [
      { name: 'Fee Management', desc: 'Set fee structures, track payments, send reminders. Supports installment plans.', for: 'Finance Officers' },
      { name: 'M-Pesa Integration', desc: 'Parents pay school fees directly via M-Pesa. Automatic reconciliation.', for: 'Parents, Finance' },
      { name: 'MTN Mobile Money', desc: 'Accept fees via MTN MoMo across West and Central Africa.', for: 'Parents, Finance' },
      { name: 'Financial Reports', desc: 'Revenue dashboards, payment reconciliation, outstanding balances, export to Excel.', for: 'School Owners' },
    ],
  },
  {
    title: 'Administration',
    icon: SettingsIcon,
    color: '#0A0A0A',
    features: [
      { name: 'Multi-School Networks', desc: 'Manage multiple schools from one dashboard. Compare performance across branches.', for: 'School Owners' },
      { name: 'Staff Management', desc: 'HR records, leave tracking, performance reviews, payroll preparation.', for: 'HR Managers' },
      { name: 'Role-Based Access', desc: 'Permission-aware roles limit each user to the workflows they need.', for: 'All Users' },
      { name: 'Data Export & Reports', desc: 'Export any data to PDF, Excel, or CSV. Custom report builder for Enterprise.', for: 'Admins' },
    ],
  },
];

const platformFeatures = [
  { icon: WifiOffIcon, title: 'Offline Mobile — Coming Soon', desc: 'Offline daily workflows and reconnection sync are planned for the native mobile apps.' },
  { icon: PhoneAndroidIcon, title: 'Native Mobile Apps — Coming Soon', desc: 'Native Android and iOS releases are in development and are not yet available in app stores.' },
  { icon: SecurityIcon, title: 'Scoped Access', desc: 'Tenant isolation and role-based access controls protect institution boundaries.' },
  { icon: CheckCircleIcon, title: 'Built for African Education', desc: 'Designed around local payment methods, unreliable connectivity, and varied institution types.' },
];

export default function FeaturesPage() {
  return (
    <Box>
      {/* Hero — white */}
      <Box sx={{ bgcolor: '#FFFFFF', py: { xs: 8, md: 10 }, textAlign: 'center' }}>
        <Container maxWidth="md">
          <Typography variant="h1" sx={{ fontWeight: 800, mb: 2, letterSpacing: '-0.03em', color: '#0A0A0A', fontSize: { xs: '2.2rem', sm: '2.8rem', md: '3rem' } }}>
            Features Built for African Schools
          </Typography>
          <Typography variant="body1" sx={{ color: '#6B7280', fontSize: { xs: '1rem', md: '1.15rem' } }}>
            From attendance to fee collection, everything your school needs in one platform.
          </Typography>
        </Container>
      </Box>

      {/* Platform features — light grey */}
      <Box sx={{ bgcolor: '#F8F9FA', py: { xs: 8, md: 10 } }}>
        <Container maxWidth="lg">
          <Grid container spacing={3}>
            {platformFeatures.map((f) => (
              <Grid size={{ xs: 12, sm: 6, md: 3 }} key={f.title}>
                <Card
                  sx={{
                    height: '100%',
                    textAlign: 'center',
                    p: 3,
                    border: '1px solid rgba(0,0,0,0.08)',
                    borderRadius: 2,
                    bgcolor: '#FFFFFF',
                    boxShadow: 'none',
                    transition: 'border-color 0.2s',
                    '&:hover': { borderColor: 'rgba(0,0,0,0.2)' },
                  }}
                >
                  <f.icon aria-hidden="true" sx={{ fontSize: 48, color: '#0A0A0A', mb: 2 }} />
                  <Typography variant="h3" sx={{ fontWeight: 600, mb: 1, color: '#0A0A0A', fontSize: '1.1rem' }}>{f.title}</Typography>
                  <Typography variant="body2" sx={{ color: '#6B7280' }}>{f.desc}</Typography>
                </Card>
              </Grid>
            ))}
          </Grid>
        </Container>
      </Box>

      {/* Feature categories — white bg */}
      <Container maxWidth="lg" sx={{ py: { xs: 8, md: 10 } }}>
        {categories.map((cat) => (
          <Box key={cat.title} sx={{ mb: { xs: 6, md: 8 } }}>
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 2, mb: 4 }}>
              <cat.icon aria-hidden="true" sx={{ fontSize: 36, color: '#0A0A0A' }} />
              <Typography variant="h2" sx={{ fontWeight: 700, color: '#0A0A0A', fontSize: { xs: '1.5rem', md: '1.75rem' } }}>{cat.title}</Typography>
            </Box>
            <Grid container spacing={3}>
              {cat.features.map((f) => (
                <Grid size={{ xs: 12, sm: 6, md: 4 }} key={f.name}>
                  <CardContent
                    sx={{
                      border: '1px solid',
                      borderColor: 'rgba(0,0,0,0.08)',
                      borderRadius: 2,
                      height: '100%',
                      transition: 'border-color 0.2s',
                      '&:hover': { borderColor: 'rgba(0,0,0,0.2)' },
                    }}
                  >
                    <Typography variant="h3" component="h3" sx={{ fontWeight: 600, mb: 1, color: '#0A0A0A', fontSize: '1rem' }}>{f.name}</Typography>
                    <Typography variant="body2" sx={{ mb: 1, color: '#6B7280' }}>{f.desc}</Typography>
                    <Typography variant="caption" sx={{ color: '#6B7280', fontWeight: 500 }}>For: {f.for}</Typography>
                  </CardContent>
                </Grid>
              ))}
            </Grid>
          </Box>
        ))}
      </Container>
    </Box>
  );
}
