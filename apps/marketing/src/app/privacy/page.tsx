import { Container, Typography, Box, Paper, Divider } from '@mui/material';

// TODO(LB-08): this legal text awaits qualified counsel for the named
// jurisdiction. It still names payment providers, jurisdictions and retention
// periods that no approved release profile enables. Do not edit it without that
// review: docs/product/owner-decisions/LB-08-LEGAL-PRIVACY.md. Until then it is
// the named exclusion in INV-TRUTH-027, not an approved claim.

export const metadata = {
  title: 'Privacy Policy — BrightPath',
  description:
    'Learn how BrightPath collects, processes, and protects personal data for schools across Africa. Covers tenant isolation, children\'s data, and African data protection compliance.',
};

const EFFECTIVE_DATE = '1 April 2026';
const LAST_UPDATED = '1 April 2026';

function SectionHeading({ children }: { children: React.ReactNode }) {
  return (
    <Typography variant="h2" component="h2" sx={{ fontWeight: 700, mt: 4, mb: 1.5, fontSize: '1.35rem' }}>
      {children}
    </Typography>
  );
}

function SubHeading({ children }: { children: React.ReactNode }) {
  return (
    <Typography variant="h3" component="h3" sx={{ fontWeight: 600, mt: 2, mb: 0.5, fontSize: '1.05rem' }}>
      {children}
    </Typography>
  );
}

function Bullets({ items }: { items: string[] }) {
  return (
    <Box component="ul" sx={{ listStyleType: 'disc', pl: 3, display: 'flex', flexDirection: 'column', gap: 0.5 }}>
      {items.map((item) => (
        <Typography component="li" variant="body2" color="text.secondary" key={item}>
          {item}
        </Typography>
      ))}
    </Box>
  );
}

