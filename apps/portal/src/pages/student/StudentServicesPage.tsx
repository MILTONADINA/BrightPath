/**
 * Student Services Page
 * View student certificates, achievements, and counseling sessions
 */

import EmojiEventsIcon from "@mui/icons-material/EmojiEvents";
import { ErrorState } from "@/components/shared/ErrorState";
import CardMembershipIcon from "@mui/icons-material/CardMembership";
import PsychologyIcon from "@mui/icons-material/Psychology";

import CircularProgress from "@mui/material/CircularProgress";
import { PageHeader } from "@/components/shared/PageHeader";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useStudentCertificates, useStudentAchievements, useCounselingSessions } from "@/hooks/useStudentServices";
import { flattenRecordPages } from "@/lib/api/students/record-page-model";
import { Button } from "@/components/ui/button";
import Box from "@mui/material/Box";
import { formatDbDate } from "@/lib/db-calendar-date";

interface Certificate { id: string; certificate_type?: string; issue_date?: string; student?: { first_name?: string; last_name?: string } }
interface Achievement { id: string; title?: string; category?: string; achievement_date?: string; student?: { first_name?: string; last_name?: string } }
interface CounselingSession { id: string; session_type?: string; session_date?: string; status?: string; student?: { first_name?: string; last_name?: string } }

