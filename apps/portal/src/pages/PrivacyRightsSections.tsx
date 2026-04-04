/**
 * Privacy Policy - Children, African compliance, Retention, Rights, Cookies sections (5-9)
 * Extracted from Privacy.tsx for file size compliance
 */

import ChildCareIcon from "@mui/icons-material/ChildCare";
import PublicIcon from "@mui/icons-material/Public";
import DeleteForeverIcon from "@mui/icons-material/DeleteForever";
import GavelIcon from "@mui/icons-material/Gavel";
import StorageIcon from "@mui/icons-material/Storage";
import Typography from "@mui/material/Typography";
import { Section, BulletList } from "./PrivacyDataSections";

export function PrivacyChildrenSection() {
  return (
    <Section icon={<ChildCareIcon color="primary" />} title="5. Children's Data and Parental Consent">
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
  );
}

export function PrivacyAfricanComplianceSection() {
  return (
    <Section icon={<PublicIcon color="primary" />} title="6. African Data Protection Compliance">
      <Typography variant="body2" color="text.secondary" sx={{ mb: 1.5 }}>
        BrightPath serves educational institutions across 54 African countries. We
        are committed to complying with applicable data protection laws, including
        but not limited to:
      </Typography>

      <Typography variant="subtitle2" sx={{ fontWeight: 600, mt: 1.5, mb: 0.5 }}>
        South Africa -- Protection of Personal Information Act (POPIA)
      </Typography>
      <BulletList
        items={[
          "We act as an Operator processing personal information on behalf of the Responsible Party (the school)",
          "We process data only for the purposes specified by the institution",
          "Data subjects may exercise their rights under POPIA through their institution or by contacting us directly",
        ]}
      />

      <Typography variant="subtitle2" sx={{ fontWeight: 600, mt: 1.5, mb: 0.5 }}>
        Nigeria -- Nigeria Data Protection Regulation (NDPR) / Nigeria Data Protection Act (NDPA)
      </Typography>
      <BulletList
        items={[
          "We maintain a lawful basis for processing personal data of Nigerian data subjects",
          "We implement appropriate technical and organisational measures to protect data",
          "Data subjects have the right to access, rectify, and request deletion of their data",
        ]}
      />

      <Typography variant="subtitle2" sx={{ fontWeight: 600, mt: 1.5, mb: 0.5 }}>
        Kenya -- Data Protection Act, 2019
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
  );
}

export function PrivacyRetentionSection() {
  return (
    <Section icon={<DeleteForeverIcon color="primary" />} title="7. Data Retention and Deletion">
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
  );
}

export function PrivacyYourRightsSection() {
  return (
    <Section icon={<GavelIcon color="primary" />} title="8. Your Rights">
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
  );
}

export function PrivacyCookiesSection() {
  return (
    <Section icon={<StorageIcon color="primary" />} title="9. Cookies and Local Storage">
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
  );
}
