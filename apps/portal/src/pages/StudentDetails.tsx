import { useParams, useNavigate, useSearchParams } from "react-router-dom";
import { useQuery, useInfiniteQuery } from "@tanstack/react-query";
import { flattenRecordPages, nextRecordPageParam } from "@/lib/api/students/record-page-model";
import ArrowBackIcon from "@mui/icons-material/ArrowBack";
import CreditCardIcon from "@mui/icons-material/CreditCard";
import DescriptionIcon from "@mui/icons-material/Description";
import PersonIcon from "@mui/icons-material/Person";
import SchoolIcon from "@mui/icons-material/School";
import { DashboardLayout } from "@/components/DashboardLayout";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Skeleton } from "@/components/ui/skeleton";
import { Badge } from "@/components/ui/badge";
import Box from "@mui/material/Box";
import { StudentRecognitionSection } from "@/components/recognition/StudentRecognitionSection";
import {
  fetchStudentById,
  fetchStudentGradesWithDetails,
  fetchStudentInvoices,
  fetchStudentCertificates,
  type GradeWithFullDetails,
  type StudentInvoice,
} from "@/lib/api/students";

function Field({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <Box>
      <Box component="dt" sx={{ fontSize: "0.75rem", color: "text.secondary", textTransform: "uppercase", letterSpacing: 0.4 }}>
        {label}
      </Box>
      <Box component="dd" sx={{ fontSize: "0.875rem", fontWeight: 500, m: 0, mt: 0.5 }}>
        {value ?? "—"}
      </Box>
    </Box>
  );
}

function PanelState({ loading, error, empty, emptyText, children }: {
  loading: boolean;
  error: unknown;
  empty: boolean;
  emptyText: string;
  children: React.ReactNode;
}) {
  if (loading) {
    return (
      <Box sx={{ display: "flex", flexDirection: "column", gap: 1.5 }}>
        <Skeleton sx={{ height: 20, width: "60%" }} />
        <Skeleton sx={{ height: 20, width: "80%" }} />
        <Skeleton sx={{ height: 20, width: "40%" }} />
      </Box>
    );
  }
  if (error) {
    return (
      <Box sx={{ color: "error.main", fontSize: "0.875rem" }}>
        Failed to load. {(error as Error)?.message || "Please try again."}
      </Box>
    );
  }
  if (empty) {
    return <Box sx={{ fontSize: "0.875rem", color: "text.secondary" }}>{emptyText}</Box>;
  }
  return <>{children}</>;
}

const VALID_TABS = ["overview", "academics", "finance", "documents"] as const;

