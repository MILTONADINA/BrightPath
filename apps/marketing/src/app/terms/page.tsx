import { Container, Typography, Box, Paper, Divider } from '@mui/material';
import Link from 'next/link';

// TODO(LB-08): this legal text awaits qualified counsel for the named
// jurisdiction. It still names payment providers, jurisdictions and retention
// periods that no approved release profile enables. Do not edit it without that
// review: docs/product/owner-decisions/LB-08-LEGAL-PRIVACY.md. Until then it is
// the named exclusion in INV-TRUTH-028, not an approved claim.

export const metadata = {
  title: 'Terms of Service — BrightPath',
  description:
    'Read the BrightPath Terms of Service. Covers subscriptions, data ownership, acceptable use, and payment terms for schools across Africa.',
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

export default function TermsPage() {
  return (
    <Container maxWidth="md" sx={{ py: { xs: 8, md: 10 } }}>
      <Typography variant="h1" sx={{ fontWeight: 800, mb: 1, textAlign: 'center', fontSize: { xs: '2.2rem', sm: '2.8rem', md: '3rem' }, letterSpacing: '-0.03em' }}>
        Terms of Service
      </Typography>
      <Typography variant="body1" color="text.secondary" sx={{ textAlign: 'center', mb: 5 }}>
        Effective date: {EFFECTIVE_DATE} | Last updated: {LAST_UPDATED}
      </Typography>

      <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
        <Paper variant="outlined" sx={{ p: { xs: 3, md: 4 }, mb: 2 }}>
          <Typography variant="body1" color="text.secondary" sx={{ mb: 2 }}>
            These Terms of Service (&quot;Terms&quot;) constitute a legally binding agreement
            between you and BrightPath Education Technologies Ltd (&quot;BrightPath&quot;, &quot;we&quot;,
            &quot;us&quot;, or &quot;our&quot;) governing your access to and use of the BrightPath platform,
            including the web portal, APIs, and related
            services (collectively, the &quot;Service&quot;).
          </Typography>
          <Typography variant="body1" color="text.secondary">
            By accessing or using the Service, you agree to be bound by these Terms. If
            you are entering into these Terms on behalf of an educational institution,
            you represent that you have the authority to bind that institution. If you do
            not agree, you must not use the Service.
          </Typography>
        </Paper>

        {/* 1. Service Description */}
        <SectionHeading>1. Service Description</SectionHeading>
        <Typography variant="body2" color="text.secondary" sx={{ mb: 1 }}>
          BrightPath is a multi-tenant Software-as-a-Service (SaaS) platform for
          education management. The Service provides:
        </Typography>
        <Bullets items={[
          'Student information management: enrolment, records, and demographics',
          'Academic management: grading, assessments, report cards, transcripts, and timetabling',
          'Attendance tracking: daily attendance, late arrivals, and absence management',
          'Financial management: fee collection, invoicing, payment processing (including mobile money), and financial reporting',
          'Communication tools: messaging between staff, parents, and administrators',
          'Administrative tools: staff management, role-based access control, calendar, and school configuration',
          'Analytics and reporting: dashboards, custom reports, and data exports',
          'Planned native mobile applications for daily operations are Coming Soon and are not part of the currently available Service',
        ]} />
        <Typography variant="body2" color="text.secondary" sx={{ mt: 1 }}>
          The Service supports pre-primary, primary, secondary, TVET, and university-level
          institutions across Africa. Features may vary by subscription plan.
        </Typography>

        {/* 2. Account Terms */}
        <SectionHeading>2. Account Terms</SectionHeading>

        <SubHeading>2.1 Institutional Accounts</SubHeading>
        <Bullets items={[
          'Each institution operates within a dedicated tenant with isolated data',
          'The institution owner or designated administrator manages users, roles, and permissions',
          'Institutions may create sub-accounts for multiple schools under a single organisation',
        ]} />

        <SubHeading>2.2 User Accounts and Roles</SubHeading>
        <Bullets items={[
          'User accounts are created by institution administrators or through approved invitation workflows',
          'Users are assigned roles (owner, principal, teacher, finance officer, parent, student) determining access permissions',
          'Users are responsible for maintaining the confidentiality of their login credentials',
          'Multi-factor authentication (MFA) is available and may be required by administrators',
          'Sharing account credentials is prohibited; each user must have their own account',
        ]} />

        <SubHeading>2.3 Account Security</SubHeading>
        <Typography variant="body2" color="text.secondary">
          You must notify your institution administrator and BrightPath immediately upon
          becoming aware of any unauthorised use of your account. BrightPath is not
          liable for losses arising from unauthorised use where you have failed to
          maintain credential confidentiality.
        </Typography>

        {/* 3. Acceptable Use */}
        <SectionHeading>3. Acceptable Use</SectionHeading>
        <Typography variant="body2" color="text.secondary" sx={{ mb: 1 }}>
          You agree to use the Service only for lawful purposes related to education
          management. You must not:
        </Typography>
        <Bullets items={[
          'Use the Service for any purpose other than legitimate educational institution management',
          'Access or attempt to access data belonging to other tenants or institutions',
          'Circumvent, disable, or interfere with security features',
          'Reverse engineer, decompile, or disassemble any part of the Service',
          'Use automated scripts, bots, or scrapers without written authorisation',
          'Upload or transmit malware, viruses, or any malicious code',
          'Use the Service to send unsolicited communications (spam)',
          'Misrepresent your identity, role, or institutional affiliation',
          'Violate any applicable local, national, or international law or regulation',
          'Harass, abuse, or threaten other users of the platform',
        ]} />
        <Typography variant="body2" color="text.secondary" sx={{ mt: 1 }}>
          BrightPath reserves the right to suspend or terminate accounts that violate
          these terms.
        </Typography>

        {/* 4. Payment Terms */}
        <SectionHeading>4. Payment Terms</SectionHeading>

        <SubHeading>4.1 Subscription Plans</SubHeading>
        <Bullets items={[
          'The Service is offered under tiered subscription plans (Starter, Professional, Enterprise)',
          'A free trial period may be available for new institutions',
          'Fees are billed monthly or annually, as selected at purchase',
        ]} />

        <SubHeading>4.2 Payment Methods</SubHeading>
        <Bullets items={[
          'M-Pesa (Safaricom): Available for Kenyan institutions via STK push or paybill',
          'Airtel Money: Available in supported African markets',
          'MTN Mobile Money: Available in supported African markets',
          'Stripe: International card payments (Visa, Mastercard)',
          'Bank transfer: Available for annual enterprise subscriptions',
          'All payments are processed in local currency where supported, or in USD for international transactions',
        ]} />

        <SubHeading>4.3 Pricing Changes and Refunds</SubHeading>
        <Bullets items={[
          'Prices may change with at least 30 days written notice',
          'Price changes take effect at the start of the next billing cycle',
          'Refunds for annual subscriptions are available pro-rata within the first 30 days',
          'Monthly subscriptions may be cancelled at any time; service remains active until the end of the billing period',
          'Non-payment after 14 days may result in service suspension; accounts are deleted 90 days after suspension for non-payment',
        ]} />

        {/* 5. Data Ownership */}
        <SectionHeading>5. Data Ownership</SectionHeading>
        <Bullets items={[
          'Your institution retains full ownership of all data entered into BrightPath',
          'BrightPath does not claim any intellectual property rights over your data',
          'You grant BrightPath a limited licence to process, store, and transmit your data solely for providing the Service',
          'BrightPath may generate anonymised, aggregated statistics to improve the Service; such data cannot identify any individual or institution',
          'You may export your data at any time in standard formats (CSV, PDF, JSON)',
          'Upon subscription termination, you have 90 days to export data before permanent deletion',
        ]} />

        {/* 6. Service Availability */}
        <SectionHeading>6. Service Availability</SectionHeading>
        <Bullets items={[
          'BrightPath strives to maintain high availability but does not guarantee uninterrupted access',
          'No formal service-level agreement or uptime guarantee is provided at this time',
          'Planned maintenance will be communicated at least 48 hours in advance',
          'Native mobile apps and their offline daily workflows are planned but not currently available',
          'BrightPath is not responsible for outages caused by factors beyond our control (ISP failures, power outages, natural disasters, government-imposed network restrictions)',
          'We maintain backups and disaster recovery procedures to minimise data loss',
        ]} />

        {/* 7. Intellectual Property */}
        <SectionHeading>7. Intellectual Property</SectionHeading>
        <Typography variant="body2" color="text.secondary">
          The Service, including its design, code, features, documentation, and branding,
          is the property of BrightPath Education Technologies Ltd. Your subscription
          grants a non-exclusive, non-transferable, revocable licence to use the Service
          for the duration of your subscription.
        </Typography>

        {/* 8. Limitation of Liability */}
        <SectionHeading>8. Limitation of Liability</SectionHeading>
        <Typography variant="body2" color="text.secondary" sx={{ mb: 1 }}>
          To the maximum extent permitted by applicable law:
        </Typography>
        <Bullets items={[
          'The Service is provided "as is" and "as available" without warranties of any kind',
          'BrightPath shall not be liable for any indirect, incidental, special, consequential, or punitive damages',
          'BrightPath\'s total aggregate liability shall not exceed the amount paid in the twelve (12) months preceding the claim',
          'BrightPath is not liable for the accuracy of data entered by institutions or their users',
        ]} />
        <Typography variant="body2" color="text.secondary" sx={{ mt: 1 }}>
          Some jurisdictions do not allow these limitations. In such cases, liability is
          limited to the greatest extent permitted by law.
        </Typography>

        {/* 9. Indemnification */}
        <SectionHeading>9. Indemnification</SectionHeading>
        <Typography variant="body2" color="text.secondary">
          You agree to indemnify and hold harmless BrightPath from any claims, damages,
          losses, and expenses arising from your use of the Service, violation of these
          Terms, or violation of third-party rights, including claims arising from data
          entered by your users or failure to comply with applicable data protection laws.
        </Typography>

        {/* 10. Governing Law */}
        <SectionHeading>10. Governing Law and Dispute Resolution</SectionHeading>
        <Bullets items={[
          'These Terms are governed by the laws of the Republic of Kenya',
          'Disputes shall first be attempted to be resolved through good-faith negotiation',
          'If negotiation fails, disputes shall be submitted to mediation under NCIA rules',
          'If mediation fails, disputes shall be resolved through binding arbitration in Nairobi, Kenya, in English',
          'Nothing prevents either party from seeking urgent injunctive relief',
          'Mandatory local consumer and data protection laws apply where required',
        ]} />

        {/* 11. Termination */}
        <SectionHeading>11. Termination</SectionHeading>
        <Bullets items={[
          'You may cancel your subscription at any time through the portal or by contacting support',
          'BrightPath may terminate accounts for material breach with 14 days notice (or immediately for severe violations)',
          'Upon termination, access ceases at the end of the billing period (voluntary) or immediately (BrightPath-initiated)',
          'Post-termination data rights are described in Section 5 and our Privacy Policy',
        ]} />

        {/* 12. Changes */}
        <SectionHeading>12. Changes to These Terms</SectionHeading>
        <Typography variant="body2" color="text.secondary">
          BrightPath may modify these Terms at any time. Material changes will be
          communicated via email and in-app notice at least 30 days before taking effect.
          Continued use constitutes acceptance. If you disagree, you must discontinue use
          before the effective date.
        </Typography>

        {/* 13. Contact */}
        <SectionHeading>13. Contact Information</SectionHeading>
        <Typography variant="body2" color="text.secondary" sx={{ mb: 1 }}>
          For questions about these Terms:
        </Typography>
        <Box sx={{ pl: 2, mb: 2 }}>
          <Typography variant="body2" color="text.secondary">
            <strong>Legal Department</strong>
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

        <Divider sx={{ my: 3 }} />

        <Typography variant="body2" color="text.secondary" sx={{ textAlign: 'center', mb: 1 }}>
          These Terms apply to all BrightPath services including the BrightPath web
          portal and this marketing website. Additional terms may apply to future
          native mobile applications when they become available.
        </Typography>
        <Typography variant="body2" color="text.secondary" sx={{ textAlign: 'center' }}>
          See also:{' '}
          <Link href="/privacy" style={{ color: 'inherit', textDecoration: 'underline' }}>
            Privacy Policy
          </Link>
        </Typography>
      </Box>
    </Container>
  );
}
