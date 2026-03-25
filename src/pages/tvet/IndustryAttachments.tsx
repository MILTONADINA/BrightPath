/**
 * Industry Attachments
 * Manage student industry placements for TVET
 */

import { useState } from "react";
import { ErrorState } from "@/components/shared/ErrorState";
import { EmptyState } from "@/components/shared/EmptyState";
import AddIcon from "@mui/icons-material/Add";
import SearchIcon from "@mui/icons-material/Search";
import BusinessIcon from "@mui/icons-material/Business";
import PersonIcon from "@mui/icons-material/Person";
import CalendarTodayIcon from "@mui/icons-material/CalendarToday";
import DescriptionIcon from "@mui/icons-material/Description";
import CircularProgress from "@mui/material/CircularProgress";
import { PageHeader } from "@/components/shared/PageHeader";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { useIndustryAttachments, useCreateIndustryAttachment } from "@/hooks/useTvet";
import { format, differenceInDays } from "date-fns";
import { useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import Box from "@mui/material/Box";

const statusColors: Record<string, string> = {
  pending: "bg-yellow-100 text-yellow-800",
  approved: "bg-blue-100 text-blue-800",
  in_progress: "bg-green-100 text-green-800",
  completed: "bg-gray-100 text-gray-800",
  cancelled: "bg-red-100 text-red-800",
};

export default function IndustryAttachments() {
  const { t } = useTranslation('pages');
  const navigate = useNavigate();
  const [searchQuery, setSearchQuery] = useState("");
  const [isCreateDialogOpen, setIsCreateDialogOpen] = useState(false);
  const [formData, setFormData] = useState({
    student_id: "",
    company_name: "",
    company_address: "",
    supervisor_name: "",
    supervisor_phone: "",
    supervisor_email: "",
    start_date: "",
    end_date: "",
  });

  const { data: attachments, isLoading, error: attachmentsError } = useIndustryAttachments();
  const createMutation = useCreateIndustryAttachment();

  const filteredAttachments = attachments?.filter(
    (attachment) =>
      attachment.company_name?.toLowerCase().includes(searchQuery.toLowerCase()) ||
      attachment.students?.first_name?.toLowerCase().includes(searchQuery.toLowerCase()) ||
      attachment.students?.last_name?.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const stats = {
    total: attachments?.length || 0,
    pending: attachments?.filter((a) => a.status === "pending").length || 0,
    inProgress: attachments?.filter((a) => a.status === "in_progress").length || 0,
    completed: attachments?.filter((a) => a.status === "completed").length || 0,
  };

  const handleCreate = () => {
    if (!formData.student_id || !formData.company_name || !formData.start_date || !formData.end_date) {
      return;
    }

    createMutation.mutate({
      student_id: formData.student_id,
      company_name: formData.company_name,
      company_address: formData.company_address,
      supervisor_name: formData.supervisor_name,
      supervisor_phone: formData.supervisor_phone,
      supervisor_email: formData.supervisor_email,
      start_date: formData.start_date,
      end_date: formData.end_date,
    });

    setIsCreateDialogOpen(false);
    resetForm();
  };

  const resetForm = () => {
    setFormData({
      student_id: "",
      company_name: "",
      company_address: "",
      supervisor_name: "",
      supervisor_phone: "",
      supervisor_email: "",
      start_date: "",
      end_date: "",
    });
  };

  if (isLoading) {
    return (
      <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: '400px' }}>
        <CircularProgress sx={{ height: 32, width: 32, animation: 'spin 1s linear infinite', color: 'primary.main' }} />
      </Box>
    );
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
      <PageHeader
        title="Industry Attachments"
        description="Manage student industry placements and internships"
      />

      {/* Actions Bar */}
      <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 2 }}>
        <Box sx={{ position: 'relative', flex: 1, maxWidth: '24rem' }}>
          <SearchIcon className="top-1/2 -translate-y-1/2" sx={{ position: 'absolute', left: 12, height: 16, width: 16, color: 'text.secondary' }} />
          <Input
            placeholder="Search by student or company..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            sx={{ pl: 4.5 }}
          />
        </Box>
        <Button onClick={() => setIsCreateDialogOpen(true)}>
          <AddIcon sx={{ mr: 1, height: 16, width: 16 }} />
          New Attachment
        </Button>
      </Box>

      {/* Stats Cards */}
      <Box sx={{ gridTemplateColumns: { md: 'repeat(4, 1fr)' } ,  display: 'grid', gap: 2 }}>
        <Card>
          <CardHeader sx={{ pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Total</CardTitle>
          </CardHeader>
          <CardContent>
            <Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>{stats.total}</Box>
          </CardContent>
        </Card>
        <Card>
          <CardHeader sx={{ pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500, color: 'warning.main' }}>Pending</CardTitle>
          </CardHeader>
          <CardContent>
            <Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'yellow.600' }}>{stats.pending}</Box>
          </CardContent>
        </Card>
        <Card>
          <CardHeader sx={{ pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500, color: 'success.main' }}>In Progress</CardTitle>
          </CardHeader>
          <CardContent>
            <Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'green.600' }}>{stats.inProgress}</Box>
          </CardContent>
        </Card>
        <Card>
          <CardHeader sx={{ pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500, color: 'text.secondary' }}>Completed</CardTitle>
          </CardHeader>
          <CardContent>
            <Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'gray.600' }}>{stats.completed}</Box>
          </CardContent>
        </Card>
      </Box>

      {/* Attachments Grid */}
      <Box sx={{ gridTemplateColumns: { lg: 'repeat(3, 1fr)' } ,  display: 'grid', gap: 2 }}>
        {filteredAttachments && filteredAttachments.length > 0 ? (
          filteredAttachments.map((attachment) => {
            const daysRemaining = attachment.end_date
              ? differenceInDays(new Date(attachment.end_date), new Date())
              : 0;

            return (
              <Card key={attachment.id} className="hover:shadow-md transition-shadow">
                <CardHeader sx={{ pb: 1 }}>
                  <Box sx={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between' }}>
                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                      <BusinessIcon sx={{ height: 20, width: 20, color: 'primary.main' }} />
                      <CardTitle sx={{ fontSize: '1rem' }}>{attachment.company_name}</CardTitle>
                    </Box>
                    <Badge className={statusColors[attachment.status] || "bg-gray-100"}>
                      {attachment.status?.replace("_", " ")}
                    </Badge>
                  </Box>
                  <CardDescription>
                    <PersonIcon sx={{ height: 16, width: 16, display: 'inline', mr: 0.5 }} />
                    {attachment.students?.first_name} {attachment.students?.last_name}
                  </CardDescription>
                </CardHeader>
                <CardContent sx={{ display: 'flex', flexDirection: 'column', gap: 1.5 }}>
                  <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, fontSize: '0.875rem', color: 'text.secondary' }}>
                    <CalendarTodayIcon sx={{ height: 16, width: 16 }} />
                    <span>
                      {attachment.start_date
                        ? format(new Date(attachment.start_date), "MMM d")
                        : "N/A"}{" "}
                      -{" "}
                      {attachment.end_date
                        ? format(new Date(attachment.end_date), "MMM d, yyyy")
                        : "N/A"}
                    </span>
                  </Box>

                  {attachment.status === "in_progress" && daysRemaining > 0 && (
                    <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>
                      {daysRemaining} days remaining
                    </Box>
                  )}

                  {attachment.supervisor_name && (
                    <Box component="p" sx={{ fontSize: '0.875rem' }}>
                      <Box component="span" sx={{ color: 'text.secondary' }}>Supervisor:</Box>{" "}
                      {attachment.supervisor_name}
                    </Box>
                  )}

                  <Box sx={{ display: 'flex', gap: 1, pt: 1 }}>
                    <Button
                      variant="outline"
                      size="sm"
                      sx={{ flex: 1 }}
                      onClick={() => navigate(`/tvet/attachments/${attachment.id}/logbook`)}
                    >
                      <DescriptionIcon sx={{ height: 16, width: 16, mr: 0.5 }} />
                      Logbook
                    </Button>
                  </Box>
                </CardContent>
              </Card>
            );
          })
        ) : (
          <EmptyState
            sx={{ gridColumn: '1 / -1' }}
            icon={BusinessIcon}
            title="No industry attachments found"
            description="Create an attachment to register a student for industry placement."
            actionLabel="Create first attachment"
            onAction={() => setIsCreateDialogOpen(true)}
          />
        )}
      </Box>

      {/* Create Dialog */}
      <Dialog open={isCreateDialogOpen} onOpenChange={setIsCreateDialogOpen}>
        <DialogContent sx={{ maxWidth: { sm: '600px' } }}>
          <DialogHeader>
            <DialogTitle>New Industry Attachment</DialogTitle>
            <DialogDescription>
              Register a student for industry placement
            </DialogDescription>
          </DialogHeader>
          <Box sx={{ display: 'grid', gap: 2, py: 2 }}>
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
              <Label htmlFor="student">Student ID *</Label>
              <Input
                id="student"
                placeholder="Enter student ID"
                value={formData.student_id}
                onChange={(e) => setFormData({ ...formData, student_id: e.target.value })}
              />
            </Box>
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
              <Label htmlFor="company">Company Name *</Label>
              <Input
                id="company"
                placeholder="e.g., Tech Solutions Ltd"
                value={formData.company_name}
                onChange={(e) => setFormData({ ...formData, company_name: e.target.value })}
              />
            </Box>
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
              <Label htmlFor="address">Company Address</Label>
              <Textarea
                id="address"
                placeholder="Company physical address..."
                value={formData.company_address}
                onChange={(e) => setFormData({ ...formData, company_address: e.target.value })}
              />
            </Box>
            <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gap: 2 }}>
              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                <Label htmlFor="supervisor">Supervisor Name</Label>
                <Input
                  id="supervisor"
                  placeholder="Full name"
                  value={formData.supervisor_name}
                  onChange={(e) => setFormData({ ...formData, supervisor_name: e.target.value })}
                />
              </Box>
              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                <Label htmlFor="phone">Phone</Label>
                <Input
                  id="phone"
                  type="tel"
                  placeholder="+254..."
                  value={formData.supervisor_phone}
                  onChange={(e) => setFormData({ ...formData, supervisor_phone: e.target.value })}
                />
              </Box>
              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                <Label htmlFor="email">Email</Label>
                <Input
                  id="email"
                  type="email"
                  placeholder="supervisor@company.com"
                  value={formData.supervisor_email}
                  onChange={(e) => setFormData({ ...formData, supervisor_email: e.target.value })}
                />
              </Box>
            </Box>
            <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 2 }}>
              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                <Label htmlFor="start">Start Date *</Label>
                <Input
                  id="start"
                  type="date"
                  value={formData.start_date}
                  onChange={(e) => setFormData({ ...formData, start_date: e.target.value })}
                />
              </Box>
              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                <Label htmlFor="end">End Date *</Label>
                <Input
                  id="end"
                  type="date"
                  value={formData.end_date}
                  onChange={(e) => setFormData({ ...formData, end_date: e.target.value })}
                />
              </Box>
            </Box>
          </Box>
          <DialogFooter>
            <Button variant="outline" onClick={() => setIsCreateDialogOpen(false)}>
              Cancel
            </Button>
            <Button onClick={handleCreate} disabled={createMutation.isPending}>
              {createMutation.isPending ? "Creating..." : "Create Attachment"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </Box>
  );
}
