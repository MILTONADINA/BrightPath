import { useState } from "react";
import CheckIcon from "@mui/icons-material/Check";
import DescriptionIcon from "@mui/icons-material/Description";
import DownloadIcon from "@mui/icons-material/Download";
import ErrorIcon from "@mui/icons-material/Error";
import PeopleIcon from "@mui/icons-material/People";
import SecurityIcon from "@mui/icons-material/Security";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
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
import { Separator } from "@/components/ui/separator";
import { format } from "date-fns";
import { toast } from "sonner";

interface ConsentRecord {
  id: string;
  student_id: string;
  parent_id: string;
  consent_type: string;
  granted: boolean;
  granted_at?: string;
  revoked_at?: string;
  ip_address?: string;
  document_version: string;
  student?: { first_name: string; last_name: string };
}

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
  const { profile } = useAuth();
  const queryClient = useQueryClient();
  const [selectedStudent, setSelectedStudent] = useState<string | null>(null);
  const [showConsentDialog, setShowConsentDialog] = useState(false);

  // Fetch parent's students
  const { data: students } = useQuery({
    queryKey: ["parent-students", profile?.id],
    queryFn: async () => {
      if (!profile?.id) return [];
      const { data, error } = await supabase
        .from("parent_student_links")
        .select("student:students(id, first_name, last_name)")
        .eq("parent_id", profile.id);
      if (error) throw error;
      return data?.map((d) => d.student).filter(Boolean) || [];
    },
    enabled: !!profile?.id,
  });

  // Fetch consent records
  const { data: consents, isLoading } = useQuery({
    queryKey: ["consent-records", profile?.id],
    queryFn: async () => {
      if (!profile?.id) return [];
      const { data, error } = await supabase
        .from("parental_consents")
        .select("*, student:students(first_name, last_name)")
        .eq("parent_id", profile.id);
      if (error && error.code !== "42P01") throw error;
      return (data || []) as ConsentRecord[];
    },
    enabled: !!profile?.id,
  });

  // Grant consent mutation
  const grantConsent = useMutation({
    mutationFn: async (data: {
      student_id: string;
      consent_type: string;
      granted: boolean;
    }) => {
      const { error } = await supabase.from("parental_consents").upsert(
        {
          student_id: data.student_id,
          parent_id: profile?.id,
          tenant_id: profile?.tenant_id,
          consent_type: data.consent_type,
          granted: data.granted,
          granted_at: data.granted ? new Date().toISOString() : null,
          revoked_at: !data.granted ? new Date().toISOString() : null,
          document_version: "1.0",
        },
        { onConflict: "student_id,parent_id,consent_type" }
      );
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["consent-records"] });
    },
  });

  // Bulk submit mutation
  const submitConsents = useMutation({
    mutationFn: async (
      consents: { student_id: string; consent_type: string; granted: boolean }[]
    ) => {
      for (const consent of consents) {
        await grantConsent.mutateAsync(consent);
      }
    },
    onSuccess: () => {
      toast.success("Consent preferences saved");
      setShowConsentDialog(false);
    },
    onError: (error: Error) => {
      toast.error(`Failed to save: ${error.message}`);
    },
  });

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
    <div className="container mx-auto py-6 space-y-6">
      <div>
        <h1 className="text-3xl font-bold">Parental Consent</h1>
        <p className="text-muted-foreground">
          Manage consent preferences for your children's data and activities
        </p>
      </div>

      <Alert>
        <SecurityIcon className="h-4 w-4" />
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
            <CardHeader className="flex flex-row items-center justify-between">
              <div>
                <CardTitle className="flex items-center gap-2">
                  <PeopleIcon className="h-5 w-5" />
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
              <div className="flex items-center gap-2">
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
              </div>
            </CardHeader>
            <CardContent>
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {CONSENT_TYPES.map((ct) => {
                  const status = getConsentStatus(student.id, ct.key);
                  return (
                    <div
                      key={ct.key}
                      className="flex items-center justify-between p-3 border rounded-lg"
                    >
                      <div className="flex items-center gap-2">
                        {status === null ? (
                          <ErrorIcon className="h-4 w-4 text-orange-500" />
                        ) : status ? (
                          <CheckIcon className="h-4 w-4 text-green-500" />
                        ) : (
                          <ErrorIcon className="h-4 w-4 text-red-500" />
                        )}
                        <span className="text-sm font-medium">{ct.title}</span>
                        {ct.required && (
                          <Badge variant="outline" className="text-xs">
                            Required
                          </Badge>
                        )}
                      </div>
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
                    </div>
                  );
                })}
              </div>
            </CardContent>
          </Card>
        );
      })}

      {/* Consent History */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <DescriptionIcon className="h-5 w-5" />
            Consent History
          </CardTitle>
          <CardDescription>Timeline of consent changes</CardDescription>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <div className="text-center py-4 text-muted-foreground">
              Loading...
            </div>
          ) : consents && consents.length > 0 ? (
            <div className="space-y-3">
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
                    <div
                      key={record.id}
                      className="flex items-center justify-between py-2 border-b last:border-0"
                    >
                      <div>
                        <span className="font-medium">
                          {record.student?.first_name}{" "}
                          {record.student?.last_name}
                        </span>
                        <span className="text-muted-foreground"> - </span>
                        <span>{type?.title}</span>
                      </div>
                      <div className="flex items-center gap-2">
                        <Badge
                          variant={record.granted ? "default" : "destructive"}
                        >
                          {record.granted ? "Granted" : "Revoked"}
                        </Badge>
                        <span className="text-sm text-muted-foreground">
                          {date && format(new Date(date), "MMM d, yyyy")}
                        </span>
                      </div>
                    </div>
                  );
                })}
            </div>
          ) : (
            <div className="text-center py-4 text-muted-foreground">
              No consent records yet
            </div>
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
        onSubmit={(consents) => submitConsents.mutate(consents)}
        isLoading={submitConsents.isPending}
      />
    </div>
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
  currentConsents: ConsentRecord[];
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
  };

  const requiredMissing = CONSENT_TYPES.filter(
    (ct) => ct.required && !consents[ct.key]
  );

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Consent Preferences for {studentName}</DialogTitle>
          <DialogDescription>
            Review and update consent preferences. Required items must be
            granted.
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-4 py-4 max-h-[60vh] overflow-auto">
          {CONSENT_TYPES.map((ct) => (
            <div
              key={ct.key}
              className="flex items-start space-x-3 p-3 border rounded-lg"
            >
              <Checkbox
                id={ct.key}
                checked={consents[ct.key] ?? false}
                onCheckedChange={(checked) =>
                  setConsents({ ...consents, [ct.key]: checked === true })
                }
              />
              <div className="flex-1">
                <Label htmlFor={ct.key} className="font-medium cursor-pointer">
                  {ct.title}
                  {ct.required && (
                    <Badge variant="destructive" className="ml-2 text-xs">
                      Required
                    </Badge>
                  )}
                </Label>
                <p className="text-sm text-muted-foreground mt-1">
                  {ct.description}
                </p>
              </div>
            </div>
          ))}
        </div>
        {requiredMissing.length > 0 && (
          <Alert variant="destructive">
            <ErrorIcon className="h-4 w-4" />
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