export default function StudentDetails() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const requestedTab = searchParams.get("tab") ?? "";
  const activeTab = (VALID_TABS as readonly string[]).includes(requestedTab) ? requestedTab : "overview";

  const studentQuery = useQuery({
    queryKey: ["student-details", id],
    queryFn: () => fetchStudentById(id!),
    enabled: !!id,
  });

  const gradesQuery = useQuery({
    queryKey: ["student-details-grades", id],
    queryFn: () => fetchStudentGradesWithDetails(id!),
    enabled: !!id,
  });

  const invoicesQuery = useQuery({
    queryKey: ["student-details-invoices", id],
    queryFn: () => fetchStudentInvoices(id!),
    enabled: !!id,
  });

  const documentsQuery = useInfiniteQuery({
    queryKey: ["student-details-documents", id],
    queryFn: ({ pageParam }) => fetchStudentCertificates(id!, pageParam),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: nextRecordPageParam,
    enabled: !!id,
  });

  const student = studentQuery.data;
  const grades = (gradesQuery.data ?? []) as GradeWithFullDetails[];
  const invoices = (invoicesQuery.data ?? []) as StudentInvoice[];
  const documents = flattenRecordPages(documentsQuery.data) as Array<{ id: string; name?: string; title?: string; issued_date?: string }>;

  const fullName = student
    ? [student.first_name, student.middle_name, student.last_name].filter(Boolean).join(" ")
    : "";

  return (
    <DashboardLayout>
      <Box sx={{ display: "flex", flexDirection: "column", gap: 3 }}>
        <Box sx={{ display: "flex", alignItems: "center", gap: 2 }}>
          <Button variant="ghost" size="icon" onClick={() => void navigate(-1)} aria-label="Back">
            <ArrowBackIcon sx={{ height: 16, width: 16 }} />
          </Button>
          <div>
            <Box component="h1" sx={{ fontSize: "1.875rem", fontWeight: 700 }}>
              {studentQuery.isLoading ? "Loading…" : fullName || "Student Details"}
            </Box>
            <Box component="p" sx={{ color: "text.secondary" }}>
              {student?.admission_number ? `Admission #${student.admission_number}` : `ID: ${id}`}
            </Box>
          </div>
        </Box>

        {studentQuery.isError && (
          <Card>
            <CardContent sx={{ p: 4, textAlign: "center", color: "error.main" }}>
              Could not load this student. {(studentQuery.error as Error)?.message || "They may not exist or you may not have access."}
              <Box sx={{ mt: 2 }}>
                <Button variant="outline" onClick={() => void studentQuery.refetch()}>Retry</Button>
              </Box>
            </CardContent>
          </Card>
        )}

        {!studentQuery.isError && (
        <Tabs
          value={activeTab}
          onValueChange={(v) => setSearchParams(v === "overview" ? {} : { tab: v }, { replace: true })}
          sx={{ display: "flex", flexDirection: "column", gap: 2 }}
        >
          <TabsList>
            <TabsTrigger value="overview">
              <PersonIcon sx={{ mr: 1, height: 16, width: 16 }} />
              Overview
            </TabsTrigger>
            <TabsTrigger value="academics">
              <SchoolIcon sx={{ mr: 1, height: 16, width: 16 }} />
              Academics
            </TabsTrigger>
            <TabsTrigger value="finance">
              <CreditCardIcon sx={{ mr: 1, height: 16, width: 16 }} />
              Finance
            </TabsTrigger>
            <TabsTrigger value="documents">
              <DescriptionIcon sx={{ mr: 1, height: 16, width: 16 }} />
              Documents
            </TabsTrigger>
          </TabsList>

          <TabsContent value="overview">
            <Card>
              <CardHeader>
                <CardTitle>Personal Information</CardTitle>
                <CardDescription>Student bio-data and enrollment details</CardDescription>
              </CardHeader>
              <CardContent>
                <PanelState loading={studentQuery.isLoading} error={studentQuery.error} empty={!student} emptyText="No profile found.">
                  <Box component="dl" sx={{ display: "grid", gap: 2.5, gridTemplateColumns: { xs: "1fr 1fr", md: "repeat(3, 1fr)" }, m: 0 }}>
                    <Field label="Full Name" value={fullName} />
                    <Field label="Admission No." value={student?.admission_number} />
                    <Field label="Status" value={student?.current_status && <Badge>{student.current_status}</Badge>} />
                    <Field label="Gender" value={student?.gender} />
                    <Field label="Date of Birth" value={student?.date_of_birth} />
                    <Field label="Nationality" value={student?.nationality} />
                    <Field label="National ID" value={student?.national_id} />
                    <Field label="Enrollment Date" value={student?.enrollment_date} />
                    <Field label="Special Needs" value={student?.special_needs} />
                  </Box>
                </PanelState>
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="academics">
            <Card>
              <CardHeader>
                <CardTitle>Academic Records</CardTitle>
                <CardDescription>Published grades and assessments</CardDescription>
              </CardHeader>
              <CardContent>
                <PanelState loading={gradesQuery.isLoading} error={gradesQuery.error} empty={grades.length === 0} emptyText="No grade records found for this student.">
                  <Box sx={{ display: "flex", flexDirection: "column", gap: 1 }}>
                    {grades.map((g) => (
                      <Box key={g.id} sx={{ display: "flex", justifyContent: "space-between", alignItems: "center", py: 1, borderBottom: 1, borderColor: "divider" }}>
                        <Box>
                          <Box sx={{ fontWeight: 500, fontSize: "0.875rem" }}>{g.subjects?.name ?? "Subject"}</Box>
                          <Box sx={{ fontSize: "0.75rem", color: "text.secondary" }}>
                            {g.assessments?.name ?? "Assessment"}{g.assessments?.terms?.name ? ` · ${g.assessments.terms.name}` : ""}
                          </Box>
                        </Box>
                        <Box sx={{ textAlign: "right" }}>
                          <Box sx={{ fontWeight: 700 }}>{g.marks_obtained}{g.assessments?.max_marks ? `/${g.assessments.max_marks}` : ""}</Box>
                          {/* letter_grade is the real column name on `grades`; the badge was
                              guarded on a non-existent `grade` field, so it never appeared. */}
                          {g.letter_grade && <Badge variant="outline">{g.letter_grade}</Badge>}
                        </Box>
                      </Box>
                    ))}
                  </Box>
                </PanelState>
              </CardContent>
            </Card>
            {/* Feature 63 US-63.3: staff view of audience-filtered, correctable recognition. */}
            <Card sx={{ mt: 2 }}><CardContent><StudentRecognitionSection studentId={id} /></CardContent></Card>
          </TabsContent>

          <TabsContent value="finance">
            <Card>
              <CardHeader>
                <CardTitle>Financial History</CardTitle>
                <CardDescription>Invoices and outstanding balances</CardDescription>
              </CardHeader>
              <CardContent>
                <PanelState loading={invoicesQuery.isLoading} error={invoicesQuery.error} empty={invoices.length === 0} emptyText="No invoices found for this student.">
                  <Box sx={{ display: "flex", flexDirection: "column", gap: 1 }}>
                    {invoices.map((inv) => (
                      <Box key={inv.id} sx={{ display: "flex", justifyContent: "space-between", alignItems: "center", py: 1, borderBottom: 1, borderColor: "divider" }}>
                        <Box>
                          <Box sx={{ fontWeight: 500, fontSize: "0.875rem" }}>{inv.invoice_number}</Box>
                          <Box sx={{ fontSize: "0.75rem", color: "text.secondary" }}>{inv.description || inv.terms?.name || ""} · Due {inv.due_date}</Box>
                        </Box>
                        <Box sx={{ textAlign: "right" }}>
                          <Box sx={{ fontWeight: 700 }}>{inv.paid_amount ?? 0} / {inv.total_amount}</Box>
                          <Badge variant={inv.status === "paid" ? "default" : "secondary"}>{inv.status}</Badge>
                        </Box>
                      </Box>
                    ))}
                  </Box>
                </PanelState>
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="documents">
            <Card>
              <CardHeader>
                <CardTitle>Documents &amp; Certificates</CardTitle>
                <CardDescription>Certificates and issued documents on record</CardDescription>
              </CardHeader>
              <CardContent>
                <PanelState loading={documentsQuery.isLoading} error={documentsQuery.error} empty={documents.length === 0} emptyText="No documents on record for this student.">
                  <Box sx={{ display: "flex", flexDirection: "column", gap: 1 }}>
                    {documents.map((doc) => (
                      <Box key={doc.id} sx={{ display: "flex", justifyContent: "space-between", py: 1, borderBottom: 1, borderColor: "divider", fontSize: "0.875rem" }}>
                        <Box sx={{ fontWeight: 500 }}>{doc.title || doc.name || "Document"}</Box>
                        <Box sx={{ color: "text.secondary" }}>{doc.issued_date || ""}</Box>
                      </Box>
                    ))}
                  </Box>
                  {documentsQuery.hasNextPage && (
                    <Button variant="outline" disabled={documentsQuery.isFetchingNextPage} onClick={() => void documentsQuery.fetchNextPage()}>
                      {documentsQuery.isFetchingNextPage ? "Loading…" : "Load more documents"}
                    </Button>
                  )}
                </PanelState>
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>
        )}
      </Box>
    </DashboardLayout>
  );
}
