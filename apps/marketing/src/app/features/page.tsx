import type { Metadata } from 'next';
import { Box, Typography, Container, Grid, Card, CardContent } from '@mui/material';

export const metadata: Metadata = {
  title: 'Features — BrightPath',
  description: 'Explore BrightPath features: attendance tracking, grade management, fee collection, messaging, offline-first design, and more for African schools.',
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
    color: '#0066CC',
    features: [
      { name: 'Attendance Tracking', desc: 'Mark attendance in under 60 seconds for 50 students. Works offline.', for: 'Teachers' },
      { name: 'Grade Management', desc: 'Enter grades, calculate averages, generate report cards automatically.', for: 'Teachers, Admins' },
      { name: 'Timetable Builder', desc: 'Create and manage class schedules. Students and teachers see their daily timetable.', for: 'Admins, Teachers' },
      { name: 'Exam Management', desc: 'Schedule exams, assign rooms, publish results. Supports KCSE, BECE, WASSCE formats.', for: 'Exam Officers' },
      { name: 'Student Profiles', desc: 'Complete student records: enrollment history, grades, attendance, health, discipline.', for: 'Admins, Teachers' },
    ],
  },
  {
    title: 'Communication',
    icon: GroupsIcon,
    color: '#00A86B',
    features: [
      { name: 'Teacher-Parent Messaging', desc: 'Direct messaging between teachers and parents. Push notifications on mobile.', for: 'Teachers, Parents' },
      { name: 'Announcements', desc: 'Broadcast announcements to entire school, specific classes, or individual parents.', for: 'Admins' },
      { name: 'SMS Integration', desc: 'Send SMS notifications for fees, attendance, and emergencies via Africa\'s Talking.', for: 'Admins' },
    ],
  },
  {
    title: 'Finance & Payments',
    icon: PaymentsIcon,
    color: '#FF8C00',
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
    color: '#DC143C',
    features: [
      { name: 'Multi-School Networks', desc: 'Manage multiple schools from one dashboard. Compare performance across branches.', for: 'School Owners' },
      { name: 'Staff Management', desc: 'HR records, leave tracking, performance reviews, payroll preparation.', for: 'HR Managers' },
      { name: 'Role-Based Access', desc: '15+ roles from Platform Admin to Student. Each sees only what they need.', for: 'All Users' },
      { name: 'Data Export & Reports', desc: 'Export any data to PDF, Excel, or CSV. Custom report builder for Enterprise.', for: 'Admins' },
    ],
  },
];

const platformFeatures = [
  { icon: WifiOffIcon, title: 'Offline-First', desc: 'Every daily workflow works without internet. Data syncs automatically when you reconnect.' },
  { icon: PhoneAndroidIcon, title: 'Native Mobile Apps', desc: 'Real Android and iOS apps (not web wrappers). Fast, reliable, designed for low-end phones.' },
  { icon: SecurityIcon, title: 'Bank-Grade Security', desc: 'Row-level security, tenant isolation, encrypted storage, certificate pinning on mobile.' },
  { icon: CheckCircleIcon, title: 'Built for Africa', desc: '54 countries, 7+ languages, local currencies, low-bandwidth optimized, 2G/3G compatible.' },
];

export default function FeaturesPage() {
  return (
    <Box>
      <Box sx={{ bgcolor: 'primary.main', color: 'white', py: { xs: 6, md: 8 }, textAlign: 'center' }}>
        <Container maxWidth="md">
          <Typography variant="h3" sx={{ fontWeight: 700, mb: 2 }}>
            Features Built for African Schools
          </Typography>
          <Typography variant="h6" sx={{ opacity: 0.9 }}>
            From attendance to fee collection, everything your school needs in one platform.
          </Typography>
        </Container>
      </Box>

      <Container maxWidth="lg" sx={{ py: { xs: 4, md: 8 } }}>
        <Grid container spacing={3} sx={{ mb: { xs: 6, md: 10 } }}>
          {platformFeatures.map((f) => (
            <Grid size={{ xs: 12, sm: 6, md: 3 }} key={f.title}>
              <Card variant="outlined" sx={{ height: '100%', textAlign: 'center', p: 3 }}>
                <f.icon sx={{ fontSize: 48, color: 'primary.main', mb: 2 }} />
                <Typography variant="h6" sx={{ fontWeight: 600, mb: 1 }}>{f.title}</Typography>
                <Typography variant="body2" color="text.secondary">{f.desc}</Typography>
              </Card>
            </Grid>
          ))}
        </Grid>

        {categories.map((cat) => (
          <Box key={cat.title} sx={{ mb: { xs: 6, md: 8 } }}>
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 2, mb: 4 }}>
              <cat.icon sx={{ fontSize: 36, color: cat.color }} />
              <Typography variant="h4" sx={{ fontWeight: 700 }}>{cat.title}</Typography>
            </Box>
            <Grid container spacing={3}>
              {cat.features.map((f) => (
                <Grid size={{ xs: 12, sm: 6, md: 4 }} key={f.name}>
                  <CardContent sx={{ border: 1, borderColor: 'divider', borderRadius: 2, height: '100%' }}>
                    <Typography variant="subtitle1" sx={{ fontWeight: 600, mb: 1 }}>{f.name}</Typography>
                    <Typography variant="body2" color="text.secondary" sx={{ mb: 1 }}>{f.desc}</Typography>
                    <Typography variant="caption" color="primary.main">For: {f.for}</Typography>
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
