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
      <div className="flex items-center justify-center min-h-[400px]">
        <CircularProgress className="h-8 w-8 animate-spin text-primary" />
      </div>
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
    <div className="space-y-6">
      <PageHeader
        title="Industry Attachments"
        description="Manage student industry placements and internships"
      />

      {/* Actions Bar */}
      <div className="flex items-center justify-between gap-4">
        <div className="relative flex-1 max-w-sm">
          <SearchIcon className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            placeholder="Search by student or company..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="pl-9"
          />
        </div>
        <Button onClick={() => setIsCreateDialogOpen(true)}>
          <AddIcon className="mr-2 h-4 w-4" />
          New Attachment
        </Button>
      </div>

      {/* Stats Cards */}
      <div className="grid gap-4 md:grid-cols-4">
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium">Total</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{stats.total}</div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-yellow-600">Pending</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-yellow-600">{stats.pending}</div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-green-600">In Progress</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-green-600">{stats.inProgress}</div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-gray-600">Completed</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-gray-600">{stats.completed}</div>
          </CardContent>
        </Card>
      </div>

      {/* Attachments Grid */}
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
        {filteredAttachments && filteredAttachments.length > 0 ? (
          filteredAttachments.map((attachment) => {
            const daysRemaining = attachment.end_date
              ? differenceInDays(new Date(attachment.end_date), new Date())
              : 0;

            return (
              <Card key={attachment.id} className="hover:shadow-md transition-shadow">
                <CardHeader className="pb-2">
                  <div className="flex items-start justify-between">
                    <div className="flex items-center gap-2">
                      <BusinessIcon className="h-5 w-5 text-primary" />
                      <CardTitle className="text-base">{attachment.company_name}</CardTitle>
                    </div>
                    <Badge className={statusColors[attachment.status] || "bg-gray-100"}>
                      {attachment.status?.replace("_", " ")}
                    </Badge>
                  </div>
                  <CardDescription>
                    <PersonIcon className="h-4 w-4 inline mr-1" />
                    {attachment.students?.first_name} {attachment.students?.last_name}
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-3">
                  <div className="flex items-center gap-2 text-sm text-muted-foreground">
                    <CalendarTodayIcon className="h-4 w-4" />
                    <span>
                      {attachment.start_date
                        ? format(new Date(attachment.start_date), "MMM d")
                        : "N/A"}{" "}
                      -{" "}
                      {attachment.end_date
                        ? format(new Date(attachment.end_date), "MMM d, yyyy")
                        : "N/A"}
                    </span>
                  </div>

                  {attachment.status === "in_progress" && daysRemaining > 0 && (
                    <p className="text-sm text-muted-foreground">
                      {daysRemaining} days remaining
                    </p>
                  )}

                  {attachment.supervisor_name && (
                    <p className="text-sm">
                      <span className="text-muted-foreground">Supervisor:</span>{" "}
                      {attachment.supervisor_name}
                    </p>
                  )}

                  <div className="flex gap-2 pt-2">
                    <Button
                      variant="outline"
                      size="sm"
                      className="flex-1"
                      onClick={() => navigate(`/tvet/attachments/${attachment.id}/logbook`)}
                    >
                      <DescriptionIcon className="h-4 w-4 mr-1" />
                      Logbook
                    </Button>
                  </div>
                </CardContent>
              </Card>
            );
          })
        ) : (
          <EmptyState
            className="col-span-full"
            icon={BusinessIcon}
            title="No industry attachments found"
            description="Create an attachment to register a student for industry placement."
            actionLabel="Create first attachment"
            onAction={() => setIsCreateDialogOpen(true)}
          />
        )}
      </div>

      {/* Create Dialog */}
      <Dialog open={isCreateDialogOpen} onOpenChange={setIsCreateDialogOpen}>
        <DialogContent className="sm:max-w-[600px]">
          <DialogHeader>
            <DialogTitle>New Industry Attachment</DialogTitle>
            <DialogDescription>
              Register a student for industry placement
            </DialogDescription>
          </DialogHeader>
          <div className="grid gap-4 py-4">
            <div className="space-y-2">
              <Label htmlFor="student">Student ID *</Label>
              <Input
                id="student"
                placeholder="Enter student ID"
                value={formData.student_id}
                onChange={(e) => setFormData({ ...formData, student_id: e.target.value })}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="company">Company Name *</Label>
              <Input
                id="company"
                placeholder="e.g., Tech Solutions Ltd"
                value={formData.company_name}
                onChange={(e) => setFormData({ ...formData, company_name: e.target.value })}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="address">Company Address</Label>
              <Textarea
                id="address"
                placeholder="Company physical address..."
                value={formData.company_address}
                onChange={(e) => setFormData({ ...formData, company_address: e.target.value })}
              />
            </div>
            <div className="grid grid-cols-3 gap-4">
              <div className="space-y-2">
                <Label htmlFor="supervisor">Supervisor Name</Label>
                <Input
                  id="supervisor"
                  placeholder="Full name"
                  value={formData.supervisor_name}
                  onChange={(e) => setFormData({ ...formData, supervisor_name: e.target.value })}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="phone">Phone</Label>
                <Input
                  id="phone"
                  type="tel"
                  placeholder="+254..."
                  value={formData.supervisor_phone}
                  onChange={(e) => setFormData({ ...formData, supervisor_phone: e.target.value })}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="email">Email</Label>
                <Input
                  id="email"
                  type="email"
                  placeholder="supervisor@company.com"
                  value={formData.supervisor_email}
                  onChange={(e) => setFormData({ ...formData, supervisor_email: e.target.value })}
                />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="start">Start Date *</Label>
                <Input
                  id="start"
                  type="date"
                  value={formData.start_date}
                  onChange={(e) => setFormData({ ...formData, start_date: e.target.value })}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="end">End Date *</Label>
                <Input
                  id="end"
                  type="date"
                  value={formData.end_date}
                  onChange={(e) => setFormData({ ...formData, end_date: e.target.value })}
                />
              </div>
            </div>
          </div>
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
    </div>
  );
}
