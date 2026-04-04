import ArrowBackIcon from "@mui/icons-material/ArrowBack";
import GavelIcon from "@mui/icons-material/Gavel";
import SecurityIcon from "@mui/icons-material/Security";
import StorageIcon from "@mui/icons-material/Storage";
import ChildCareIcon from "@mui/icons-material/ChildCare";
import PublicIcon from "@mui/icons-material/Public";
import DeleteForeverIcon from "@mui/icons-material/DeleteForever";
import ShareIcon from "@mui/icons-material/Share";
import DescriptionIcon from "@mui/icons-material/Description";
import ContactMailIcon from "@mui/icons-material/ContactMail";
import Box from "@mui/material/Box";
import Container from "@mui/material/Container";
import Typography from "@mui/material/Typography";
import Paper from "@mui/material/Paper";
import Divider from "@mui/material/Divider";
import Button from "@mui/material/Button";
import { Link } from "react-router-dom";

const EFFECTIVE_DATE = "1 April 2026";
const LAST_UPDATED = "1 April 2026";

interface SectionProps {
  icon: React.ReactNode;
  title: string;
  children: React.ReactNode;
}

function Section({ icon, title, children }: SectionProps) {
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

function BulletList({ items }: { items: string[] }) {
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

export default function Privacy() {
  return (
    <Box sx={{ minHeight: "100vh", bgcolor: "background.default" }}>
      <Container maxWidth="md" sx={{ py: { xs: 4, md: 6 } }}>
        <Button
          component={Link}
          to="/"
          startIcon={<ArrowBackIcon />}
          sx={{ mb: 3, minHeight: 44 }}
        >
          Back to Home
        </Button>

        <Box sx={{ textAlign: "center", mb: 5 }}>
          <Typography variant="h3" component="h1" sx={{ fontWeight: 700, mb: 1 }}>
            Privacy Policy
          </Typography>
          <Typography variant="body1" color="text.secondary">
            Effective date: {EFFECTIVE_DATE} | Last updated: {LAST_UPDATED}
          </Typography>
        </Box>

        <Box sx={{ display: "flex", flexDirection: "column", gap: 3 }}>
          {/* Introduction */}
          <Paper variant="outlined" sx={{ p: { xs: 3, md: 4 } }}>
            <Typography variant="body1" color="text.secondary" sx={{ mb: 2 }}>
              BrightPath Education Technologies Ltd ("BrightPath", "we", "us", or
              "our") operates the BrightPath platform, a multi-tenant Software-as-a-Service
              (SaaS) solution for education management across Africa. This Privacy Policy
              explains how we collect, process, store, and protect personal information
              when you use our web portal, native mobile applications, and related services.
            </Typography>
            <Typography variant="body1" color="text.secondary">
              By using BrightPath, you acknowledge that you have read and understood this
              Privacy Policy. If you are an institution administrator, you are responsible
              for ensuring that staff, parents, and students within your institution are
              informed of these practices.
            </Typography>
          </Paper>

          {/* 1. Data Collection */}
          <Section
            icon={<DescriptionIcon color="primary" />}
            title="1. Data We Collect"
          >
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

          {/* 2. Data Processing */}
          <Section
            icon={<SecurityIcon color="primary" />}
            title="2. How We Process Your Data"
          >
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

          {/* 3. Multi-Tenant Isolation */}
          <Section
            icon={<StorageIcon color="primary" />}
            title="3. Data Storage and Tenant Isolation"
          >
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

          {/* 4. Third-Party Services */}
          <Section
            icon={<ShareIcon color="primary" />}
            title="4. Third-Party Services"
          >
            <Typography variant="body2" color="text.secondary" sx={{ mb: 1.5 }}>
              We use the following categories of third-party services. We do not sell
              personal data to any third party.
            </Typography>

            <Typography variant="subtitle2" sx={{ fontWeight: 600, mt: 1.5, mb: 0.5 }}>
              Monitoring and Error Tracking
            </Typography>
            <BulletList
              items={[
                "Sentry: Application error monitoring and crash reporting. Sentry receives error context, stack traces, and device metadata. No student academic or financial records are sent to Sentry.",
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

          {/* 5. Children's Data */}
          <Section
            icon={<ChildCareIcon color="primary" />}
            title="5. Children's Data and Parental Consent"
          >
            <Typography variant="body2" color="text.secondary" sx={{ mb: 1.5 }}>
              BrightPath processes data of students who may be minors. We take additional
              precautions for children's data:
            </Typography>
            <BulletList
              items={[
                "Student data is entered and managed by authorised school administrators and teachers, not by children directly",
                "Parents and guardians can view their child's data through the platform and may request corrections or deletion through their school administrator",
                "We do not knowingly collect personal data directly from children under 13 without parental consent",
                "Student data is used solely for educational management purposes and is never used for advertising or profiling",
                "Schools are responsible for obtaining any parental consents required under their local jurisdiction before entering student data into BrightPath",
                "Access to student data is restricted by role-based permissions; only authorised staff can view or modify records for students in their assigned classes or departments",
              ]}
            />
            <Typography variant="body2" color="text.secondary" sx={{ mt: 1.5 }}>
              These protections align with principles found in the US Children's Online
              Privacy Protection Act (COPPA), the EU General Data Protection Regulation
              (GDPR) provisions for children, and comparable provisions in African data
              protection legislation.
            </Typography>
          </Section>

          {/* 6. African Data Protection Compliance */}
          <Section
            icon={<PublicIcon color="primary" />}
            title="6. African Data Protection Compliance"
          >
            <Typography variant="body2" color="text.secondary" sx={{ mb: 1.5 }}>
              BrightPath serves educational institutions across 54 African countries. We
              are committed to complying with applicable data protection laws, including
              but not limited to:
            </Typography>

            <Typography variant="subtitle2" sx={{ fontWeight: 600, mt: 1.5, mb: 0.5 }}>
              South Africa — Protection of Personal Information Act (POPIA)
            </Typography>
            <BulletList
              items={[
                "We act as an Operator processing personal information on behalf of the Responsible Party (the school)",
                "We process data only for the purposes specified by the institution",
                "Data subjects may exercise their rights under POPIA through their institution or by contacting us directly",
              ]}
            />

            <Typography variant="subtitle2" sx={{ fontWeight: 600, mt: 1.5, mb: 0.5 }}>
              Nigeria — Nigeria Data Protection Regulation (NDPR) / Nigeria Data Protection Act (NDPA)
            </Typography>
            <BulletList
              items={[
                "We maintain a lawful basis for processing personal data of Nigerian data subjects",
                "We implement appropriate technical and organisational measures to protect data",
                "Data subjects have the right to access, rectify, and request deletion of their data",
              ]}
            />

            <Typography variant="subtitle2" sx={{ fontWeight: 600, mt: 1.5, mb: 0.5 }}>
              Kenya — Data Protection Act, 2019
            </Typography>
            <BulletList
              items={[
                "We act as a Data Processor under the Kenya DPA",
                "Personal data is processed fairly and lawfully for specified purposes",
                "We support data subject rights including access, correction, and deletion",
              ]}
            />

            <Typography variant="subtitle2" sx={{ fontWeight: 600, mt: 1.5, mb: 0.5 }}>
              African Union Convention on Cyber Security and Personal Data Protection (Malabo Convention)
            </Typography>
            <BulletList
              items={[
                "We adhere to the principles of the Malabo Convention where ratified by the institution's country",
                "We support cross-border data transfer protections as required",
              ]}
            />

            <Typography variant="body2" color="text.secondary" sx={{ mt: 1.5 }}>
              For countries with emerging or enacted data protection legislation (Ghana,
              Rwanda, Uganda, Tanzania, Egypt, and others), we apply the highest
              applicable standard and will update our practices as regulations evolve.
            </Typography>
          </Section>

          {/* 7. Data Retention and Deletion */}
          <Section
            icon={<DeleteForeverIcon color="primary" />}
            title="7. Data Retention and Deletion"
          >
            <BulletList
              items={[
                "Active account data is retained for the duration of the institution's subscription",
                "Upon subscription cancellation, institutions have 90 days to export their data before it is permanently deleted from our systems",
                "Financial transaction records may be retained for up to 7 years to comply with tax and audit requirements",
                "Audit logs are retained for a minimum of 2 years for security and compliance purposes",
                "Anonymised and aggregated analytics data may be retained indefinitely as it cannot be linked to individuals",
                "Institutions may request early deletion of specific records by contacting our support team; such requests are processed within 30 days",
                "Backup data is purged within 90 days of the primary data deletion",
              ]}
            />
          </Section>

          {/* 8. Your Rights */}
          <Section
            icon={<GavelIcon color="primary" />}
            title="8. Your Rights"
          >
            <Typography variant="body2" color="text.secondary" sx={{ mb: 1.5 }}>
              Depending on your jurisdiction, you may have the following rights with
              respect to your personal data:
            </Typography>
            <BulletList
              items={[
                "Right of access: Request a copy of the personal data we hold about you",
                "Right to rectification: Request correction of inaccurate or incomplete data",
                "Right to erasure: Request deletion of your personal data, subject to legal retention requirements",
                "Right to data portability: Receive your data in a structured, machine-readable format",
                "Right to object: Object to specific types of processing, including direct marketing",
                "Right to restrict processing: Request that we limit how we use your data in certain circumstances",
                "Right to withdraw consent: Where processing is based on consent, you may withdraw it at any time",
              ]}
            />
            <Typography variant="body2" color="text.secondary" sx={{ mt: 1.5 }}>
              For individual users (parents, students, teachers), rights requests should
              typically be directed to your school administrator, who manages the data
              within BrightPath. Institution administrators may submit requests directly to
              BrightPath.
            </Typography>
          </Section>

          {/* 9. Cookies and Tracking */}
          <Section
            icon={<StorageIcon color="primary" />}
            title="9. Cookies and Local Storage"
          >
            <BulletList
              items={[
                "Essential cookies: Session management, authentication tokens, and CSRF protection (always active)",
                "Preference cookies: Theme selection, language preference, and display settings",
                "Analytics cookies: Anonymised usage patterns to improve the platform (can be opted out)",
                "We do not use third-party advertising cookies or trackers",
                "The native mobile app uses secure local storage (encrypted SQLite) for offline functionality",
                "You can manage cookie preferences through the cookie consent banner or your browser settings",
              ]}
            />
          </Section>

          {/* 10. Changes to This Policy */}
          <Paper variant="outlined" sx={{ p: { xs: 3, md: 4 } }}>
            <Typography variant="h5" component="h2" sx={{ fontWeight: 600, mb: 2 }}>
              10. Changes to This Policy
            </Typography>
            <Typography variant="body2" color="text.secondary">
              We may update this Privacy Policy from time to time. When we make material
              changes, we will notify institution administrators via email and display a
              notice within the platform at least 30 days before the changes take effect.
              The "Last updated" date at the top of this page indicates when the most
              recent revisions were made. Continued use of BrightPath after the effective
              date of changes constitutes acceptance of the updated policy.
            </Typography>
          </Paper>

          {/* 11. Contact Information */}
          <Section
            icon={<ContactMailIcon color="primary" />}
            title="11. Contact Us"
          >
            <Typography variant="body2" color="text.secondary" sx={{ mb: 1.5 }}>
              If you have any questions, concerns, or requests regarding this Privacy
              Policy or our data practices, please contact us:
            </Typography>
            <Box sx={{ pl: 2 }}>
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
            <Typography variant="body2" color="text.secondary" sx={{ mt: 2 }}>
              We aim to respond to all privacy-related inquiries within 30 days.
            </Typography>
          </Section>

          <Divider sx={{ my: 1 }} />

          <Typography variant="body2" color="text.secondary" sx={{ textAlign: "center", pb: 2 }}>
            This Privacy Policy applies to all BrightPath services including the BrightPath
            web portal (bright-path-ten.vercel.app), native mobile applications, and the
            marketing website (marketing-plum-sigma.vercel.app).
          </Typography>
        </Box>
      </Container>
    </Box>
  );
}
