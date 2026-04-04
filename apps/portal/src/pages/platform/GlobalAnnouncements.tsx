/**
 * Platform Admin Global Announcements
 * Create and manage global announcements visible to all users
 */

import { useState } from "react";
import AddIcon from "@mui/icons-material/Add";
import CampaignIcon from "@mui/icons-material/Campaign";
import CircularProgress from "@mui/material/CircularProgress";
import DeleteIcon from "@mui/icons-material/Delete";
import EditIcon from "@mui/icons-material/Edit";

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";

import { toast } from "sonner";
import { format } from "date-fns";
import { useAnnouncements, type Announcement } from "@/hooks/useAnnouncements";
import { AnnouncementFormDialog } from "./AnnouncementFormDialog";
import Box from "@mui/material/Box";

export default function GlobalAnnouncements() {
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [editingAnnouncement, setEditingAnnouncement] = useState<Announcement | null>(null);
  const [formData, setFormData] = useState({
    title: "",
    message: "",
    type: "info" as "info" | "warning" | "error" | "success",
    priority: "medium" as "low" | "medium" | "high",
    start_date: "",
    end_date: "",
    is_published: true,
  });

  const {
    announcements,
    isLoading,
    createAnnouncement,
    updateAnnouncement,
    deleteAnnouncement,
    isCreating,
    isUpdating,
    _isDeleting,
  } = useAnnouncements();

  const resetForm = () => {
    setFormData({
      title: "",
      message: "",
      type: "info",
      priority: "medium",
      start_date: "",
      end_date: "",
      is_published: true,
    });
  };

  const handleEdit = (announcement: Announcement) => {
    setEditingAnnouncement(announcement);
    setFormData({
      title: announcement.title,
      message: announcement.message,
      type: (announcement.type || "info") as "info" | "warning" | "error" | "success",
      priority: (announcement.priority || "medium") as "low" | "medium" | "high",
      start_date: announcement.start_date || "",
      end_date: announcement.end_date || "",
      is_published: announcement.is_published !== false,
    });
    setIsDialogOpen(true);
  };

  const handleSave = () => {
    if (!formData.title || !formData.message) {
      toast.error("Title and message are required");
      return;
    }

    if (editingAnnouncement) {
      updateAnnouncement(
        { id: editingAnnouncement.id, data: formData },
        {
          onSuccess: () => {
            setIsDialogOpen(false);
            setEditingAnnouncement(null);
            resetForm();
          },
        }
      );
    } else {
      createAnnouncement(formData, {
        onSuccess: () => {
          setIsDialogOpen(false);
          resetForm();
        },
      });
    }
  };

  const handleDelete = (id: string) => {
    if (confirm("Are you sure you want to delete this announcement?")) {
      deleteAnnouncement(id);
    }
  };

  const getTypeColor = (type: string) => {
    switch (type) {
      case "error":
        return "destructive";
      case "warning":
        return "default";
      case "success":
        return "default";
      default:
        return "secondary";
    }
  };

  const isActive = (announcement: Announcement) => {
    // Check if published (is_published defaults to true if undefined)
    if (announcement.is_published === false) return false;
    // For backward compatibility, also check is_active
    if (announcement.is_active === false) return false;

    const now = new Date();
    if (announcement.start_date && new Date(announcement.start_date) > now) return false;
    if (announcement.end_date && new Date(announcement.end_date) < now) return false;
    return true;
  };

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
      <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        <div>
          <Box component="h1" sx={{ fontSize: '1.875rem', fontWeight: 700 }}>Global Announcements</Box>
          <Box component="p" sx={{ color: 'text.secondary' }}>
            Create and manage announcements visible to all users across the platform
          </Box>
        </div>
        <Button onClick={() => {
          resetForm();
          setEditingAnnouncement(null);
          setIsDialogOpen(true);
        }}>
          <AddIcon sx={{ mr: 1, height: 16, width: 16 }} />
          New Announcement
        </Button>
      </Box>

      <Card>
        <CardHeader>
          <CardTitle sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
            <CampaignIcon sx={{ height: 20, width: 20 }} />
            Active Announcements
          </CardTitle>
          <CardDescription>
            Announcements currently visible to users
          </CardDescription>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', py: 6 }}>
              <CircularProgress sx={{ height: 32, width: 32, animation: 'spin 1s linear infinite' }} />
            </Box>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Title</TableHead>
                  <TableHead>Type</TableHead>
                  <TableHead>Priority</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Date Range</TableHead>
                  <TableHead>Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {announcements?.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={6} sx={{ textAlign: 'center', py: 6, color: 'text.secondary' }}>
                      No announcements found. Create one to get started.
                    </TableCell>
                  </TableRow>
                ) : (
                  announcements?.map((announcement) => (
                    <TableRow key={announcement.id}>
                      <TableCell sx={{ fontWeight: 500 }}>{announcement.title}</TableCell>
                      <TableCell>
                        <Badge variant={getTypeColor(announcement.type || 'info')}>{announcement.type || 'info'}</Badge>
                      </TableCell>
                      <TableCell>
                        <Badge variant="outline">{announcement.priority || 'medium'}</Badge>
                      </TableCell>
                      <TableCell>
                        {isActive(announcement) ? (
                          <Badge variant="default">Active</Badge>
                        ) : (
                          <Badge variant="secondary">Inactive</Badge>
                        )}
                      </TableCell>
                      <TableCell sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>
                        {announcement.start_date && (
                          <div>From: {format(new Date(announcement.start_date), "PP")}</div>
                        )}
                        {announcement.end_date && (
                          <div>To: {format(new Date(announcement.end_date), "PP")}</div>
                        )}
                        {!announcement.start_date && !announcement.end_date && "No date range"}
                      </TableCell>
                      <TableCell>
                        <Box sx={{ display: 'flex', gap: 1 }}>
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => handleEdit(announcement)}
                          >
                            <EditIcon sx={{ height: 16, width: 16 }} />
                          </Button>
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => handleDelete(announcement.id)}
                          >
                            <DeleteIcon sx={{ height: 16, width: 16 }} />
                          </Button>
                        </Box>
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      {/* Create/Edit Dialog */}
      <AnnouncementFormDialog
        open={isDialogOpen}
        onOpenChange={setIsDialogOpen}
        formData={formData}
        onFormDataChange={setFormData}
        onSave={handleSave}
        isSaving={isCreating || isUpdating}
        isEditing={!!editingAnnouncement}
      />
    </Box>
  );
}

