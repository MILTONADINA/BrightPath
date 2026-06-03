import ArrowBackIcon from "@mui/icons-material/ArrowBack";
import ContactMailIcon from "@mui/icons-material/ContactMail";
import Box from "@mui/material/Box";
import Container from "@mui/material/Container";
import Typography from "@mui/material/Typography";
import Paper from "@mui/material/Paper";
import Divider from "@mui/material/Divider";
import Button from "@mui/material/Button";
import { Link } from "react-router-dom";
import { Section } from "./PrivacyDataSections";
import {
  PrivacyDataCollectionSection,
  PrivacyDataProcessingSection,
  PrivacyDataStorageSection,
  PrivacyThirdPartySection,
} from "./PrivacyDataSections";
import {
  PrivacyChildrenSection,
  PrivacyAfricanComplianceSection,
  PrivacyRetentionSection,
  PrivacyYourRightsSection,
  PrivacyCookiesSection,
} from "./PrivacyRightsSections";

const EFFECTIVE_DATE = "1 April 2026";
const LAST_UPDATED = "1 April 2026";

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

          <Paper variant="outlined" sx={{ p: { xs: 3, md: 4 } }}>
            <PrivacyDataCollectionSection />
          </Paper>

          <Paper variant="outlined" sx={{ p: { xs: 3, md: 4 } }}>
            <PrivacyDataProcessingSection />
          </Paper>

          <Paper variant="outlined" sx={{ p: { xs: 3, md: 4 } }}>
            <PrivacyDataStorageSection />
          </Paper>

          <Paper variant="outlined" sx={{ p: { xs: 3, md: 4 } }}>
            <PrivacyThirdPartySection />
          </Paper>

          <Paper variant="outlined" sx={{ p: { xs: 3, md: 4 } }}>
            <PrivacyChildrenSection />
          </Paper>

          <Paper variant="outlined" sx={{ p: { xs: 3, md: 4 } }}>
            <PrivacyAfricanComplianceSection />
          </Paper>

          <Paper variant="outlined" sx={{ p: { xs: 3, md: 4 } }}>
            <PrivacyRetentionSection />
          </Paper>

          <Paper variant="outlined" sx={{ p: { xs: 3, md: 4 } }}>
            <PrivacyYourRightsSection />
          </Paper>

          <Paper variant="outlined" sx={{ p: { xs: 3, md: 4 } }}>
            <PrivacyCookiesSection />
          </Paper>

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
          <Paper variant="outlined" sx={{ p: { xs: 3, md: 4 } }}>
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
          </Paper>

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