export default function PrivacyPage() {
  return (
    <Container maxWidth="md" sx={{ py: { xs: 8, md: 10 } }}>
      <Typography variant="h1" sx={{ fontWeight: 800, mb: 1, textAlign: 'center', fontSize: { xs: '2.2rem', sm: '2.8rem', md: '3rem' }, letterSpacing: '-0.03em' }}>
        Privacy Policy
      </Typography>
      <Typography variant="body1" color="text.secondary" sx={{ textAlign: 'center', mb: 5 }}>
        Effective date: {EFFECTIVE_DATE} | Last updated: {LAST_UPDATED}
      </Typography>

      <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
        <Paper variant="outlined" sx={{ p: { xs: 3, md: 4 }, mb: 2 }}>
          <Typography variant="body1" color="text.secondary" sx={{ mb: 2 }}>
            BrightPath Education Technologies Ltd (&quot;BrightPath&quot;, &quot;we&quot;, &quot;us&quot;, or
            &quot;our&quot;) operates the BrightPath platform, a multi-tenant Software-as-a-Service
            (SaaS) solution for education management across Africa. This Privacy Policy
            explains how we collect, process, store, and protect personal information
            when you use our web portal and related services. Native mobile
            applications are planned but not currently available.
          </Typography>
          <Typography variant="body1" color="text.secondary">
            By using BrightPath, you acknowledge that you have read and understood this
            Privacy Policy. If you are an institution administrator, you are responsible
            for ensuring that staff, parents, and students within your institution are
            informed of these practices.
          </Typography>
        </Paper>

        {/* 1. Data Collection */}
        <SectionHeading>1. Data We Collect</SectionHeading>

        <SubHeading>1.1 Information Provided by Schools and Users</SubHeading>
        <Bullets items={[
          'Student records: full name, date of birth, gender, national ID or birth certificate number, enrolment details, class/grade assignments, and photographs',
          'Academic data: grades, assessment scores, report cards, examination results, and teacher comments',
          'Attendance records: daily attendance, late arrivals, absences, and associated reasons',
          'Financial data: fee structures, invoices, payment receipts, mobile money transaction references (M-Pesa, Airtel Money, MTN Mobile Money), and bank transfer records',
          'Staff records: employee details, qualifications, employment history, leave records, and role assignments',
          'Parent/guardian information: names, phone numbers, email addresses, relationship to students, and emergency contacts',
          'Communication logs: messages between staff, parents, and administrators within the platform',
        ]} />

        <SubHeading>1.2 Automatically Collected Information</SubHeading>
        <Bullets items={[
          'Device information: device type, operating system, browser type, screen resolution, and app version',
          'Usage data: pages viewed, features used, timestamps, and session duration',
          'Network information: IP address, approximate geographic location (country/region level), and connection type',
          'Error and performance data: crash reports, performance metrics, and diagnostic logs',
        ]} />

        <SubHeading>1.3 Data from Third Parties</SubHeading>
        <Bullets items={[
          'Payment confirmation data from mobile money providers and payment gateways',
          'Authentication data from identity providers when single sign-on (SSO) is used',
        ]} />

        {/* 2. How We Process Data */}
        <SectionHeading>2. How We Process Your Data</SectionHeading>
        <Typography variant="body2" color="text.secondary" sx={{ mb: 1 }}>
          We process personal data for the following purposes:
        </Typography>
        <Bullets items={[
          'Providing and maintaining the BrightPath platform and its features',
          'Processing fee payments and generating financial reports for institutions',
          'Facilitating communication between schools, parents, and staff',
          'Generating academic reports, transcripts, and analytics',
          'Monitoring platform performance and diagnosing technical issues',
          'Enforcing security measures including role-based access control (RBAC) and audit logging',
          'Complying with legal and regulatory requirements across applicable jurisdictions',
          'Improving the platform through anonymised and aggregated analytics',
        ]} />
        <Typography variant="body2" color="text.secondary" sx={{ mt: 1.5 }}>
          <strong>Legal basis for processing:</strong> We process data on the basis of
          contractual necessity, legitimate interests (platform security, service
          improvement), legal obligations, and consent (where specifically required).
        </Typography>

        {/* 3. Data Storage */}
        <SectionHeading>3. Data Storage and Tenant Isolation</SectionHeading>
        <Typography variant="body2" color="text.secondary" sx={{ mb: 1 }}>
          BrightPath operates as a multi-tenant platform. Each institution&apos;s data is
          logically isolated through:
        </Typography>
        <Bullets items={[
          'Every database record is scoped by a unique tenant identifier (tenant_id)',
          'Row-Level Security (RLS) policies enforced at the PostgreSQL database level prevent cross-tenant data access',
          'Application-level middleware validates tenant context on every API request',
          'Audit logs track all data access and administrative actions per tenant',
        ]} />

        <SubHeading>3.1 Infrastructure and Encryption</SubHeading>
        <Bullets items={[
          'Data is stored in Supabase-managed PostgreSQL databases with encryption at rest (AES-256)',
          'All data in transit is encrypted using TLS 1.2 or higher',
          'Database backups are encrypted and stored in geographically separate locations',
        ]} />

        {/* 4. Third-Party Services */}
        <SectionHeading>4. Third-Party Services</SectionHeading>
        <Typography variant="body2" color="text.secondary" sx={{ mb: 1 }}>
          We use the following categories of third-party services. We do not sell
          personal data to any third party.
        </Typography>

        <SubHeading>Monitoring and Error Tracking</SubHeading>
        <Bullets items={[
          'Sentry: Application error monitoring and crash reporting. No student academic or financial records are sent to Sentry.',
        ]} />

        <SubHeading>Push Notifications</SubHeading>
        <Bullets items={[
          'Firebase Cloud Messaging (FCM): Used to deliver push notifications. Message content is kept minimal and does not include sensitive student data.',
        ]} />

        <SubHeading>Payment Processing</SubHeading>
        <Bullets items={[
          'M-Pesa (Safaricom): Mobile money payments for Kenyan institutions',
          'Airtel Money: Mobile money payments across supported African markets',
          'MTN Mobile Money: Mobile money payments across supported African markets',
          'Stripe: Card payment processing for international transactions',
          'Payment providers receive only the minimum information required to process transactions.',
        ]} />

        <SubHeading>Hosting and Infrastructure</SubHeading>
        <Bullets items={[
          'Supabase: Database hosting, authentication, and edge functions',
          'Cloud infrastructure providers: Compute, storage, and content delivery',
        ]} />

        {/* 5. Children's Data */}
        <SectionHeading>5. Children&apos;s Data and Parental Consent</SectionHeading>
        <Bullets items={[
          'Student data is entered and managed by authorised school administrators and teachers, not by children directly',
          'Parents and guardians can view their child\'s data and request corrections or deletion through their school administrator',
          'We do not knowingly collect personal data directly from children under 13 without parental consent',
          'Student data is used solely for educational management purposes and is never used for advertising or profiling',
          'Schools are responsible for obtaining any parental consents required under their local jurisdiction',
          'Access to student data is restricted by role-based permissions',
        ]} />
        <Typography variant="body2" color="text.secondary" sx={{ mt: 1 }}>
          These protections align with principles found in COPPA (US), GDPR provisions
          for children (EU), and comparable provisions in African data protection legislation.
        </Typography>

        {/* 6. African Data Protection */}
        <SectionHeading>6. African Data Protection Compliance</SectionHeading>
        <Typography variant="body2" color="text.secondary" sx={{ mb: 1 }}>
          BrightPath is designed for educational institutions across African markets.
          We comply with applicable data protection laws, including:
        </Typography>

        <SubHeading>South Africa — POPIA</SubHeading>
        <Bullets items={[
          'We act as an Operator processing personal information on behalf of the Responsible Party (the school)',
          'Data subjects may exercise their rights under POPIA through their institution or by contacting us directly',
        ]} />

        <SubHeading>Nigeria — NDPR / NDPA</SubHeading>
        <Bullets items={[
          'We maintain a lawful basis for processing personal data of Nigerian data subjects',
          'Data subjects have the right to access, rectify, and request deletion of their data',
        ]} />

        <SubHeading>Kenya — Data Protection Act, 2019</SubHeading>
        <Bullets items={[
          'We act as a Data Processor under the Kenya DPA',
          'Personal data is processed fairly and lawfully for specified purposes',
        ]} />

        <SubHeading>African Union — Malabo Convention</SubHeading>
        <Bullets items={[
          'We adhere to the principles of the Malabo Convention where ratified',
          'We support cross-border data transfer protections as required',
        ]} />

        <Typography variant="body2" color="text.secondary" sx={{ mt: 1 }}>
          For countries with emerging data protection legislation (Ghana, Rwanda, Uganda,
          Tanzania, Egypt, and others), we apply the highest applicable standard.
        </Typography>

        {/* 7. Data Retention */}
        <SectionHeading>7. Data Retention and Deletion</SectionHeading>
        <Bullets items={[
          'Active account data is retained for the duration of the institution\'s subscription',
          'Upon cancellation, institutions have 90 days to export data before permanent deletion',
          'Financial transaction records may be retained for up to 7 years for tax and audit compliance',
          'Audit logs are retained for a minimum of 2 years',
          'Anonymised and aggregated analytics data may be retained indefinitely',
          'Institutions may request early deletion of specific records; requests are processed within 30 days',
          'Backup data is purged within 90 days of primary data deletion',
        ]} />

        {/* 8. Your Rights */}
        <SectionHeading>8. Your Rights</SectionHeading>
        <Typography variant="body2" color="text.secondary" sx={{ mb: 1 }}>
          Depending on your jurisdiction, you may have the following rights:
        </Typography>
        <Bullets items={[
          'Right of access: Request a copy of the personal data we hold about you',
          'Right to rectification: Request correction of inaccurate or incomplete data',
          'Right to erasure: Request deletion of your personal data, subject to legal retention requirements',
          'Right to data portability: Receive your data in a structured, machine-readable format',
          'Right to object: Object to specific types of processing, including direct marketing',
          'Right to restrict processing: Request that we limit how we use your data',
          'Right to withdraw consent: Where processing is based on consent, withdraw it at any time',
        ]} />
        <Typography variant="body2" color="text.secondary" sx={{ mt: 1 }}>
          Individual users should direct rights requests to their school administrator.
          Institution administrators may submit requests directly to BrightPath.
        </Typography>

        {/* 9. Cookies */}
        <SectionHeading>9. Cookies and Local Storage</SectionHeading>
        <Bullets items={[
          'Essential cookies: Session management, authentication tokens, and CSRF protection (always active)',
          'Preference cookies: Theme selection, language preference, and display settings',
          'Analytics cookies: Anonymised usage patterns to improve the platform (can be opted out)',
          'We do not use third-party advertising cookies or trackers',
          'You can manage cookie preferences through the cookie consent banner or your browser settings',
        ]} />

        {/* 10. Changes */}
        <SectionHeading>10. Changes to This Policy</SectionHeading>
        <Typography variant="body2" color="text.secondary">
          We may update this Privacy Policy from time to time. Material changes will be
          communicated to institution administrators via email and in-app notice at least
          30 days before taking effect. Continued use after the effective date constitutes
          acceptance.
        </Typography>

        {/* 11. Contact */}
        <SectionHeading>11. Contact Us</SectionHeading>
        <Typography variant="body2" color="text.secondary" sx={{ mb: 1 }}>
          For questions about this Privacy Policy or our data practices:
        </Typography>
        <Box sx={{ pl: 2, mb: 2 }}>
          <Typography variant="body2" color="text.secondary">
            <strong>Data Protection Officer</strong>
          </Typography>
          <Typography variant="body2" color="text.secondary">
            BrightPath Education Technologies Ltd
          </Typography>
          <Typography variant="body2" color="text.secondary">
            Email: miltonadina@gmail.com
          </Typography>
          <Typography variant="body2" color="text.secondary">
            Web: https://marketing-plum-sigma.vercel.app/contact
          </Typography>
        </Box>
        <Typography variant="body2" color="text.secondary">
          We aim to respond to all privacy-related inquiries within 30 days.
        </Typography>

        <Divider sx={{ my: 3 }} />

        <Typography variant="body2" color="text.secondary" sx={{ textAlign: 'center' }}>
          This Privacy Policy applies to all BrightPath services including the BrightPath
          web portal and this marketing website. It will be updated as needed before
          planned native mobile applications become available.
        </Typography>
      </Box>
    </Container>
  );
}
