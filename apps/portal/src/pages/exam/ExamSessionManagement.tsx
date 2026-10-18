/**
 * Exam Session Management
 * Manage exam sessions and timetables
 */


import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { ErrorState } from "@/components/shared/ErrorState";
import AssignmentIcon from "@mui/icons-material/Assignment";
import AddIcon from "@mui/icons-material/Add";
import EventIcon from "@mui/icons-material/Event";
import PublishIcon from "@mui/icons-material/Publish";
import CircularProgress from "@mui/material/CircularProgress";
import { PageHeader } from "@/components/shared/PageHeader";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useAcademicYears } from "@/hooks/useAcademicData";
import { useExamSessions, usePublishExamSession, examKeys } from "@/hooks/queries/useAdvancedFeatures";
import { backendApi } from "@/lib/api/backendApi";
import { useToast } from "@/hooks/useToast";

import Box from "@mui/material/Box";
import { formatDbDate } from "@/lib/db-calendar-date";

// exam_sessions has no is_published column — publish/draft is driven off `status`
// ('draft' | 'published' | 'ongoing' | 'completed' | 'canceled').
interface ExamSession { id: string; name: string; academic_year_id?: string; start_date: string; end_date: string; status?: string; }

export default function ExamSessionManagement() {
  const { data: sessions, isLoading, error, } = useExamSessions();
  const publishSession = usePublishExamSession();
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const { data: academicYears } = useAcademicYears();
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [form, setForm] = useState({ name: "", academic_year_id: "", start_date: "", end_date: "" });

  // CreateExamSessionDto requires name, academic_year_id (NOT-NULL FK), start_date
  // and end_date (NOT-NULL columns). organization_id, created_by and status are
  // stamped server-side from the JWT tenant. Send exactly the required fields —
  // forbidNonWhitelisted rejects extras, and dropping any required key 400s.
  const isFormValid = !!(form.name.trim() && form.academic_year_id && form.start_date && form.end_date);
  const createSession = useMutation({
    mutationFn: async () => {
      const payload = {
        name: form.name.trim(),
        academic_year_id: form.academic_year_id,
        start_date: form.start_date,
        end_date: form.end_date,
      };
      const { data } = await backendApi.post("/exams/sessions", payload);
      return data;
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: examKeys.all });
      toast({ title: "Exam session created" });
      setIsCreateOpen(false);
      setForm({ name: "", academic_year_id: "", start_date: "", end_date: "" });
    },
    onError: (e: Error) => {
      toast({ title: "Failed to create session", description: e.message, variant: "destructive" });
    },
  });

  if (isLoading) {
    return <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: '400px' }}><CircularProgress size={32} sx={{ color: 'primary.main' }} /></Box>;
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
  const typedSessions = (sessions || []) as unknown as ExamSession[];
  const publishedCount = typedSessions.filter(s => s.status === "published").length;
  const activeCount = typedSessions.filter(s => s.status === "ongoing").length;

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
      <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        <PageHeader title="Exam Sessions" description="Manage exam sessions and schedules" />
        <Dialog open={isCreateOpen} onOpenChange={setIsCreateOpen}>
          <DialogTrigger asChild>
            <Button><AddIcon sx={{ height: 16, width: 16, mr: 1 }} />Create Session</Button>
          </DialogTrigger>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Create Exam Session</DialogTitle>
            </DialogHeader>
            <Box sx={{ display: 'grid', gap: 2, py: 2 }}>
              <Box sx={{ display: 'grid', gap: 1 }}>
                <Label htmlFor="session-name">Name</Label>
                <Input id="session-name" placeholder="e.g. Mid-Term Exams March 2026" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
              </Box>
              <Box sx={{ display: 'grid', gap: 1 }}>
                <Label htmlFor="session-academic-year">Academic Year</Label>
                <Select value={form.academic_year_id} onValueChange={(value) => setForm({ ...form, academic_year_id: value })}>
                  <SelectTrigger id="session-academic-year">
                    <SelectValue placeholder="Select academic year" />
                  </SelectTrigger>
                  <SelectContent>
                    {(academicYears || []).map((ay) => (
                      <SelectItem key={ay.id} value={ay.id}>{ay.name}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </Box>
              <Box sx={{ display: 'grid', gap: 1 }}>
                <Label htmlFor="session-start">Start Date</Label>
                <Input id="session-start" type="date" value={form.start_date} onChange={(e) => setForm({ ...form, start_date: e.target.value })} />
              </Box>
              <Box sx={{ display: 'grid', gap: 1 }}>
                <Label htmlFor="session-end">End Date</Label>
                <Input id="session-end" type="date" value={form.end_date} onChange={(e) => setForm({ ...form, end_date: e.target.value })} />
              </Box>
            </Box>
            <DialogFooter>
              <Button variant="outline" onClick={() => setIsCreateOpen(false)}>Cancel</Button>
              <Button onClick={() => createSession.mutate()} disabled={createSession.isPending || !isFormValid}>Create</Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </Box>

      <Box sx={{ gridTemplateColumns: { md: 'repeat(4, 1fr)' } ,  display: 'grid', gap: 2 }}>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Total Sessions</CardTitle>
            <AssignmentIcon sx={{ height: 16, width: 16, color: 'primary.main' }} />
          </CardHeader>
          <CardContent><Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>{typedSessions.length}</Box></CardContent>
        </Card>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Published</CardTitle>
            <PublishIcon sx={{ height: 16, width: 16, color: 'success.main' }} />
          </CardHeader>
          <CardContent><Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'green.600' }}>{publishedCount}</Box></CardContent>
        </Card>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Active</CardTitle>
            <EventIcon sx={{ height: 16, width: 16, color: 'warning.main' }} />
          </CardHeader>
          <CardContent><Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'orange.600' }}>{activeCount}</Box></CardContent>
        </Card>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Draft</CardTitle>
            <AssignmentIcon sx={{ height: 16, width: 16, color: 'text.secondary' }} />
          </CardHeader>
          <CardContent><Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'gray.600' }}>{typedSessions.length - publishedCount}</Box></CardContent>
        </Card>
      </Box>

      <Card>
        <CardHeader><CardTitle>Exam Sessions</CardTitle><CardDescription>{typedSessions.length} sessions</CardDescription></CardHeader>
        <CardContent>
          {typedSessions.length > 0 ? (
            <Table>
              <TableHeader>
                <TableRow><TableHead>Name</TableHead><TableHead>Start Date</TableHead><TableHead>End Date</TableHead><TableHead sx={{ textAlign: 'center' }}>Status</TableHead><TableHead sx={{ textAlign: 'right' }}>Actions</TableHead></TableRow>
              </TableHeader>
              <TableBody>
                {typedSessions.map((session) => (
                  <TableRow key={session.id}>
                    <TableCell sx={{ fontWeight: 500 }}>{session.name}</TableCell>
                    <TableCell>{formatDbDate(session.start_date, "MMM d, yyyy")}</TableCell>
                    <TableCell>{formatDbDate(session.end_date, "MMM d, yyyy")}</TableCell>
                    <TableCell sx={{ textAlign: 'center' }}><Badge variant={session.status === "published" ? "default" : "secondary"}>{session.status === "published" ? "Published" : "Draft"}</Badge></TableCell>
                    <TableCell sx={{ textAlign: 'right' }}>
                      {session.status !== "published" && (
                        <Button size="sm" variant="ghost" onClick={() => publishSession.mutate(session.id, {
                          // A rejected publish previously left the admin with no visible outcome.
                          onSuccess: () => toast({ title: "Exam session published" }),
                          onError: (e: Error) => toast({ title: "Failed to publish exam session", description: e.message, variant: "destructive" }),
                        })}>
                          <PublishIcon sx={{ height: 16, width: 16, mr: 0.5 }} />Publish
                        </Button>
                      )}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          ) : (<Box sx={{ textAlign: 'center', py: 6, color: 'text.secondary' }}><AssignmentIcon sx={{ height: 48, width: 48, mx: 'auto', mb: 2, opacity: 0.2 }} /><p>No exam sessions configured</p></Box>)}
        </CardContent>
      </Card>
    </Box>
  );
}
