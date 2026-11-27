/**
 * Privacy Policy - Data Collection, Processing, Storage, and Third-Party sections (1-4)
 * Extracted from Privacy.tsx for file size compliance
 */

import DescriptionIcon from "@mui/icons-material/Description";
import SecurityIcon from "@mui/icons-material/Security";
import StorageIcon from "@mui/icons-material/Storage";
import ShareIcon from "@mui/icons-material/Share";
import Typography from "@mui/material/Typography";

interface SectionProps {
  icon: React.ReactNode;
  title: string;
  children: React.ReactNode;
}

function Section({ icon, title, children }: SectionProps) {
  return (
    <div>
      {/* Re-uses Paper from parent — wrapped there */}
      <div style={{ display: "flex", alignItems: "center", gap: 12, marginBottom: 16 }}>
        {icon}
        <Typography variant="h5" component="h2" sx={{ fontWeight: 600 }}>
          {title}
        </Typography>
      </div>
      {children}
    </div>
  );
}

function BulletList({ items }: { items: string[] }) {
  return (
    <ul style={{ listStyleType: "disc", paddingLeft: 24, display: "flex", flexDirection: "column", gap: 6 }}>
      {items.map((item) => (
        <Typography component="li" variant="body2" color="text.secondary" key={item}>
          {item}
        </Typography>
      ))}
    </ul>
  );
}

export { Section, BulletList };

export function PrivacyDataCollectionSection() {
  return (
    <Section icon={<DescriptionIcon color="primary" />} title="1. Data We Collect">
      <Typography variant="subtitle1" sx={{ fontWeight: 600, mb: 1 }}>
        1.1 Information Provided by Schools and Users
      </Typography>
      <BulletList
        items={[
          "Student records: full name, date of birth, gender, national ID or birth certificate number, enrolment details, class/grade assignments, and photographs",
          "Academic data: grades, assessment scores, report cards, examination results, and teacher comments",
          "Attendance records: daily attendance, late arrivals, absences, and associated reasons",
          "Financial data: fee structures, invoices, payment receipts, mobile money transaction references (M-Pesa, Airtel Money, MTN Mobile Money), and bank transfer records",
          "Staff records: employee details, qualifications, employment history, leave records, and role assignments",
          "Parent/guardian information: names, phone numbers, email addresses, relationship to students, and emergency contacts",
          "Communication logs: messages between staff, parents, and administrators within the platform",
        ]}
      />
      <Typography variant="subtitle1" sx={{ fontWeight: 600, mt: 2.5, mb: 1 }}>
        1.2 Automatically Collected Information
      </Typography>
      <BulletList
        items={[
          "Device information: device type, operating system, browser type, screen resolution, and app version",
          "Usage data: pages viewed, features used, timestamps, and session duration",
          "Network information: IP address, approximate geographic location (country/region level), and connection type",
          "Error and performance data: crash reports, performance metrics, and diagnostic logs",
        ]}
      />
      <Typography variant="subtitle1" sx={{ fontWeight: 600, mt: 2.5, mb: 1 }}>
        1.3 Data from Third Parties
      </Typography>
      <BulletList
        items={[
          "Payment confirmation data from mobile money providers and payment gateways",
          "Authentication data from identity providers when single sign-on (SSO) is used",
        ]}
      />
    </Section>
  );
}

export function PrivacyDataProcessingSection() {
  return (
    <Section icon={<SecurityIcon color="primary" />} title="2. How We Process Your Data">
      <Typography variant="body2" color="text.secondary" sx={{ mb: 1.5 }}>
        We process personal data for the following purposes:
      </Typography>
      <BulletList
        items={[
          "Providing and maintaining the BrightPath platform and its features",
          "Processing fee payments and generating financial reports for institutions",
          "Facilitating communication between schools, parents, and staff",
          "Generating academic reports, transcripts, and analytics",
          "Monitoring platform performance and diagnosing technical issues",
          "Enforcing security measures including role-based access control (RBAC) and audit logging",
          "Complying with legal and regulatory requirements across applicable jurisdictions",
          "Improving the platform through anonymised and aggregated analytics",
        ]}
      />
      <Typography variant="body2" color="text.secondary" sx={{ mt: 2 }}>
        <strong>Legal basis for processing:</strong> We process data on the basis of
        contractual necessity (to provide the service your institution has subscribed
        to), legitimate interests (platform security, service improvement), legal
        obligations (regulatory compliance), and consent (where specifically required,
        e.g. marketing communications).
      </Typography>
    </Section>
  );
}

