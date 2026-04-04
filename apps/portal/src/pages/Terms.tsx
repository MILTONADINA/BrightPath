import ArrowBackIcon from "@mui/icons-material/ArrowBack";
import DescriptionIcon from "@mui/icons-material/Description";
import AccountCircleIcon from "@mui/icons-material/AccountCircle";
import BlockIcon from "@mui/icons-material/Block";
import PaymentIcon from "@mui/icons-material/Payment";
import StorageIcon from "@mui/icons-material/Storage";
import CloudIcon from "@mui/icons-material/Cloud";
import GavelIcon from "@mui/icons-material/Gavel";
import WarningIcon from "@mui/icons-material/Warning";
import UpdateIcon from "@mui/icons-material/Update";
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

export default function Terms() {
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
            Terms of Service
          </Typography>
          <Typography variant="body1" color="text.secondary">
            Effective date: {EFFECTIVE_DATE} | Last updated: {LAST_UPDATED}
          </Typography>
        </Box>

        <Box sx={{ display: "flex", flexDirection: "column", gap: 3 }}>
          {/* Introduction */}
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

          {/* 1. Service Description */}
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

          {/* 2. Account Terms */}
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

          {/* 3. Acceptable Use */}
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

          {/* 4. Payment Terms */}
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

          {/* 5. Data Ownership */}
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

          {/* 6. Service Availability */}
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

          {/* 7. Intellectual Property */}
          <Paper variant="outlined" sx={{ p: { xs: 3, md: 4 } }}>
            <Typography variant="h5" component="h2" sx={{ fontWeight: 600, mb: 2 }}>
              7. Intellectual Property
            </Typography>
            <Typography variant="body2" color="text.secondary" sx={{ mb: 1.5 }}>
              The Service, including its design, code, features, documentation, branding,
              and all related intellectual property, is and remains the property of
              BrightPath Education Technologies Ltd. Your subscription grants a
              non-exclusive, non-transferable, revocable licence to use the Service for the
              duration of your subscription. You may not copy, modify, distribute, or
              create derivative works based on the Service.
            </Typography>
          </Paper>

          {/* 8. Limitation of Liability */}
          <Section
            icon={<WarningIcon color="primary" />}
            title="8. Limitation of Liability"
          >
            <Typography variant="body2" color="text.secondary" sx={{ mb: 1.5 }}>
              To the maximum extent permitted by applicable law:
            </Typography>
            <BulletList
              items={[
                "The Service is provided \"as is\" and \"as available\" without warranties of any kind, whether express or implied, including but not limited to implied warranties of merchantability, fitness for a particular purpose, or non-infringement",
                "BrightPath shall not be liable for any indirect, incidental, special, consequential, or punitive damages, including but not limited to loss of data, loss of profits, business interruption, or loss of goodwill",
                "BrightPath's total aggregate liability for any claims arising from or related to the Service shall not exceed the amount paid by the institution to BrightPath in the twelve (12) months preceding the claim",
                "BrightPath is not liable for the accuracy, completeness, or legality of data entered by institutions or their users",
                "BrightPath is not liable for actions taken by institutions based on reports, analytics, or data generated by the Service",
              ]}
            />
            <Typography variant="body2" color="text.secondary" sx={{ mt: 1.5 }}>
              Some jurisdictions do not allow the exclusion or limitation of certain
              damages. In such jurisdictions, our liability is limited to the greatest
              extent permitted by law.
            </Typography>
          </Section>

          {/* 9. Indemnification */}
          <Paper variant="outlined" sx={{ p: { xs: 3, md: 4 } }}>
            <Typography variant="h5" component="h2" sx={{ fontWeight: 600, mb: 2 }}>
              9. Indemnification
            </Typography>
            <Typography variant="body2" color="text.secondary">
              You agree to indemnify and hold harmless BrightPath, its officers, directors,
              employees, and agents from any claims, damages, losses, liabilities, and
              expenses (including reasonable legal fees) arising out of or related to your
              use of the Service, your violation of these Terms, or your violation of any
              rights of a third party. This includes, without limitation, claims arising
              from data entered by your institution's users or from your institution's
              failure to comply with applicable data protection laws.
            </Typography>
          </Paper>

          {/* 10. Governing Law */}
          <Section
            icon={<GavelIcon color="primary" />}
            title="10. Governing Law and Dispute Resolution"
          >
            <BulletList
              items={[
                "These Terms are governed by and construed in accordance with the laws of the Republic of Kenya, without regard to conflict of law principles",
                "Any disputes arising from these Terms or the Service shall first be attempted to be resolved through good-faith negotiation between the parties",
                "If negotiation fails, disputes shall be submitted to mediation under the rules of the Nairobi Centre for International Arbitration (NCIA)",
                "If mediation fails, disputes shall be resolved through binding arbitration under NCIA rules, with the arbitration conducted in Nairobi, Kenya, in English",
                "Nothing in this clause prevents either party from seeking urgent injunctive relief in a court of competent jurisdiction",
                "For institutions operating in jurisdictions that do not recognise the choice of Kenyan law, mandatory local consumer protection and data protection laws shall apply to the extent required",
              ]}
            />
          </Section>

          {/* 11. Termination */}
          <Paper variant="outlined" sx={{ p: { xs: 3, md: 4 } }}>
            <Typography variant="h5" component="h2" sx={{ fontWeight: 600, mb: 2 }}>
              11. Termination
            </Typography>
            <Typography variant="body2" color="text.secondary" sx={{ mb: 1.5 }}>
              Either party may terminate the subscription:
            </Typography>
            <BulletList
              items={[
                "You may cancel your subscription at any time through the portal or by contacting support",
                "BrightPath may terminate or suspend your account for material breach of these Terms, with 14 days written notice (or immediately for severe violations such as security breaches or illegal activity)",
                "Upon termination, your access to the Service ceases at the end of the current billing period (for voluntary cancellation) or immediately (for termination by BrightPath)",
                "Post-termination data retention and export rights are described in Section 5 (Data Ownership) and in our Privacy Policy",
              ]}
            />
          </Paper>

          {/* 12. Changes to Terms */}
          <Section
            icon={<UpdateIcon color="primary" />}
            title="12. Changes to These Terms"
          >
            <Typography variant="body2" color="text.secondary">
              BrightPath reserves the right to modify these Terms at any time. When we make
              material changes, we will notify institution administrators via email and
              display a prominent notice within the platform at least 30 days before the
              changes take effect. Your continued use of the Service after the effective
              date constitutes acceptance of the updated Terms. If you do not agree with
              the changes, you must discontinue use of the Service before the effective
              date.
            </Typography>
          </Section>

          {/* 13. Contact */}
          <Section
            icon={<ContactMailIcon color="primary" />}
            title="13. Contact Information"
          >
            <Typography variant="body2" color="text.secondary" sx={{ mb: 1.5 }}>
              For questions or concerns about these Terms:
            </Typography>
            <Box sx={{ pl: 2 }}>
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
          </Section>

          <Divider sx={{ my: 1 }} />

          <Box sx={{ textAlign: "center", pb: 2 }}>
            <Typography variant="body2" color="text.secondary" sx={{ mb: 1 }}>
              These Terms of Service apply to all BrightPath services including the
              BrightPath web portal (bright-path-ten.vercel.app), native mobile applications, and
              the marketing website (marketing-plum-sigma.vercel.app).
            </Typography>
            <Typography variant="body2" color="text.secondary">
              See also:{" "}
              <Box
                component={Link}
                to="/privacy"
                sx={{ color: "primary.main", textDecoration: "underline" }}
              >
                Privacy Policy
              </Box>
              {" | "}
              <Box
                component={Link}
                to="/security-info"
                sx={{ color: "primary.main", textDecoration: "underline" }}
              >
                Security Information
              </Box>
            </Typography>
          </Box>
        </Box>
      </Container>
    </Box>
  );
}
