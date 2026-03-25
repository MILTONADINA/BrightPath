/**
 * Exam Session Management
 * Manage exam sessions and timetables
 */

import { useState } from "react";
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
import { useExamSessions, usePublishExamSession } from "@/hooks/queries/useAdvancedFeatures";
import { format } from "date-fns";
import { useTranslation } from "react-i18next";
import Box from "@mui/material/Box";

interface ExamSession { id: string; name: string; academic_year_id?: string; start_date: string; end_date: string; is_published: boolean; status?: string; }

export default function ExamSessionManagement() {
  const { t } = useTranslation('pages');
  const { data: sessions, isLoading, error: sessionsError } = useExamSessions();
  const publishSession = usePublishExamSession();

  if (isLoading) {
    return <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: '400px' }}><CircularProgress sx={{ height: 32, width: 32, animation: 'spin 1s linear infinite', color: 'primary.main' }} /></Box>;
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
  const publishedCount = typedSessions.filter(s => s.is_published).length;
  const activeCount = typedSessions.filter(s => s.status === "active").length;

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
      <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        <PageHeader title="Exam Sessions" description="Manage exam sessions and schedules" />
        <Button><AddIcon sx={{ height: 16, width: 16, mr: 1 }} />Create Session</Button>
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
                    <TableCell>{format(new Date(session.start_date), "MMM d, yyyy")}</TableCell>
                    <TableCell>{format(new Date(session.end_date), "MMM d, yyyy")}</TableCell>
                    <TableCell sx={{ textAlign: 'center' }}><Badge variant={session.is_published ? "default" : "secondary"}>{session.is_published ? "Published" : "Draft"}</Badge></TableCell>
                    <TableCell sx={{ textAlign: 'right' }}>
                      {!session.is_published && (
                        <Button size="sm" variant="ghost" onClick={() => publishSession.mutate(session.id)}>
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
