/**
 * Announcements Page
 * View and manage school announcements
 */

import CampaignIcon from "@mui/icons-material/Campaign";
import { ErrorState } from "@/components/shared/ErrorState";
import InfoIcon from "@mui/icons-material/Info";
import WarningIcon from "@mui/icons-material/Warning";
import CheckCircleIcon from "@mui/icons-material/CheckCircle";
import CircularProgress from "@mui/material/CircularProgress";
import { PageHeader } from "@/components/shared/PageHeader";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { useAnnouncements } from "@/hooks/useAnnouncements";
import { useState } from "react";
import { format } from "date-fns";

import Box from "@mui/material/Box";

interface Announcement { id: string; title: string; message: string; type?: string; priority?: string; target_audience?: string; is_published?: boolean; start_date?: string; end_date?: string; created_at: string; }

export default function AnnouncementsPage() {
  const [page, setPage] = useState(1);
  const limit = 25;
  const { announcements, pagination, isLoading, error } = useAnnouncements(undefined, { page, limit });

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
  const typedAnnouncements = (announcements || []) as Announcement[];
  const published = typedAnnouncements.filter(a => a.is_published);
  const high = typedAnnouncements.filter(a => a.priority === "high");

  const typeColors: Record<string, "default" | "secondary" | "destructive" | "outline" | "success" | "warning"> = { info: "secondary", warning: "warning", error: "destructive", success: "success" };
  const priorityColors: Record<string, "default" | "secondary" | "destructive" | "outline" | "success" | "warning"> = { low: "outline", medium: "warning", high: "destructive" };

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
      <PageHeader title="Announcements" description="View and manage school announcements" />

      <Box sx={{ gridTemplateColumns: { md: 'repeat(4, 1fr)' } ,  display: 'grid', gap: 2 }}>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Total</CardTitle>
            <CampaignIcon sx={{ height: 16, width: 16, color: 'primary.main' }} />
          </CardHeader>
          <CardContent><Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>{pagination.total}</Box></CardContent>
        </Card>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Published on this page</CardTitle>
            <CheckCircleIcon sx={{ height: 16, width: 16, color: 'success.main' }} />
          </CardHeader>
          <CardContent><Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'green.600' }}>{published.length}</Box></CardContent>
        </Card>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>High Priority on this page</CardTitle>
            <WarningIcon sx={{ height: 16, width: 16, color: 'error.main' }} />
          </CardHeader>
          <CardContent><Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'red.600' }}>{high.length}</Box></CardContent>
        </Card>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Drafts on this page</CardTitle>
            <InfoIcon sx={{ height: 16, width: 16, color: 'text.secondary' }} />
          </CardHeader>
          <CardContent><Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'gray.600' }}>{typedAnnouncements.length - published.length}</Box></CardContent>
        </Card>
      </Box>

      <Card>
        <CardHeader><CardTitle>Announcements</CardTitle><CardDescription>Showing {typedAnnouncements.length} of {pagination.total} announcements (page {pagination.page})</CardDescription></CardHeader>
        <CardContent>
          {typedAnnouncements.length > 0 ? (
            <Table>
              <TableHeader><TableRow><TableHead>Date</TableHead><TableHead>Title</TableHead><TableHead>Type</TableHead><TableHead sx={{ textAlign: 'center' }}>Priority</TableHead><TableHead>Target</TableHead><TableHead sx={{ textAlign: 'center' }}>Status</TableHead></TableRow></TableHeader>
              <TableBody>
                {typedAnnouncements.map((ann) => (
                  <TableRow key={ann.id}>
                    <TableCell>{format(new Date(ann.created_at), "MMM d, yyyy")}</TableCell>
                    <TableCell sx={{ fontWeight: 500, maxWidth: 'xs', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{ann.title}</TableCell>
                    <TableCell><Badge variant={typeColors[ann.type || "info"] || "outline"}>{ann.type || "info"}</Badge></TableCell>
                    <TableCell sx={{ textAlign: 'center' }}><Badge variant={priorityColors[ann.priority || "low"] || "outline"}>{ann.priority || "low"}</Badge></TableCell>
                    <TableCell>{ann.target_audience || "All"}</TableCell>
                    <TableCell sx={{ textAlign: 'center' }}>{ann.is_published ? <Badge sx={{ bgcolor: 'success.light', color: 'success.main' }}>Published</Badge> : <Badge variant="outline">Draft</Badge>}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          ) : (<Box sx={{ textAlign: 'center', py: 6, color: 'text.secondary' }}><CampaignIcon sx={{ height: 48, width: 48, mx: 'auto', mb: 2, opacity: 0.2 }} /><p>No announcements</p></Box>)}
          {pagination.total > pagination.limit && (
            <Box sx={{ display: 'flex', justifyContent: 'flex-end', alignItems: 'center', gap: 1, mt: 2 }}>
              <Button variant="outline" size="sm" aria-label="Previous page" disabled={page <= 1} onClick={() => setPage((value) => Math.max(1, value - 1))}>Previous</Button>
              <Box component="span" sx={{ color: 'text.secondary', fontSize: '0.875rem' }}>Page {pagination.page}</Box>
              <Button variant="outline" size="sm" aria-label="Next page" disabled={!pagination.hasMore} onClick={() => setPage((value) => value + 1)}>Next</Button>
            </Box>
          )}
        </CardContent>
      </Card>
    </Box>
  );
}