export function PrivacyDataStorageSection() {
  return (
    <Section icon={<StorageIcon color="primary" />} title="3. Data Storage and Tenant Isolation">
      <Typography variant="body2" color="text.secondary" sx={{ mb: 1.5 }}>
        BrightPath operates as a multi-tenant platform. Each institution's data is
        logically isolated through the following measures:
      </Typography>
      <BulletList
        items={[
          "Every database record is scoped by a unique tenant identifier (tenant_id)",
          "Row-Level Security (RLS) policies enforced at the PostgreSQL database level prevent cross-tenant data access",
          "Application-level middleware validates tenant context on every API request",
          "Audit logs track all data access and administrative actions per tenant",
        ]}
      />
      <Typography variant="subtitle1" sx={{ fontWeight: 600, mt: 2.5, mb: 1 }}>
        3.1 Infrastructure and Encryption
      </Typography>
      <BulletList
        items={[
          "Data is stored in Supabase-managed PostgreSQL databases with encryption at rest (AES-256)",
          "All data in transit is encrypted using TLS 1.2 or higher",
          "Native mobile applications use certificate pinning for API communications",
          "Offline data cached on devices is stored in encrypted local databases (SQLite via Drift)",
          "Database backups are encrypted and stored in geographically separate locations",
        ]}
      />
    </Section>
  );
}

export function PrivacyThirdPartySection() {
  return (
    <Section icon={<ShareIcon color="primary" />} title="4. Third-Party Services">
      <Typography variant="body2" color="text.secondary" sx={{ mb: 1.5 }}>
        We use the following categories of third-party services. We do not sell
        personal data to any third party.
      </Typography>

      <Typography variant="subtitle2" sx={{ fontWeight: 600, mt: 1.5, mb: 0.5 }}>
        Monitoring and Error Tracking
      </Typography>
      <BulletList
        items={[
          "Error reporting: browser error monitoring is off (LB-26 / OWNER-TELEMETRY-001). Application errors are logged server-side with scrubbed details; no error context or device metadata is sent to a third-party error service.",
        ]}
      />

      <Typography variant="subtitle2" sx={{ fontWeight: 600, mt: 1.5, mb: 0.5 }}>
        Push Notifications
      </Typography>
      <BulletList
        items={[
          "Firebase Cloud Messaging (FCM): Used to deliver push notifications to mobile devices. FCM receives device tokens and notification payloads. Message content is kept minimal and does not include sensitive student data.",
        ]}
      />

      <Typography variant="subtitle2" sx={{ fontWeight: 600, mt: 1.5, mb: 0.5 }}>
        Payment Processing
      </Typography>
      <BulletList
        items={[
          "M-Pesa (Safaricom): Mobile money payments for Kenyan institutions",
          "Airtel Money: Mobile money payments across supported African markets",
          "MTN Mobile Money: Mobile money payments across supported African markets",
          "Stripe: Card payment processing for international transactions",
          "Payment providers receive only the minimum information required to process transactions (amount, reference, payer identifier). Full student records are never shared with payment processors.",
        ]}
      />

      <Typography variant="subtitle2" sx={{ fontWeight: 600, mt: 1.5, mb: 0.5 }}>
        Hosting and Infrastructure
      </Typography>
      <BulletList
        items={[
          "Supabase: Database hosting, authentication, and edge functions",
          "Cloud infrastructure providers: Compute, storage, and content delivery",
        ]}
      />
    </Section>
  );
}
