/**
 * Terms of Service - Legal Sections (Sections 1-6)
 * Extracted from Terms.tsx for maintainability
 */

import DescriptionIcon from "@mui/icons-material/Description";
import AccountCircleIcon from "@mui/icons-material/AccountCircle";
import BlockIcon from "@mui/icons-material/Block";
import PaymentIcon from "@mui/icons-material/Payment";
import StorageIcon from "@mui/icons-material/Storage";
import CloudIcon from "@mui/icons-material/Cloud";
import Box from "@mui/material/Box";
import Typography from "@mui/material/Typography";
import Paper from "@mui/material/Paper";

interface SectionProps {
  icon: React.ReactNode;
  title: string;
  children: React.ReactNode;
}

export function Section({ icon, title, children }: SectionProps) {
  return (
    <Paper variant="outlined" sx={{ p: { xs: 3, md: 4 } }}>
      <Box sx={{ display: "flex", alignItems: "center", gap: 1.5, mb: 2 }}>
        {icon}
        <Typography variant="h5" component="h2" sx={{ fontWeight: 600 }}>
          {title}
        </Typography>
      </Box>
      {children}
    </Paper>
  );
}

export function BulletList({ items }: { items: string[] }) {
  return (
    <Box
      component="ul"
      sx={{
        listStyleType: "disc",
        pl: 3,
        display: "flex",
        flexDirection: "column",
        gap: 0.75,
      }}
    >
      {items.map((item) => (
        <Typography component="li" variant="body2" color="text.secondary" key={item}>
          {item}
        </Typography>
      ))}
    </Box>
  );
}

export function IntroductionSection() {
  return (
    <Paper variant="outlined" sx={{ p: { xs: 3, md: 4 } }}>
      <Typography variant="body1" color="text.secondary" sx={{ mb: 2 }}>
        These Terms of Service ("Terms") constitute a legally binding agreement
        between you and BrightPath Education Technologies Ltd ("BrightPath", "we",
        "us", or "our") governing your access to and use of the BrightPath platform,
        including the web portal, native mobile applications, APIs, and related
        services (collectively, the "Service").
      </Typography>
      <Typography variant="body1" color="text.secondary">
        By accessing or using the Service, you agree to be bound by these Terms. If
        you are entering into these Terms on behalf of an educational institution,
        you represent that you have the authority to bind that institution to these
        Terms. If you do not agree, you must not use the Service.
      </Typography>
    </Paper>
  );
}

export function ServiceDescriptionSection() {
  return (
    <Section
      icon={<DescriptionIcon color="primary" />}
      title="1. Service Description"
    >
      <Typography variant="body2" color="text.secondary" sx={{ mb: 1.5 }}>
        BrightPath is a multi-tenant Software-as-a-Service (SaaS) platform for
        education management. The Service provides:
      </Typography>
      <BulletList
        items={[
          "Student information management: enrolment, records, and demographics",
          "Academic management: grading, assessments, report cards, transcripts, and timetabling",
          "Attendance tracking: daily attendance, late arrivals, and absence management",
          "Financial management: fee collection, invoicing, payment processing (including mobile money), and financial reporting",
          "Communication tools: messaging between staff, parents, and administrators",
          "Administrative tools: staff management, role-based access control, calendar, and school configuration",
          "Analytics and reporting: dashboards, custom reports, and data exports",
          "Native mobile applications for daily operations (attendance, grades, messaging, approvals)",
        ]}
      />
      <Typography variant="body2" color="text.secondary" sx={{ mt: 1.5 }}>
        The Service is designed for educational institutions across Africa, including
        pre-primary, primary, secondary (junior and senior), TVET, and university-level
        institutions. Features may vary by subscription plan and institution type.
      </Typography>
    </Section>
  );
}

export function AccountTermsSection() {
  return (
    <Section
      icon={<AccountCircleIcon color="primary" />}
      title="2. Account Terms"
    >
      <Typography variant="subtitle1" sx={{ fontWeight: 600, mb: 1 }}>
        2.1 Institutional Accounts
      </Typography>
      <BulletList
        items={[
          "Each institution (school, school group, or organisation) operates within a dedicated tenant with isolated data",
          "The institution owner or designated administrator is responsible for managing users, roles, and permissions within their tenant",
          "Institutions may create sub-accounts for multiple schools under a single organisation",
        ]}
      />

      <Typography variant="subtitle1" sx={{ fontWeight: 600, mt: 2.5, mb: 1 }}>
        2.2 User Accounts and Roles
      </Typography>
      <BulletList
        items={[
          "Individual user accounts are created by institution administrators or through approved invitation workflows",
          "Users are assigned roles (e.g. owner, principal, teacher, finance officer, parent, student) that determine their access permissions",
          "Users are responsible for maintaining the confidentiality of their login credentials",
          "Multi-factor authentication (MFA) is available and may be required by institution administrators",
          "Sharing account credentials is prohibited; each user must have their own account",
        ]}
      />

      <Typography variant="subtitle1" sx={{ fontWeight: 600, mt: 2.5, mb: 1 }}>
        2.3 Account Security
      </Typography>
      <Typography variant="body2" color="text.secondary">
        You must notify your institution administrator and BrightPath immediately if
        you become aware of any unauthorised use of your account. BrightPath is not
        liable for losses arising from unauthorised use of your credentials where you
        have failed to maintain their confidentiality.
      </Typography>
    </Section>
  );
}

