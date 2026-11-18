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
import { useIndustryAttachments, useCreateIndustryAttachment } from "@/hooks/useTvet";
import { CreateAttachmentDialog } from "./CreateAttachmentDialog";
import { useNavigate } from "react-router-dom";

import Box from "@mui/material/Box";
import { formatDbDate } from "@/lib/db-calendar-date";
import { calendarDayDistance, tenantToday } from "@/lib/date/tenant-day";
import { useTenantConfig } from "@/hooks/useTenantConfig";

const statusColors: Record<string, "default" | "secondary" | "destructive" | "outline" | "success" | "warning"> = {
  pending: "warning",
  approved: "secondary",
  ongoing: "success",
  completed: "outline",
  rejected: "destructive",
  cancelled: "destructive",
};

export default function IndustryAttachments() {
  const navigate = useNavigate();
  const { locale } = useTenantConfig();
  const today = tenantToday(locale.timezone);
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

  const { data: attachments, isLoading, error, } = useIndustryAttachments();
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
    inProgress: attachments?.filter((a) => a.status === "ongoing").length || 0,
    completed: attachments?.filter((a) => a.status === "completed").length || 0,
  };

  const handleCreate = () => {
    if (!formData.student_id || !formData.company_name || !formData.start_date || !formData.end_date) {
      return;
    }

    createMutation.mutate({
      student_id: formData.student_id,
      company_name: formData.company_name,
      // Drop blank optional fields so they become `undefined` rather than ""
      // — class-validator's @IsOptional only short-circuits on null/undefined,
      // so an empty string would still fail @IsEmail (supervisor_email).
      company_address: formData.company_address || undefined,
      supervisor_name: formData.supervisor_name || undefined,
      supervisor_phone: formData.supervisor_phone || undefined,
      supervisor_email: formData.supervisor_email || undefined,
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
        <CircularProgress size={32} sx={{ color: 'primary.main' }} />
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
          <SearchIcon sx={{ position: 'absolute', left: 12, top: '50%', transform: 'translateY(-50%)', height: 16, width: 16, color: 'text.secondary' }} />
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
              ? calendarDayDistance(today, attachment.end_date)
              : 0;

            return (
              <Card key={attachment.id} sx={{ transition: 'box-shadow .2s', '&:hover': { boxShadow: 3 } }}>
                <CardHeader sx={{ pb: 1 }}>
                  <Box sx={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between' }}>
                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                      <BusinessIcon sx={{ height: 20, width: 20, color: 'primary.main' }} />
                      <CardTitle sx={{ fontSize: '1rem' }}>{attachment.company_name}</CardTitle>
                    </Box>
                    <Badge variant={statusColors[attachment.status] || "outline"}>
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
                        ? formatDbDate(attachment.start_date, "MMM d")
                        : "N/A"}{" "}
                      -{" "}
                      {attachment.end_date
                        ? formatDbDate(attachment.end_date, "MMM d, yyyy")
                        : "N/A"}
                    </span>
                  </Box>

                  {attachment.status === "ongoing" && daysRemaining > 0 && (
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
                      onClick={() => { void navigate(`/tvet/attachments/${attachment.id}/logbook`); }}
                    >
                      <DescriptionIcon sx={{ height: 16, width: 16, mr: 0.5 }} />
                      Logbook
                    </Button>
                    <Button
                      variant="outline"
                      size="sm"
                      sx={{ flex: 1 }}
                      onClick={() => { void navigate(`/tvet/attachments/${attachment.id}/placement`); }}
                      aria-label={`Open placement detail for ${attachment.company_name}`}
                    >
                      Open detail
                    </Button>
                    <Button
                      variant="outline"
                      size="sm"
                      sx={{ flex: 1 }}
                      onClick={() => { void navigate(`/tvet/supervisor/placements/${attachment.id}/logbook`); }}
                    >
                      Supervisor logbook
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
      <CreateAttachmentDialog
        isOpen={isCreateDialogOpen}
        onOpenChange={setIsCreateDialogOpen}
        formData={formData}
        setFormData={setFormData}
        onCreate={handleCreate}
        isPending={createMutation.isPending}
      />
    </Box>
  );
}
