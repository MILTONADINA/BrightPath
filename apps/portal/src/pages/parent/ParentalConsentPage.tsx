import { useState } from "react";
import CheckIcon from "@mui/icons-material/Check";
import ErrorIcon from "@mui/icons-material/Error";
import PeopleIcon from "@mui/icons-material/People";
import SecurityIcon from "@mui/icons-material/Security";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import Box from "@mui/material/Box";
import CircularProgress from "@mui/material/CircularProgress";
import { ErrorState } from "@/components/shared/ErrorState";
import {
  useParentStudents,
  useConsentRecords,
  useSubmitConsents,
} from "@/hooks/useParentalConsent";
import { ConsentHistoryCard } from "./ConsentHistoryCard";
import { ConsentDialog } from "./ConsentDialog";
import { ReportCardDeliveryConsent } from "./ReportCardDeliveryConsent";
import { REPORT_CARD_CONSENT_TYPE } from "./reportCardConsentType";

const CONSENT_TYPES = [
  { key: "data_processing", title: "Data Processing", description: "Allow the school to process your child's personal and academic data for educational purposes.", required: true },
  { key: "photo_video", title: "Photo & Video", description: "Allow photos and videos of your child to be used in school publications, website, and social media.", required: false },
  { key: "medical_emergency", title: "Medical Emergency", description: "Allow the school to seek emergency medical treatment for your child if needed.", required: true },
  { key: "field_trips", title: "Field Trips", description: "Allow your child to participate in educational field trips and excursions.", required: false },
  { key: "communication", title: "Communication Preferences", description: "Allow the school to send SMS, email, and WhatsApp messages about your child's progress.", required: false },
  { key: "third_party_services", title: "Third-Party Services", description: "Allow use of third-party educational tools and platforms (e.g., learning apps).", required: false },
];

export default function ParentalConsentPage() {
  const [selectedStudent, setSelectedStudent] = useState<string | null>(null);
  const [showConsentDialog, setShowConsentDialog] = useState(false);

  const { data: students, isLoading: studentsLoading, error: studentsError, refetch: refetchStudents } = useParentStudents();
  const { data: consents, isLoading, error: consentsError, refetch: refetchConsents } = useConsentRecords();
  const submitConsentsMutation = useSubmitConsents();

  const getConsentStatus = (studentId: string, consentType: string) => {
    const record = consents?.find((c) => c.student_id === studentId && c.consent_type === consentType);
    return record?.granted ?? null;
  };

  const getPendingConsents = (studentId: string) => {
    return CONSENT_TYPES.filter((ct) => getConsentStatus(studentId, ct.key) === null);
  };

  if (studentsLoading || isLoading) return <Box sx={{ py: 8, textAlign: "center" }}><CircularProgress size={32} /></Box>;
  // INV-TRUTH-001: failed student/consent reads are not zero children or six
  // "Pending" legal-consent facts, and the consent form must stay unavailable.
  const readError = studentsError ?? consentsError;
  if (readError) return <ErrorState error={readError} retry={() => { void Promise.all([refetchStudents(), refetchConsents()]); }} />;

  return (
    <Box sx={{ maxWidth: 'lg', mx: 'auto', py: 3, display: 'flex', flexDirection: 'column', gap: 3 }}>
      <div>
        <Box component="h1" sx={{ fontSize: '1.875rem', fontWeight: 700 }}>Parental Consent</Box>
        <Box component="p" sx={{ color: 'text.secondary' }}>Manage consent preferences for your children's data and activities</Box>
      </div>

      <Alert>
        <SecurityIcon sx={{ height: 16, width: 16 }} />
        <AlertTitle>Your Privacy Matters</AlertTitle>
        <AlertDescription>
          We comply with data protection regulations. You can update your consent preferences at any time. Required consents must be granted for your child to use the platform.
        </AlertDescription>
      </Alert>

      {students?.map((student) => {
        const pending = getPendingConsents(student.id);
        const allGranted = CONSENT_TYPES.every((ct) => getConsentStatus(student.id, ct.key) === true);

        return (
          <Card key={student.id}>
            <CardHeader sx={{ display: 'flex', flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
              <div>
                <CardTitle sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                  <PeopleIcon sx={{ height: 20, width: 20 }} />
                  {student.first_name} {student.last_name}
                </CardTitle>
                <CardDescription>
                  {pending.length > 0 ? `${pending.length} consent(s) pending` : allGranted ? "All consents granted" : "Some consents declined"}
                </CardDescription>
              </div>
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                {pending.length > 0 && <Badge variant="destructive">{pending.length} Pending</Badge>}
                <Button onClick={() => { setSelectedStudent(student.id); setShowConsentDialog(true); }}>Manage Consents</Button>
              </Box>
            </CardHeader>
            <CardContent>
              <Box sx={{ display: 'grid', gap: 1.5, gridTemplateColumns: { sm: 'repeat(2, 1fr)', lg: 'repeat(3, 1fr)' } }}>
                {CONSENT_TYPES.map((ct) => {
                  const status = getConsentStatus(student.id, ct.key);
                  return (
                    <Box key={ct.key} sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', p: 1.5, border: 1, borderColor: 'divider', borderRadius: '8px' }}>
                      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                        {status === null ? <ErrorIcon sx={{ height: 16, width: 16, color: 'warning.main' }} /> : status ? <CheckIcon sx={{ height: 16, width: 16, color: 'success.main' }} /> : <ErrorIcon sx={{ height: 16, width: 16, color: 'error.main' }} />}
                        <Box component="span" sx={{ fontSize: '0.875rem', fontWeight: 500 }}>{ct.title}</Box>
                        {ct.required && <Badge variant="outline" sx={{ fontSize: '0.75rem' }}>Required</Badge>}
                      </Box>
                      <Badge variant={status === null ? "secondary" : status ? "default" : "destructive"}>
                        {status === null ? "Pending" : status ? "Granted" : "Declined"}
                      </Badge>
                    </Box>
                  );
                })}
              </Box>
              <ReportCardDeliveryConsent student={student} consents={consents ?? []} />
            </CardContent>
          </Card>
        );
      })}

      <ConsentHistoryCard consents={consents} isLoading={isLoading} consentTypes={[...CONSENT_TYPES, REPORT_CARD_CONSENT_TYPE]} />

      <ConsentDialog
        open={showConsentDialog}
        onOpenChange={setShowConsentDialog}
        studentId={selectedStudent}
        studentName={students?.find((s) => s.id === selectedStudent)?.first_name || ""}
        currentConsents={consents || []}
        consentTypes={CONSENT_TYPES}
        onSubmit={(consents) => submitConsentsMutation.mutateAsync(consents)}
        isLoading={submitConsentsMutation.isPending}
      />
    </Box>
  );
}
