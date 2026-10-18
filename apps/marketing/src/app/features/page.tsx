import type { Metadata } from 'next';
import { Box, Typography, Container, Grid, Card, CardContent } from '@mui/material';

export const metadata: Metadata = {
  title: 'Features — BrightPath',
  description: 'What BrightPath’s first release is designed to do in the web portal — attendance, grades, fees and school setup — and what is planned but not yet available.',
};
import SchoolIcon from '@mui/icons-material/School';
import PaymentsIcon from '@mui/icons-material/Payments';
import SettingsIcon from '@mui/icons-material/Settings';
import ScheduleIcon from '@mui/icons-material/Schedule';
import WifiOffIcon from '@mui/icons-material/WifiOff';
import PhoneAndroidIcon from '@mui/icons-material/PhoneAndroid';
import SecurityIcon from '@mui/icons-material/Security';
import LanguageIcon from '@mui/icons-material/Language';

// Public claims follow the draft release profile
// (docs/product/release-profiles/FIRST_SCHOOL_PORTAL_V1.md) under INV-TRUTH-028:
// no provider, curriculum, country or availability claim beyond that profile.
const categories = [
  {
    title: 'Academic Records',
    icon: SchoolIcon,
    color: '#0A0A0A',
    features: [
      { name: 'Attendance Registers', desc: 'Teachers take each register in the web portal. Every learner starts unmarked and is marked deliberately, and corrections keep the original record.', for: 'Teachers' },
      { name: 'Assessments and Grades', desc: 'Define assessments, enter grades and send them through the school’s review and approval steps before publication.', for: 'Teachers, Administrators' },
      { name: 'Attendance and Grade Views', desc: 'Views that state their period, cohort and what each figure includes.', for: 'Administrators' },
    ],
  },
  {
    title: 'Fees',
    icon: PaymentsIcon,
    color: '#0A0A0A',
    features: [
      { name: 'Fee Items and Invoices', desc: 'Set fee items in the school’s currency and issue invoices to learners.', for: 'Finance Staff' },
      { name: 'Manual Payment Records', desc: 'Record cash and bank payments with their receipt or reference, allocate them to invoices, and correct mistakes without erasing history.', for: 'Finance Staff' },
      { name: 'Statements', desc: 'Per-learner statements of invoices and recorded payments.', for: 'Finance Staff' },
    ],
  },
  {
    title: 'Administration',
    icon: SettingsIcon,
    color: '#0A0A0A',
    features: [
      { name: 'School Setup', desc: 'Academic years, terms, levels, classes, subjects and staff assignments.', for: 'Administrators' },
      { name: 'Staff Accounts and Roles', desc: 'Invite staff and give each person only the access their role needs.', for: 'Administrators' },
    ],
  },
  {
    title: 'Planned — Not Yet Available',
    icon: ScheduleIcon,
    color: '#6B7280',
    features: [
      { name: 'Online Payments', desc: 'Card and mobile-money payments are planned. Fees are recorded manually in the first release.', for: 'Parents, Finance Staff' },
      { name: 'Messaging and Notifications', desc: 'Teacher-parent messaging, announcements and SMS are planned.', for: 'Teachers, Parents' },
      { name: 'Parent and Student Access', desc: 'Portal access for parents, guardians and students is planned.', for: 'Parents, Students' },
      { name: 'Timetables and Examinations', desc: 'Timetable building and examination management are planned.', for: 'Administrators, Teachers' },
      { name: 'Multi-School Networks', desc: 'Managing several schools from one account is planned.', for: 'School Owners' },
      { name: 'Exports and Staff HR', desc: 'Data exports, report-card downloads and staff HR records are planned.', for: 'Administrators' },
    ],
  },
];

const platformFeatures = [
  { icon: WifiOffIcon, title: 'Offline Mobile — Planned', desc: 'Offline daily workflows and reconnection sync are planned for the native mobile apps. The first release needs an internet connection.' },
  { icon: PhoneAndroidIcon, title: 'Native Mobile Apps — Planned', desc: 'Native Android and iOS apps are in development and are not available in app stores.' },
  { icon: SecurityIcon, title: 'Scoped Access', desc: 'Designed so that each user reaches only their own school’s records, as their role allows.' },
  { icon: LanguageIcon, title: 'Built to Grow', desc: 'Designed to grow across countries, institution types and languages; each release states exactly what it supports.' },
];

export default function FeaturesPage() {
  return (
    <Box>
      {/* Hero — white */}
      <Box sx={{ bgcolor: '#FFFFFF', py: { xs: 8, md: 10 }, textAlign: 'center' }}>
        <Container maxWidth="md">
          <Typography variant="h1" sx={{ fontWeight: 800, mb: 2, letterSpacing: '-0.03em', color: '#0A0A0A', fontSize: { xs: '2.2rem', sm: '2.8rem', md: '3rem' } }}>
            What the First Release Is Designed to Do
          </Typography>
          <Typography variant="body1" sx={{ color: '#6B7280', fontSize: { xs: '1rem', md: '1.15rem' } }}>
            BrightPath is preparing for early access. Everything below runs in the
            web portal unless it is marked planned.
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
