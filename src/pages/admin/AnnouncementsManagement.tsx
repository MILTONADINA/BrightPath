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
import { useTranslation } from "react-i18next";

const typeColors: Record<string, string> = { info: "bg-blue-100 text-blue-800", warning: "bg-yellow-100 text-yellow-800", error: "bg-red-100 text-red-800", success: "bg-green-100 text-green-800" };
const priorityColors: Record<string, string> = { low: "bg-gray-100", medium: "bg-yellow-100", high: "bg-red-100" };

export default function AnnouncementsManagement() {
  const { t } = useTranslation('pages');
  const [showCreateDialog, setShowCreateDialog] = useState(false);
  const [newAnnouncement, setNewAnnouncement] = useState<CreateAnnouncementInput>({ title: "", message: "", type: "info", priority: "medium", is_published: true });

  const { announcements, isLoading, createAnnouncement, isCreating, error } = useAnnouncements();

  const handleCreate = () => {
    createAnnouncement(newAnnouncement, {
      onSuccess: () => { setShowCreateDialog(false); setNewAnnouncement({ title: "", message: "", type: "info", priority: "medium", is_published: true }); },
    });
  };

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
  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <PageHeader title="Announcements" description="Create and manage school announcements" />
        <Button onClick={() => setShowCreateDialog(true)} aria-label="Create new announcement">
            <AddIcon className="h-4 w-4 mr-2" />
            New Announcement
        </Button>
      </div>

      <div className="grid gap-4 md:grid-cols-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Total</CardTitle>
            <CampaignIcon className="h-4 w-4 text-blue-500" />
          </CardHeader>
          <CardContent><div className="text-2xl font-bold">{announcements.length}</div></CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Published</CardTitle>
            <CampaignIcon className="h-4 w-4 text-green-500" />
          </CardHeader>
          <CardContent><div className="text-2xl font-bold text-green-600">{announcements.filter((a: Announcement) => a.is_published).length}</div></CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">High Priority</CardTitle>
            <CampaignIcon className="h-4 w-4 text-red-500" />
          </CardHeader>
          <CardContent><div className="text-2xl font-bold text-red-600">{announcements.filter((a: Announcement) => a.priority === "high").length}</div></CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Active</CardTitle>
            <CampaignIcon className="h-4 w-4 text-purple-500" />
          </CardHeader>
          <CardContent><div className="text-2xl font-bold text-purple-600">{announcements.filter((a: Announcement) => a.is_active).length}</div></CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader><CardTitle>Announcements</CardTitle><CardDescription>{announcements.length} announcements</CardDescription></CardHeader>
        <CardContent>
          {announcements.length > 0 ? (
            <Table>
              <TableHeader>
                <TableRow><TableHead>Title</TableHead><TableHead>Type</TableHead><TableHead>Priority</TableHead><TableHead>Created</TableHead><TableHead className="text-center">Status</TableHead></TableRow>
              </TableHeader>
              <TableBody>
                {announcements.map((a: Announcement) => (
                  <TableRow key={a.id}>
                    <TableCell className="font-medium">{a.title}</TableCell>
                    <TableCell><Badge className={typeColors[a.type || "info"] || ""}>{a.type || "info"}</Badge></TableCell>
                    <TableCell><Badge className={priorityColors[a.priority || "medium"] || ""} variant="outline">{a.priority || "medium"}</Badge></TableCell>
                    <TableCell>{format(new Date(a.created_at), "MMM d, yyyy")}</TableCell>
                    <TableCell className="text-center"><Badge variant={a.is_published ? "default" : "secondary"}>{a.is_published ? "Published" : "Draft"}</Badge></TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          ) : (<div className="text-center py-12 text-muted-foreground"><CampaignIcon className="h-12 w-12 mx-auto mb-4 opacity-20" /><p>No announcements</p></div>)}
        </CardContent>
      </Card>

      <Dialog open={showCreateDialog} onOpenChange={setShowCreateDialog}>
        <DialogContent>
          <DialogHeader><DialogTitle>New Announcement</DialogTitle></DialogHeader>
          <div className="space-y-4">
            <div className="space-y-2"><Label>Title</Label><Input value={newAnnouncement.title} onChange={(e) => setNewAnnouncement({ ...newAnnouncement, title: e.target.value })} /></div>
            <div className="space-y-2"><Label>Message</Label><Textarea value={newAnnouncement.message} onChange={(e) => setNewAnnouncement({ ...newAnnouncement, message: e.target.value })} rows={4} /></div>
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2"><Label>Type</Label>
                <Select value={newAnnouncement.type} onValueChange={(v) => setNewAnnouncement({ ...newAnnouncement, type: v })}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent><SelectItem value="info">Info</SelectItem><SelectItem value="warning">Warning</SelectItem><SelectItem value="error">Error</SelectItem><SelectItem value="success">Success</SelectItem></SelectContent>
                </Select>
              </div>
              <div className="space-y-2"><Label>Priority</Label>
                <Select value={newAnnouncement.priority} onValueChange={(v) => setNewAnnouncement({ ...newAnnouncement, priority: v })}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent><SelectItem value="low">Low</SelectItem><SelectItem value="medium">Medium</SelectItem><SelectItem value="high">High</SelectItem></SelectContent>
                </Select>
              </div>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowCreateDialog(false)} aria-label="Cancel announcement creation">Cancel</Button>
            <Button onClick={handleCreate} disabled={!newAnnouncement.title || !newAnnouncement.message || isCreating} aria-label="Confirm create announcement">{isCreating ? "Creating..." : "Create"}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
