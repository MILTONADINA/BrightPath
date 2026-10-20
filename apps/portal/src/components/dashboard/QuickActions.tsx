import React from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import ArrowForwardIcon from "@mui/icons-material/ArrowForward";
import AttachMoneyIcon from "@mui/icons-material/AttachMoney";
import CalendarTodayIcon from "@mui/icons-material/CalendarToday";
import DescriptionIcon from "@mui/icons-material/Description";
import MenuBookIcon from "@mui/icons-material/MenuBook";
import PeopleIcon from "@mui/icons-material/People";
import PersonAddIcon from "@mui/icons-material/PersonAdd";
import { Button } from "@/components/ui/button";
import { useNavigate } from "react-router-dom";
import { useCapabilities } from "@/hooks/useCapabilities";
import { toast } from "@/hooks/useToast";
import { useState } from "react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useQuery } from "@tanstack/react-query";
import { fetchClassSections } from "@/lib/api/classes";
import { Box } from "@mui/material";

export const QuickActions = React.memo(function QuickActions() {
  const navigate = useNavigate();
  const { canPerformAction } = useCapabilities();
  const [attendanceDialogOpen, setAttendanceDialogOpen] = useState(false);
  const [selectedClass, setSelectedClass] = useState<string>("");

  // Fetch classes for attendance marking
  const { data: classes } = useQuery({
    queryKey: ["class-sections"],
    queryFn: () => fetchClassSections(),
    enabled: canPerformAction("mark_attendance"),
  });

  const handleMarkAttendance = () => {
    if (!classes || classes.length === 0) {
      toast({
        title: "No classes available",
        description: "Please create classes first in Academic Setup",
        variant: "destructive",
      });
      return;
    }
    setAttendanceDialogOpen(true);
  };

  const handleAttendanceSubmit = () => {
    if (!selectedClass) {
      toast({
        title: "Select a class",
        description: "Please select a class to mark attendance",
        variant: "destructive",
      });
      return;
    }
    void navigate(`/attendance/mark/${selectedClass}`); // void: router navigation does not reject unhandled
  };

  const handleAddStudent = () => {
    void navigate("/students", { state: { openAddDialog: true } }); // void: router navigation does not reject unhandled
  };

  const handleEnterGrades = () => {
    void navigate("/grades/manager"); // void: router navigation does not reject unhandled
    toast({
      title: "Select an assessment",
      description: "Choose an assessment to enter grades",
    });
  };

  const handleCreateInvoice = () => {
    void navigate("/finance/invoices", { state: { action: "create" } }); // void: router navigation does not reject unhandled
  };

  const handleRecordPayment = () => {
    void navigate("/finance/payments", { state: { action: "payment" } }); // void: router navigation does not reject unhandled
  };

  const actions = [
    {
      icon: PersonAddIcon,
      label: "Add Student",
      description: "Register new student",
      onClick: handleAddStudent,
      color: "primary.main",
      action: "manage_students",
    },
    {
      icon: CalendarTodayIcon,
      label: "Mark Attendance",
      description: "Record today's attendance",
      onClick: handleMarkAttendance,
      color: "success.main",
      action: "mark_attendance",
    },
    {
      icon: DescriptionIcon,
      label: "Create Invoice",
      description: "Generate fee invoice",
      onClick: handleCreateInvoice,
      color: "warning.main",
      action: "create_invoices",
    },
    {
      icon: MenuBookIcon,
      label: "Enter Grades",
      description: "Record student grades",
      onClick: handleEnterGrades,
      color: "secondary.main",
      action: "enter_grades_own",
    },
    {
      icon: AttachMoneyIcon,
      label: "Record Payment",
      description: "Log fee payment",
      onClick: handleRecordPayment,
      color: "success.dark",
      action: "record_payments",
    },
    {
      icon: PeopleIcon,
      label: "View Analytics",
      description: "Access reports & insights",
      onClick: () => navigate("/analytics"),
      color: "warning.dark",
      action: "view_school_analytics",
    },
  ];

  // Filter actions based on user capabilities
  const availableActions = actions.filter(action =>
    canPerformAction(action.action)
  );

  return (
    <>
      <Card>
        <CardHeader sx={{ pb: { sm: 2 } }}>
          <CardTitle sx={{ fontSize: { md: '1.5rem' }, fontWeight: 700 }}>Quick Actions</CardTitle>
          <CardDescription sx={{ fontSize: { md: '0.875rem' } }}>Common tasks and shortcuts for your role</CardDescription>
        </CardHeader>
        <CardContent>
          {availableActions.length === 0 ? (
            <Box sx={{ textAlign: 'center', py: { md: 5 }, color: 'text.secondary' }}>
              <Box component="p" sx={{ fontSize: { lg: '1rem' } }}>No quick actions available for your role</Box>
            </Box>
          ) : (
            <Box sx={{ display: 'grid', gap: { md: 2 }, gridTemplateColumns: { lg: 'repeat(3, 1fr)' } }}>
              {availableActions.map((action) => {
                const Icon = action.icon;
                return (
                  <Button
                    key={action.label}
                    variant="outline"
                    sx={{ height: 'auto', flexDirection: 'column', alignItems: 'flex-start', gap: { md: 1.5 }, p: { lg: 2.5 }, minHeight: { lg: '88px' }, '&:hover': { borderColor: 'primary.light', bgcolor: 'action.hover' } }}
                    onClick={action.onClick}
                  >
                    <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', width: '100%' }}>
                      <Icon sx={{ height: { xs: 48, sm: 40, md: 32, lg: 24 }, width: { xs: 48, sm: 40, md: 32, lg: 24 }, color: action.color }} />
                      <ArrowForwardIcon sx={{ height: { lg: 20 }, width: { lg: 20 }, color: 'text.secondary', transition: 'all 150ms' }} />
                    </Box>
                    <Box sx={{ textAlign: 'left', width: '100%' }}>
                      <Box component="p" sx={{ fontWeight: 600, fontSize: { lg: '1rem' } }}>{action.label}</Box>
                      <Box component="p" sx={{ fontSize: { lg: '0.875rem' }, color: 'text.secondary', mt: { md: 0.5 } }}>
                        {action.description}
                      </Box>
                    </Box>
                  </Button>
                );
              })}
            </Box>
          )}
        </CardContent>
      </Card>

      {/* Attendance Class Selection Dialog */}
      <Dialog open={attendanceDialogOpen} onOpenChange={setAttendanceDialogOpen}>
        <DialogContent sx={{ maxWidth: { sm: 'md' } }}>
          <DialogHeader>
            <DialogTitle sx={{ fontSize: { md: '1.25rem' } }}>Mark Attendance</DialogTitle>
            <DialogDescription sx={{ fontSize: { lg: '0.875rem' } }}>
              Select a class to mark attendance for today
            </DialogDescription>
          </DialogHeader>
          <Box sx={{ display: { md: 'flex' }, flexDirection: { md: 'column' }, gap: { md: 2 }, py: { md: 2 } }}>
            <Select value={selectedClass} onValueChange={setSelectedClass}>
              <SelectTrigger sx={{ minHeight: { lg: '40px' }, fontSize: { md: '1rem' } }}>
                <SelectValue placeholder="Select a class" />
              </SelectTrigger>
              <SelectContent>
                {classes?.map((cls) => (
                  <SelectItem key={cls.id} value={cls.id} sx={{ fontSize: { md: '1rem' }, py: { md: 1 } }}>
                    {cls.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Box sx={{ display: 'flex', flexDirection: { sm: 'row' }, gap: { md: 1 }, justifyContent: 'flex-end' }}>
              <Button
                variant="outline"
                sx={{ minHeight: { lg: '40px' }, px: { lg: 2 }, fontSize: { md: '1rem' }, width: { sm: 'auto' } }}
                onClick={() => setAttendanceDialogOpen(false)}
              >
                Cancel
              </Button>
              <Button
                onClick={handleAttendanceSubmit}
                sx={{ minHeight: { lg: '40px' }, px: { lg: 2 }, fontSize: { md: '1rem' }, width: { sm: 'auto' } }}
              >
                Continue
              </Button>
            </Box>
          </Box>
        </DialogContent>
      </Dialog>
    </>
  );
});
