/**
 * Announcements Management
 * Create and manage school announcements
 */

import { useState } from "react";
import { ErrorState } from "@/components/shared/ErrorState";
import CampaignIcon from "@mui/icons-material/Campaign";
import AddIcon from "@mui/icons-material/Add";
import CircularProgress from "@mui/material/CircularProgress";
import { PageHeader } from "@/components/shared/PageHeader";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { useAnnouncements, type Announcement, type CreateAnnouncementInput } from "@/hooks/useAnnouncements";
import { format } from "date-fns";
import { isAnnouncementActive } from "@/lib/announcement-status";

import Box from "@mui/material/Box";

const priorityColors: Record<string, "default" | "secondary" | "destructive" | "outline" | "success" | "warning"> = { low: "outline", normal: "secondary", high: "destructive" };
const ANNOUNCEMENT_PAGE_LIMIT = 25;

export default function AnnouncementsManagement() {
  const [showCreateDialog, setShowCreateDialog] = useState(false);
  const [newAnnouncement, setNewAnnouncement] = useState<CreateAnnouncementInput>({ title: "", message: "", priority: "normal", is_published: true });

  const { announcements, pagination, isLoading, createAnnouncement, isCreating, error } = useAnnouncements(undefined, { page: 1, limit: ANNOUNCEMENT_PAGE_LIMIT });

  const handleCreate = () => {
    createAnnouncement(newAnnouncement, {
      onSuccess: () => { setShowCreateDialog(false); setNewAnnouncement({ title: "", message: "", priority: "normal", is_published: true }); },
    });
  };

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
  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
      <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        <PageHeader title="Announcements" description="Create and manage school announcements" />
        <Button onClick={() => setShowCreateDialog(true)} aria-label="Create new announcement">
            <AddIcon sx={{ height: 16, width: 16, mr: 1 }} />
            New Announcement
        </Button>
      </Box>

      {/* INV-TRUTH-004: only pagination.total is complete; status counts come
          from the capped first page and must name that window. */}
      <Box sx={{ gridTemplateColumns: { md: 'repeat(4, 1fr)' } ,  display: 'grid', gap: 2 }}>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Total announcements</CardTitle>
            <CampaignIcon sx={{ height: 16, width: 16, color: 'primary.main' }} />
          </CardHeader>
          <CardContent><Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>{pagination.total}</Box></CardContent>
        </Card>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Published on this page ({ANNOUNCEMENT_PAGE_LIMIT} maximum)</CardTitle>
            <CampaignIcon sx={{ height: 16, width: 16, color: 'success.main' }} />
          </CardHeader>
          <CardContent><Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'green.600' }}>{announcements.filter((a: Announcement) => a.is_published).length}</Box></CardContent>
        </Card>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>High priority on this page ({ANNOUNCEMENT_PAGE_LIMIT} maximum)</CardTitle>
            <CampaignIcon sx={{ height: 16, width: 16, color: 'error.main' }} />
          </CardHeader>
          <CardContent><Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'red.600' }}>{announcements.filter((a: Announcement) => a.priority === "high").length}</Box></CardContent>
        </Card>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Active on this page ({ANNOUNCEMENT_PAGE_LIMIT} maximum)</CardTitle>
            <CampaignIcon sx={{ height: 16, width: 16, color: 'secondary.main' }} />
          </CardHeader>
          <CardContent><Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'purple.600' }}>{announcements.filter((a) => isAnnouncementActive(a)).length}</Box></CardContent>
        </Card>
      </Box>

      <Card>
        <CardHeader><CardTitle>Announcements</CardTitle><CardDescription>Showing {announcements.length} of {pagination.total} announcements (page {pagination.page})</CardDescription></CardHeader>
        <CardContent>
          {announcements.length > 0 ? (
            <Table>
              <TableHeader>
                <TableRow><TableHead>Title</TableHead><TableHead>Priority</TableHead><TableHead>Created</TableHead><TableHead sx={{ textAlign: 'center' }}>Status</TableHead></TableRow>
              </TableHeader>
              <TableBody>
                {announcements.map((a: Announcement) => (
                  <TableRow key={a.id}>
                    <TableCell sx={{ fontWeight: 500 }}>{a.title}</TableCell>
                    <TableCell><Badge variant={priorityColors[a.priority || "normal"]}>{a.priority || "normal"}</Badge></TableCell>
                    <TableCell>{format(new Date(a.created_at), "MMM d, yyyy")}</TableCell>
                    <TableCell sx={{ textAlign: 'center' }}><Badge variant={a.is_published ? "default" : "secondary"}>{a.is_published ? "Published" : "Draft"}</Badge></TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          ) : (<Box sx={{ textAlign: 'center', py: 6, color: 'text.secondary' }}><CampaignIcon sx={{ height: 48, width: 48, mx: 'auto', mb: 2, opacity: 0.2 }} /><p>No announcements</p></Box>)}
        </CardContent>
      </Card>

      <Dialog open={showCreateDialog} onOpenChange={setShowCreateDialog}>
        <DialogContent>
          <DialogHeader><DialogTitle>New Announcement</DialogTitle></DialogHeader>
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}><Label>Title</Label><Input value={newAnnouncement.title} onChange={(e) => setNewAnnouncement({ ...newAnnouncement, title: e.target.value })} /></Box>
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}><Label>Message</Label><Textarea value={newAnnouncement.message} onChange={(e) => setNewAnnouncement({ ...newAnnouncement, message: e.target.value })} rows={4} /></Box>
            <Box sx={{ maxWidth: 280 }}>
              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}><Label>Priority</Label>
                <Select value={newAnnouncement.priority} onValueChange={(v) => setNewAnnouncement({ ...newAnnouncement, priority: v })}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent><SelectItem value="low">Low</SelectItem><SelectItem value="normal">Normal</SelectItem><SelectItem value="high">High</SelectItem></SelectContent>
                </Select>
              </Box>
            </Box>
          </Box>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowCreateDialog(false)} aria-label="Cancel announcement creation">Cancel</Button>
            <Button onClick={handleCreate} disabled={!newAnnouncement.title || !newAnnouncement.message || isCreating} aria-label="Confirm create announcement">{isCreating ? "Creating..." : "Create"}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </Box>
  );
}
