/**
 * Student Services Page
 * View student certificates, achievements, and counseling sessions
 */

import EmojiEventsIcon from "@mui/icons-material/EmojiEvents";
import { ErrorState } from "@/components/shared/ErrorState";
import CardMembershipIcon from "@mui/icons-material/CardMembership";
import PsychologyIcon from "@mui/icons-material/Psychology";
import PeopleIcon from "@mui/icons-material/People";
import CircularProgress from "@mui/material/CircularProgress";
import { PageHeader } from "@/components/shared/PageHeader";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useStudentCertificates, useStudentAchievements, useCounselingSessions } from "@/hooks/useStudentServices";
import { format } from "date-fns";
import { useTranslation } from "react-i18next";

interface Certificate { id: string; certificate_type?: string; issue_date?: string; student?: { first_name?: string; last_name?: string } }
interface Achievement { id: string; title?: string; category?: string; achievement_date?: string; student?: { first_name?: string; last_name?: string } }
interface CounselingSession { id: string; session_type?: string; session_date?: string; status?: string; student?: { first_name?: string; last_name?: string } }

export default function StudentServicesPage() {
  const { t } = useTranslation('pages');
  const { data: certificates, isLoading: certificatesLoading, error: certificatesError } = useStudentCertificates();
  const { data: achievements, isLoading: achievementsLoading, error: achievementsError } = useStudentAchievements();
  const { data: sessions, isLoading: sessionsLoading, error: sessionsError } = useCounselingSessions();

  const isLoading = certLoading || achLoading || sessLoading;

  if (isLoading) {
    return <div className="flex items-center justify-center min-h-[400px]"><CircularProgress className="h-8 w-8 animate-spin text-primary" /></div>;
  }


  // Error state
  if (error) {
    return (
      <ErrorState
        error={error}
        title="Failed to load"
        message="Please try again or contact support."
      />
    );
  }
  const typedCerts = (certificates || []) as Certificate[];
  const typedAch = (achievements || []) as Achievement[];
  const typedSess = (sessions || []) as CounselingSession[];

  const statusColors: Record<string, string> = { scheduled: "bg-blue-100 text-blue-800", completed: "bg-green-100 text-green-800", cancelled: "bg-red-100 text-red-800" };

  return (
    <div className="space-y-6">
      <PageHeader title="Student Services" description="Certificates, achievements, and counseling" />

      <div className="grid gap-4 md:grid-cols-3">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Certificates</CardTitle>
            <CardMembershipIcon className="h-4 w-4 text-blue-500" />
          </CardHeader>
          <CardContent><div className="text-2xl font-bold">{typedCerts.length}</div></CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Achievements</CardTitle>
            <EmojiEventsIcon className="h-4 w-4 text-yellow-500" />
          </CardHeader>
          <CardContent><div className="text-2xl font-bold text-yellow-600">{typedAch.length}</div></CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Counseling Sessions</CardTitle>
            <PsychologyIcon className="h-4 w-4 text-purple-500" />
          </CardHeader>
          <CardContent><div className="text-2xl font-bold text-purple-600">{typedSess.length}</div></CardContent>
        </Card>
      </div>

      <Tabs defaultValue="certificates" className="space-y-4">
        <TabsList><TabsTrigger value="certificates">Certificates</TabsTrigger><TabsTrigger value="achievements">Achievements</TabsTrigger><TabsTrigger value="counseling">Counseling</TabsTrigger></TabsList>

        <TabsContent value="certificates">
          <Card>
            <CardHeader><CardTitle>Certificates</CardTitle><CardDescription>{typedCerts.length} certificates</CardDescription></CardHeader>
            <CardContent>
              {typedCerts.length > 0 ? (
                <Table>
                  <TableHeader><TableRow><TableHead>Student</TableHead><TableHead>Type</TableHead><TableHead>Issue Date</TableHead></TableRow></TableHeader>
                  <TableBody>
                    {typedCerts.slice(0, 15).map((c) => (
                      <TableRow key={c.id}>
                        <TableCell className="font-medium">{c.student?.first_name} {c.student?.last_name}</TableCell>
                        <TableCell>{c.certificate_type || "-"}</TableCell>
                        <TableCell>{c.issue_date ? format(new Date(c.issue_date), "MMM d, yyyy") : "-"}</TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              ) : (<div className="text-center py-12 text-muted-foreground"><CardMembershipIcon className="h-12 w-12 mx-auto mb-4 opacity-20" /><p>No certificates</p></div>)}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="achievements">
          <Card>
            <CardHeader><CardTitle>Achievements</CardTitle><CardDescription>{typedAch.length} achievements</CardDescription></CardHeader>
            <CardContent>
              {typedAch.length > 0 ? (
                <Table>
                  <TableHeader><TableRow><TableHead>Student</TableHead><TableHead>Title</TableHead><TableHead>Category</TableHead><TableHead>Date</TableHead></TableRow></TableHeader>
                  <TableBody>
                    {typedAch.slice(0, 15).map((a) => (
                      <TableRow key={a.id}>
                        <TableCell className="font-medium">{a.student?.first_name} {a.student?.last_name}</TableCell>
                        <TableCell>{a.title || "-"}</TableCell>
                        <TableCell><Badge>{a.category || "-"}</Badge></TableCell>
                        <TableCell>{a.achievement_date ? format(new Date(a.achievement_date), "MMM d, yyyy") : "-"}</TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              ) : (<div className="text-center py-12 text-muted-foreground"><EmojiEventsIcon className="h-12 w-12 mx-auto mb-4 opacity-20" /><p>No achievements</p></div>)}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="counseling">
          <Card>
            <CardHeader><CardTitle>Counseling Sessions</CardTitle><CardDescription>{typedSess.length} sessions</CardDescription></CardHeader>
            <CardContent>
              {typedSess.length > 0 ? (
                <Table>
                  <TableHeader><TableRow><TableHead>Student</TableHead><TableHead>Type</TableHead><TableHead>Date</TableHead><TableHead className="text-center">Status</TableHead></TableRow></TableHeader>
                  <TableBody>
                    {typedSess.slice(0, 15).map((s) => (
                      <TableRow key={s.id}>
                        <TableCell className="font-medium">{s.student?.first_name} {s.student?.last_name}</TableCell>
                        <TableCell>{s.session_type || "-"}</TableCell>
                        <TableCell>{s.session_date ? format(new Date(s.session_date), "MMM d, yyyy") : "-"}</TableCell>
                        <TableCell className="text-center"><Badge className={statusColors[s.status || ""] || ""}>{s.status || "-"}</Badge></TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              ) : (<div className="text-center py-12 text-muted-foreground"><PsychologyIcon className="h-12 w-12 mx-auto mb-4 opacity-20" /><p>No sessions</p></div>)}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}
