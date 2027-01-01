/**
 * Feature 31 AC-31.8-7: report card delivery is its own answer, per child. It
 * is never pre-selected: no answer reads as not given. Withdrawing writes the
 * same consent as not granted, which the release reads at the moment it runs.
 */
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Chip from "@mui/material/Chip";
import Typography from "@mui/material/Typography";
import {
  useGrantConsent,
  type ConsentRecordWithStudent,
  type LinkedStudent,
} from "@/hooks/useParentalConsent";
import { REPORT_CARD_CONSENT_TYPE } from "./reportCardConsentType";

interface Props {
  student: LinkedStudent;
  consents: ConsentRecordWithStudent[];
}

/** One child's answer, shown inside that child's card. */
export function ReportCardDeliveryConsent({ student, consents }: Props) {
  const save = useGrantConsent();
  const given = consents.some(
    (c) =>
      c.student_id === student.id &&
      c.consent_type === REPORT_CARD_CONSENT_TYPE.key &&
      c.granted,
  );

  return (
    <Box
      role="group"
      aria-label={`${REPORT_CARD_CONSENT_TYPE.title} for ${student.first_name} ${student.last_name}`}
      sx={{ mt: 1.5, p: 1.5, border: 1, borderColor: "divider", borderRadius: "8px", display: "flex", alignItems: "center", gap: 2, flexWrap: "wrap" }}
    >
      <Box sx={{ flex: 1, minWidth: 240 }}>
        <Typography variant="subtitle2" component="h3">
          {REPORT_CARD_CONSENT_TYPE.title}
        </Typography>
        <Typography variant="body2" color="text.secondary">
          {REPORT_CARD_CONSENT_TYPE.description}
        </Typography>
      </Box>
      <Chip size="small" label={given ? "Given" : "Not given"} color={given ? "success" : "default"} />
      <Button
        variant="outlined"
        disabled={save.isPending}
        onClick={() =>
          save.mutate({
            studentId: student.id,
            consentType: REPORT_CARD_CONSENT_TYPE.key,
            granted: !given,
          })
        }
      >
        {given ? "Withdraw consent" : "Give consent"}
      </Button>
    </Box>
  );
}
