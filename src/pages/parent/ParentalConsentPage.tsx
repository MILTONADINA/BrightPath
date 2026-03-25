import { useState } from "react";
import CheckIcon from "@mui/icons-material/Check";
import DescriptionIcon from "@mui/icons-material/Description";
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
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import Box from "@mui/material/Box";
import { format } from "date-fns";
import {
  useParentStudents,
  useConsentRecords,
  useSubmitConsents,
  type LinkedStudent,
  type ConsentRecordWithStudent,
} from "@/hooks/useParentalConsent";

interface ConsentType {
  key: string;
  title: string;
  description: string;
  required: boolean;
}

const CONSENT_TYPES: ConsentType[] = [
  {
    key: "data_processing",
    title: "Data Processing",
    description:
      "Allow the school to process your child's personal and academic data for educational purposes.",
    required: true,
  },
  {
    key: "photo_video",
    title: "Photo & Video",
    description:
      "Allow photos and videos of your child to be used in school publications, website, and social media.",
    required: false,
  },
  {
    key: "medical_emergency",
    title: "Medical Emergency",
    description:
      "Allow the school to seek emergency medical treatment for your child if needed.",
    required: true,
  },
  {
    key: "field_trips",
    title: "Field Trips",
    description:
      "Allow your child to participate in educational field trips and excursions.",
    required: false,
  },
  {
    key: "communication",
    title: "Communication Preferences",
    description:
      "Allow the school to send SMS, email, and WhatsApp messages about your child's progress.",
    required: false,
  },
  {
    key: "third_party_services",
    title: "Third-Party Services",
    description:
      "Allow use of third-party educational tools and platforms (e.g., learning apps).",
    required: false,
  },
];

export default function ParentalConsentPage() {
  const [selectedStudent, setSelectedStudent] = useState<string | null>(null);
  const [showConsentDialog, setShowConsentDialog] = useState(false);

  // Use hooks instead of direct Supabase calls
  const { data: students } = useParentStudents();
  const { data: consents, isLoading } = useConsentRecords();
  const submitConsentsMutation = useSubmitConsents();

  const getConsentStatus = (studentId: string, consentType: string) => {
    const record = consents?.find(
      (c) => c.student_id === studentId && c.consent_type === consentType
    );
    return record?.granted ?? null;
  };

  const getPendingConsents = (studentId: string) => {
    return CONSENT_TYPES.filter((ct) => {
      const status = getConsentStatus(studentId, ct.key);
      return status === null;
    });
  };

  return (
    <Box sx={{ maxWidth: 'lg', mx: 'auto', py: 3, display: 'flex', flexDirection: 'column', gap: 3 }}>
      <div>
        <Box component="h1" sx={{ fontSize: '1.875rem', fontWeight: 700 }}>Parental Consent</Box>
        <Box component="p" sx={{ color: 'text.secondary' }}>
          Manage consent preferences for your children's data and activities
        </Box>
      </div>

      <Alert>
        <SecurityIcon sx={{ height: 16, width: 16 }} />
        <AlertTitle>Your Privacy Matters</AlertTitle>
        <AlertDescription>
          We comply with data protection regulations. You can update your
          consent preferences at any time. Required consents must be granted for
          your child to use the platform.
        </AlertDescription>
      </Alert>

      {/* Students Overview */}
      {students?.map((student) => {
        const pending = getPendingConsents(student.id);
        const allGranted = CONSENT_TYPES.every(
          (ct) => getConsentStatus(student.id, ct.key) === true
        );

        return (
          <Card key={student.id}>
            <CardHeader sx={{ display: 'flex', flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
              <div>
                <CardTitle sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                  <PeopleIcon sx={{ height: 20, width: 20 }} />
                  {student.first_name} {student.last_name}
                </CardTitle>
                <CardDescription>
                  {pending.length > 0
                    ? `${pending.length} consent(s) pending`
                    : allGranted
                    ? "All consents granted"
                    : "Some consents declined"}
                </CardDescription>
              </div>
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                {pending.length > 0 && (
                  <Badge variant="destructive">{pending.length} Pending</Badge>
                )}
                <Button
                  onClick={() => {
                    setSelectedStudent(student.id);
                    setShowConsentDialog(true);
                  }}
                >
                  Manage Consents
                </Button>
              </Box>
            </CardHeader>
            <CardContent>
              <Box sx={{ display: 'grid', gap: 1.5, gridTemplateColumns: { sm: 'repeat(2, 1fr)', lg: 'repeat(3, 1fr)' } }}>
                {CONSENT_TYPES.map((ct) => {
                  const status = getConsentStatus(student.id, ct.key);
                  return (
                    <Box
                      key={ct.key}
                      sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', p: 1.5, border: 1, borderColor: 'divider', borderRadius: '8px' }}
                    >
                      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                        {status === null ? (
                          <ErrorIcon sx={{ height: 16, width: 16, color: 'warning.main' }} />
                        ) : status ? (
                          <CheckIcon sx={{ height: 16, width: 16, color: 'success.main' }} />
                        ) : (
                          <ErrorIcon sx={{ height: 16, width: 16, color: 'error.main' }} />
                        )}
                        <Box component="span" sx={{ fontSize: '0.875rem', fontWeight: 500 }}>{ct.title}</Box>
                        {ct.required && (
                          <Badge variant="outline" sx={{ fontSize: '0.75rem' }}>
                            Required
                          </Badge>
                        )}
                      </Box>
                      <Badge
                        variant={
                          status === null
                            ? "secondary"
                            : status
                            ? "default"
                            : "destructive"
                        }
                      >
                        {status === null
                          ? "Pending"
                          : status
                          ? "Granted"
                          : "Declined"}
                      </Badge>
                    </Box>
                  );
                })}
              </Box>
            </CardContent>
          </Card>
        );
      })}

      {/* Consent History */}
      <Card>
        <CardHeader>
          <CardTitle sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
            <DescriptionIcon sx={{ height: 20, width: 20 }} />
            Consent History
          </CardTitle>
          <CardDescription>Timeline of consent changes</CardDescription>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <Box sx={{ textAlign: 'center', py: 2, color: 'text.secondary' }}>
              Loading...
            </Box>
          ) : consents && consents.length > 0 ? (
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.5 }}>
              {consents
                .filter((c) => c.granted_at || c.revoked_at)
                .sort((a, b) => {
                  const dateA = new Date(
                    a.granted_at || a.revoked_at || 0
                  ).getTime();
                  const dateB = new Date(
                    b.granted_at || b.revoked_at || 0
                  ).getTime();
                  return dateB - dateA;
                })
                .slice(0, 10)
                .map((record) => {
                  const type = CONSENT_TYPES.find(
                    (ct) => ct.key === record.consent_type
                  );
                  const date = record.granted
                    ? record.granted_at
                    : record.revoked_at;
                  return (
                    <Box
                      key={record.id}
                      sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', py: 1, borderBottom: 1, borderColor: 'divider', '&:last-child': { borderBottom: 0 } }}
                    >
                      <div>
                        <Box component="span" sx={{ fontWeight: 500 }}>
                          {record.student?.first_name}{" "}
                          {record.student?.last_name}
                        </Box>
                        <Box component="span" sx={{ color: 'text.secondary' }}> - </Box>
                        <span>{type?.title}</span>
                      </div>
                      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                        <Badge
                          variant={record.granted ? "default" : "destructive"}
                        >
                          {record.granted ? "Granted" : "Revoked"}
                        </Badge>
                        <Box component="span" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>
                          {date && format(new Date(date), "MMM d, yyyy")}
                        </Box>
                      </Box>
                    </Box>
                  );
                })}
            </Box>
          ) : (
            <Box sx={{ textAlign: 'center', py: 2, color: 'text.secondary' }}>
              No consent records yet
            </Box>
          )}
        </CardContent>
      </Card>

      {/* Consent Dialog */}
      <ConsentDialog
        open={showConsentDialog}
        onOpenChange={setShowConsentDialog}
        studentId={selectedStudent}
        studentName={
          students?.find((s) => s.id === selectedStudent)?.first_name || ""
        }
        currentConsents={consents || []}
        onSubmit={(consents) => submitConsentsMutation.mutate(consents)}
        isLoading={submitConsentsMutation.isPending}
      />
    </Box>
  );
}