export function AcceptableUseSection() {
  return (
    <Section
      icon={<BlockIcon color="primary" />}
      title="3. Acceptable Use"
    >
      <Typography variant="body2" color="text.secondary" sx={{ mb: 1.5 }}>
        You agree to use the Service only for lawful purposes related to education
        management. You must not:
      </Typography>
      <BulletList
        items={[
          "Use the Service for any purpose other than legitimate educational institution management",
          "Access or attempt to access data belonging to other tenants or institutions",
          "Circumvent, disable, or interfere with security features, including role-based access controls and row-level security",
          "Reverse engineer, decompile, or disassemble any part of the Service",
          "Use automated scripts, bots, or scrapers to access the Service without written authorisation",
          "Upload or transmit malware, viruses, or any malicious code",
          "Use the Service to send unsolicited communications (spam)",
          "Misrepresent your identity, role, or institutional affiliation",
          "Violate any applicable local, national, or international law or regulation",
          "Harass, abuse, or threaten other users of the platform",
        ]}
      />
      <Typography variant="body2" color="text.secondary" sx={{ mt: 1.5 }}>
        BrightPath reserves the right to suspend or terminate accounts that violate
        these terms, with or without notice, depending on the severity of the
        violation.
      </Typography>
    </Section>
  );
}

export function PaymentTermsSection() {
  return (
    <Section
      icon={<PaymentIcon color="primary" />}
      title="4. Payment Terms"
    >
      <Typography variant="subtitle1" sx={{ fontWeight: 600, mb: 1 }}>
        4.1 Subscription Plans
      </Typography>
      <BulletList
        items={[
          "The Service is offered under tiered subscription plans (Starter, Professional, Enterprise) with varying feature sets and student capacity limits",
          "A free trial period may be available for new institutions; trial terms are specified at the time of registration",
          "Subscription fees are billed monthly or annually, as selected by the institution at the time of purchase",
        ]}
      />

      <Typography variant="subtitle1" sx={{ fontWeight: 600, mt: 2.5, mb: 1 }}>
        4.2 Payment Methods
      </Typography>
      <BulletList
        items={[
          "M-Pesa (Safaricom): Available for Kenyan institutions via STK push or paybill",
          "Airtel Money: Available in supported African markets",
          "MTN Mobile Money: Available in supported African markets",
          "Stripe: International card payments (Visa, Mastercard)",
          "Bank transfer: Available for annual enterprise subscriptions",
          "All payments are processed in the local currency where supported, or in USD for international transactions",
        ]}
      />

      <Typography variant="subtitle1" sx={{ fontWeight: 600, mt: 2.5, mb: 1 }}>
        4.3 Pricing Changes and Refunds
      </Typography>
      <BulletList
        items={[
          "Prices may change with at least 30 days written notice to institution administrators",
          "Price changes take effect at the start of the next billing cycle",
          "Refunds for annual subscriptions are available on a pro-rata basis within the first 30 days; after 30 days, no refunds are provided",
          "Monthly subscriptions may be cancelled at any time; the Service remains active until the end of the current billing period",
          "Non-payment after 14 days of the due date may result in service suspension; accounts are permanently deleted 90 days after suspension for non-payment",
        ]}
      />
    </Section>
  );
}

export function DataOwnershipSection() {
  return (
    <Section
      icon={<StorageIcon color="primary" />}
      title="5. Data Ownership"
    >
      <BulletList
        items={[
          "Your institution retains full ownership of all data entered into BrightPath, including student records, academic data, financial records, and communications",
          "BrightPath does not claim any intellectual property rights over your institution's data",
          "You grant BrightPath a limited licence to process, store, and transmit your data solely for the purpose of providing the Service",
          "BrightPath may generate anonymised, aggregated statistics from usage patterns (not individual records) to improve the Service; such aggregated data cannot be used to identify any individual or institution",
          "You may export your data at any time through the platform's built-in export tools in standard formats (CSV, PDF, JSON)",
          "Upon subscription termination, you have 90 days to export your data before it is permanently deleted from our systems",
        ]}
      />
    </Section>
  );
}

export function ServiceAvailabilitySection() {
  return (
    <Section
      icon={<CloudIcon color="primary" />}
      title="6. Service Availability"
    >
      <BulletList
        items={[
          "BrightPath strives to maintain high availability but does not guarantee uninterrupted access to the Service",
          "No formal Service Level Agreement (SLA) is provided at this time; enterprise customers may negotiate custom SLA terms",
          "Planned maintenance will be communicated at least 48 hours in advance via in-app notifications and email to administrators",
          "The native mobile applications include offline functionality for critical daily operations (attendance, grade viewing, messaging); offline data synchronises automatically when connectivity is restored",
          "BrightPath is not responsible for outages caused by factors beyond our control, including internet service provider failures, power outages, natural disasters, or government-imposed network restrictions",
          "We maintain backups and disaster recovery procedures to minimise data loss in the event of infrastructure failure",
        ]}
      />
    </Section>
  );
}
