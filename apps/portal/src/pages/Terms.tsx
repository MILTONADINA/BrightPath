import ArrowBackIcon from "@mui/icons-material/ArrowBack";
import Box from "@mui/material/Box";
import Container from "@mui/material/Container";
import Typography from "@mui/material/Typography";
import Button from "@mui/material/Button";
import { Link } from "react-router-dom";
import {
  IntroductionSection,
  ServiceDescriptionSection,
  AccountTermsSection,
  AcceptableUseSection,
  PaymentTermsSection,
  DataOwnershipSection,
  ServiceAvailabilitySection,
} from "./TermsSections";
import {
  IntellectualPropertySection,
  LimitationOfLiabilitySection,
  IndemnificationSection,
  GoverningLawSection,
  TerminationSection,
  ChangesToTermsSection,
  ContactSection,
  TermsFooter,
} from "./TermsLegalSections";

const EFFECTIVE_DATE = "1 April 2026";
const LAST_UPDATED = "1 April 2026";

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
          <IntroductionSection />
          <ServiceDescriptionSection />
          <AccountTermsSection />
          <AcceptableUseSection />
          <PaymentTermsSection />
          <DataOwnershipSection />
          <ServiceAvailabilitySection />
          <IntellectualPropertySection />
          <LimitationOfLiabilitySection />
          <IndemnificationSection />
          <GoverningLawSection />
          <TerminationSection />
          <ChangesToTermsSection />
          <ContactSection />
          <TermsFooter />
        </Box>
      </Container>
    </Box>
  );
}