function ConsentDialog({
  open,
  onOpenChange,
  studentId,
  studentName,
  currentConsents,
  onSubmit,
  isLoading,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  studentId: string | null;
  studentName: string;
  currentConsents: ConsentRecordWithStudent[];
  onSubmit: (
    consents: { student_id: string; consent_type: string; granted: boolean }[]
  ) => void;
  isLoading: boolean;
}) {
  const [consents, setConsents] = useState<Record<string, boolean>>({});

  // Initialize consents when dialog opens
  useState(() => {
    if (open && studentId) {
      const initial: Record<string, boolean> = {};
      CONSENT_TYPES.forEach((ct) => {
        const existing = currentConsents.find(
          (c) => c.student_id === studentId && c.consent_type === ct.key
        );
        initial[ct.key] = existing?.granted ?? false;
      });
      setConsents(initial);
    }
  });

  const handleSubmit = () => {
    if (!studentId) return;
    const data = CONSENT_TYPES.map((ct) => ({
      student_id: studentId,
      consent_type: ct.key,
      granted: consents[ct.key] ?? false,
    }));
    onSubmit(data);
    onOpenChange(false);
  };

  const requiredMissing = CONSENT_TYPES.filter(
    (ct) => ct.required && !consents[ct.key]
  );

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent sx={{ maxWidth: { sm: 'lg' } }}>
        <DialogHeader>
          <DialogTitle>Consent Preferences for {studentName}</DialogTitle>
          <DialogDescription>
            Review and update consent preferences. Required items must be
            granted.
          </DialogDescription>
        </DialogHeader>
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2, py: 2, maxHeight: '60vh', overflow: 'auto' }}>
          {CONSENT_TYPES.map((ct) => (
            <Box
              key={ct.key}
              sx={{ display: 'flex', alignItems: 'flex-start', gap: 1.5, p: 1.5, border: 1, borderColor: 'divider', borderRadius: '8px' }}
            >
              <Checkbox
                id={ct.key}
                checked={consents[ct.key] ?? false}
                onCheckedChange={(checked) =>
                  setConsents({ ...consents, [ct.key]: checked === true })
                }
              />
              <Box sx={{ flex: 1 }}>
                <Label htmlFor={ct.key} sx={{ fontWeight: 500, cursor: 'pointer' }}>
                  {ct.title}
                  {ct.required && (
                    <Badge variant="destructive" sx={{ ml: 1, fontSize: '0.75rem' }}>
                      Required
                    </Badge>
                  )}
                </Label>
                <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary', mt: 0.5 }}>
                  {ct.description}
                </Box>
              </Box>
            </Box>
          ))}
        </Box>
        {requiredMissing.length > 0 && (
          <Alert variant="destructive">
            <ErrorIcon sx={{ height: 16, width: 16 }} />
            <AlertDescription>
              Required consents must be granted:{" "}
              {requiredMissing.map((c) => c.title).join(", ")}
            </AlertDescription>
          </Alert>
        )}
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button
            onClick={handleSubmit}
            disabled={isLoading || requiredMissing.length > 0}
          >
            {isLoading ? "Saving..." : "Save Preferences"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
