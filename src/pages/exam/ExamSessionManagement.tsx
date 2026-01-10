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

interface ExamSession { id: string; name: string; academic_year_id?: string; start_date: string; end_date: string; is_published: boolean; status?: string; }

export default function ExamSessionManagement() {
  const { t } = useTranslation('pages');
  const { data: sessions, isLoading, error: sessionsError } = useExamSessions();
  const publishSession = usePublishExamSession();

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
  const typedSessions = (sessions || []) as unknown as ExamSession[];
  const publishedCount = typedSessions.filter(s => s.is_published).length;
  const activeCount = typedSessions.filter(s => s.status === "active").length;

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <PageHeader title="Exam Sessions" description="Manage exam sessions and schedules" />
        <Button><AddIcon className="h-4 w-4 mr-2" />Create Session</Button>
      </div>

      <div className="grid gap-4 md:grid-cols-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Total Sessions</CardTitle>
            <AssignmentIcon className="h-4 w-4 text-blue-500" />
          </CardHeader>
          <CardContent><div className="text-2xl font-bold">{typedSessions.length}</div></CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Published</CardTitle>
            <PublishIcon className="h-4 w-4 text-green-500" />
          </CardHeader>
          <CardContent><div className="text-2xl font-bold text-green-600">{publishedCount}</div></CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Active</CardTitle>
            <EventIcon className="h-4 w-4 text-orange-500" />
          </CardHeader>
          <CardContent><div className="text-2xl font-bold text-orange-600">{activeCount}</div></CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Draft</CardTitle>
            <AssignmentIcon className="h-4 w-4 text-gray-500" />
          </CardHeader>
          <CardContent><div className="text-2xl font-bold text-gray-600">{typedSessions.length - publishedCount}</div></CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader><CardTitle>Exam Sessions</CardTitle><CardDescription>{typedSessions.length} sessions</CardDescription></CardHeader>
        <CardContent>
          {typedSessions.length > 0 ? (
            <Table>
              <TableHeader>
                <TableRow><TableHead>Name</TableHead><TableHead>Start Date</TableHead><TableHead>End Date</TableHead><TableHead className="text-center">Status</TableHead><TableHead className="text-right">Actions</TableHead></TableRow>
              </TableHeader>
              <TableBody>
                {typedSessions.map((session) => (
                  <TableRow key={session.id}>
                    <TableCell className="font-medium">{session.name}</TableCell>
                    <TableCell>{format(new Date(session.start_date), "MMM d, yyyy")}</TableCell>
                    <TableCell>{format(new Date(session.end_date), "MMM d, yyyy")}</TableCell>
                    <TableCell className="text-center"><Badge variant={session.is_published ? "default" : "secondary"}>{session.is_published ? "Published" : "Draft"}</Badge></TableCell>
                    <TableCell className="text-right">
                      {!session.is_published && (
                        <Button size="sm" variant="ghost" onClick={() => publishSession.mutate(session.id)}>
                          <PublishIcon className="h-4 w-4 mr-1" />Publish
                        </Button>
                      )}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          ) : (<div className="text-center py-12 text-muted-foreground"><AssignmentIcon className="h-12 w-12 mx-auto mb-4 opacity-20" /><p>No exam sessions configured</p></div>)}
        </CardContent>
      </Card>
    </div>
  );
}