export default function StudentServicesPage() {
  const certificatesQ = useStudentCertificates();
  const achievementsQ = useStudentAchievements();
  const { data: sessions, isLoading: sessionsLoading, error: sessionsError } = useCounselingSessions();
  const certificatesLoading = certificatesQ.isLoading;
  const certificatesError = certificatesQ.error;
  const achievementsLoading = achievementsQ.isLoading;
  const achievementsError = achievementsQ.error;

  const isLoading = certificatesLoading || achievementsLoading || sessionsLoading;

  if (isLoading) {
    return <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: '400px' }}><CircularProgress size={32} sx={{ color: 'primary.main' }} /></Box>;
  }


  // Error state
  const error = certificatesError || achievementsError || sessionsError;
  if (error) {
    return (
      <ErrorState
        error={error}
        title="Failed to load"
        message="Please try again or contact support."
      />
    );
  }
  const typedCerts = flattenRecordPages(certificatesQ.data) as Certificate[];
  const typedAch = flattenRecordPages(achievementsQ.data) as Achievement[];
  const certificatesTotal = certificatesQ.data?.pages[0]?.meta.total ?? typedCerts.length;
  const achievementsTotal = achievementsQ.data?.pages[0]?.meta.total ?? typedAch.length;
  const typedSess = (sessions || []) as CounselingSession[];

  const statusColors: Record<string, "default" | "secondary" | "destructive" | "outline" | "success" | "warning"> = { scheduled: "secondary", completed: "success", cancelled: "destructive" };

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
      <PageHeader title="Student Services" description="Certificates, achievements, and counseling" />

      <Box sx={{ gridTemplateColumns: { md: 'repeat(3, 1fr)' } ,  display: 'grid', gap: 2 }}>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Certificates</CardTitle>
            <CardMembershipIcon sx={{ height: 16, width: 16, color: 'primary.main' }} />
          </CardHeader>
          <CardContent><Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>{typedCerts.length}</Box></CardContent>
        </Card>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Achievements</CardTitle>
            <EmojiEventsIcon sx={{ height: 16, width: 16, color: 'warning.main' }} />
          </CardHeader>
          <CardContent><Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'yellow.600' }}>{typedAch.length}</Box></CardContent>
        </Card>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Counseling Sessions</CardTitle>
            <PsychologyIcon sx={{ height: 16, width: 16, color: 'secondary.main' }} />
          </CardHeader>
          <CardContent><Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'purple.600' }}>{typedSess.length}</Box></CardContent>
        </Card>
      </Box>

      <Tabs defaultValue="certificates" sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
        <TabsList><TabsTrigger value="certificates">Certificates</TabsTrigger><TabsTrigger value="achievements">Achievements</TabsTrigger><TabsTrigger value="counseling">Counseling</TabsTrigger></TabsList>

        <TabsContent value="certificates">
          <Card>
            <CardHeader><CardTitle>Certificates</CardTitle><CardDescription>{certificatesTotal} certificates</CardDescription></CardHeader>
            <CardContent>
              {typedCerts.length > 0 ? (
                <Table>
                  <TableHeader><TableRow><TableHead>Student</TableHead><TableHead>Type</TableHead><TableHead>Issue Date</TableHead></TableRow></TableHeader>
                  <TableBody>
                    {typedCerts.map((c) => (
                      <TableRow key={c.id}>
                        <TableCell sx={{ fontWeight: 500 }}>{c.student?.first_name} {c.student?.last_name}</TableCell>
                        <TableCell>{c.certificate_type || "-"}</TableCell>
                        <TableCell>{c.issue_date ? formatDbDate(c.issue_date, "MMM d, yyyy") : "-"}</TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              ) : (<Box sx={{ textAlign: 'center', py: 6, color: 'text.secondary' }}><CardMembershipIcon sx={{ height: 48, width: 48, mx: 'auto', mb: 2, opacity: 0.2 }} /><p>No certificates</p></Box>)}
            {certificatesQ.hasNextPage && (
              <Button variant="outline" disabled={certificatesQ.isFetchingNextPage} onClick={() => void certificatesQ.fetchNextPage()}>
                {certificatesQ.isFetchingNextPage ? "Loading…" : "Load more certificates"}
              </Button>
            )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="achievements">
          <Card>
            <CardHeader><CardTitle>Achievements</CardTitle><CardDescription>{achievementsTotal} achievements</CardDescription></CardHeader>
            <CardContent>
              {typedAch.length > 0 ? (
                <Table>
                  <TableHeader><TableRow><TableHead>Student</TableHead><TableHead>Title</TableHead><TableHead>Category</TableHead><TableHead>Date</TableHead></TableRow></TableHeader>
                  <TableBody>
                    {typedAch.map((a) => (
                      <TableRow key={a.id}>
                        <TableCell sx={{ fontWeight: 500 }}>{a.student?.first_name} {a.student?.last_name}</TableCell>
                        <TableCell>{a.title || "-"}</TableCell>
                        <TableCell><Badge>{a.category || "-"}</Badge></TableCell>
                        <TableCell>{a.achievement_date ? formatDbDate(a.achievement_date, "MMM d, yyyy") : "-"}</TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              ) : (<Box sx={{ textAlign: 'center', py: 6, color: 'text.secondary' }}><EmojiEventsIcon sx={{ height: 48, width: 48, mx: 'auto', mb: 2, opacity: 0.2 }} /><p>No achievements</p></Box>)}
            {achievementsQ.hasNextPage && (
              <Button variant="outline" disabled={achievementsQ.isFetchingNextPage} onClick={() => void achievementsQ.fetchNextPage()}>
                {achievementsQ.isFetchingNextPage ? "Loading…" : "Load more achievements"}
              </Button>
            )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="counseling">
          <Card>
            <CardHeader><CardTitle>Counseling Sessions</CardTitle><CardDescription>{typedSess.length} sessions</CardDescription></CardHeader>
            <CardContent>
              {typedSess.length > 0 ? (
                <Table>
                  <TableHeader><TableRow><TableHead>Student</TableHead><TableHead>Type</TableHead><TableHead>Date</TableHead><TableHead sx={{ textAlign: 'center' }}>Status</TableHead></TableRow></TableHeader>
                  <TableBody>
                    {typedSess.slice(0, 15).map((s) => (
                      <TableRow key={s.id}>
                        <TableCell sx={{ fontWeight: 500 }}>{s.student?.first_name} {s.student?.last_name}</TableCell>
                        <TableCell>{s.session_type || "-"}</TableCell>
                        <TableCell>{s.session_date ? formatDbDate(s.session_date, "MMM d, yyyy") : "-"}</TableCell>
                        <TableCell sx={{ textAlign: 'center' }}><Badge variant={statusColors[s.status || ""] || "outline"}>{s.status || "-"}</Badge></TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              ) : (<Box sx={{ textAlign: 'center', py: 6, color: 'text.secondary' }}><PsychologyIcon sx={{ height: 48, width: 48, mx: 'auto', mb: 2, opacity: 0.2 }} /><p>No sessions</p></Box>)}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </Box>
  );
}
