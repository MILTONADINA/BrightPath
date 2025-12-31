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
import { toast } from "@/hooks/use-toast";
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
import { supabase } from "@/integrations/supabase/client";

export function QuickActions() {
  const navigate = useNavigate();
  const { canPerformAction } = useCapabilities();
  const [attendanceDialogOpen, setAttendanceDialogOpen] = useState(false);
  const [selectedClass, setSelectedClass] = useState<string>("");

  // Fetch classes for attendance marking
  const { data: classes } = useQuery({
    queryKey: ["class-sections"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("class_sections")
        .select("id, name")
        .order("name");
      
      if (error) throw error;
      return data;
    },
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
    navigate(`/attendance/mark/${selectedClass}`);
  };

  const handleAddStudent = () => {
    navigate("/students", { state: { openAddDialog: true } });
  };

  const handleEnterGrades = () => {
    navigate("/grades");
    toast({
      title: "Select an assessment",
      description: "Choose an assessment to enter grades",
    });
  };

  const handleCreateInvoice = () => {
    navigate("/fees", { state: { action: "create" } });
  };

  const handleRecordPayment = () => {
    navigate("/fees", { state: { action: "payment" } });
  };

  const actions = [
    {
      icon: PersonAddIcon,
      label: "Add Student",
      description: "Register new student",
      onClick: handleAddStudent,
      color: "text-blue-500",
      action: "manage_students",
    },
    {
      icon: CalendarTodayIcon,
      label: "Mark Attendance",
      description: "Record today's attendance",
      onClick: handleMarkAttendance,
      color: "text-green-500",
      action: "mark_attendance",
    },
    {
      icon: DescriptionIcon,
      label: "Create Invoice",
      description: "Generate fee invoice",
      onClick: handleCreateInvoice,
      color: "text-yellow-500",
      action: "create_invoices",
    },
    {
      icon: MenuBookIcon,
      label: "Enter Grades",
      description: "Record student grades",
      onClick: handleEnterGrades,
      color: "text-purple-500",
      action: "enter_grades_own",
    },
    {
      icon: AttachMoneyIcon,
      label: "Record Payment",
      description: "Log fee payment",
      onClick: handleRecordPayment,
      color: "text-emerald-500",
      action: "record_payments",
    },
    {
      icon: PeopleIcon,
      label: "View Analytics",
      description: "Access reports & insights",
      onClick: () => navigate("/analytics"),
      color: "text-orange-500",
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
        <CardHeader className="pb-5 sm:pb-4">
          <CardTitle className="text-4xl sm:text-3xl md:text-2xl font-bold">Quick Actions</CardTitle>
          <CardDescription className="text-xl sm:text-lg md:text-sm">Common tasks and shortcuts for your role</CardDescription>
        </CardHeader>
        <CardContent>
          {availableActions.length === 0 ? (
            <div className="text-center py-16 sm:py-12 md:py-10 text-muted-foreground">
              <p className="text-2xl sm:text-xl md:text-lg lg:text-base">No quick actions available for your role</p>
            </div>
          ) : (
            <div className="grid gap-6 sm:gap-5 md:gap-4 grid-cols-1 sm:grid-cols-2 lg:grid-cols-3">
              {availableActions.map((action, index) => {
                const Icon = action.icon;
                return (
                  <Button
                    key={index}
                    variant="outline"
                    className="group h-auto flex-col items-start gap-5 sm:gap-4 md:gap-3 p-8 sm:p-7 md:p-6 lg:p-5 hover:border-primary/50 hover:bg-primary/5 hover-3d btn-interactive min-h-[140px] sm:min-h-[120px] md:min-h-[100px] lg:min-h-[88px] touch-manipulation"
                    onClick={action.onClick}
                  >
                    <div className="flex items-center justify-between w-full">
                      <Icon className={`h-12 w-12 sm:h-10 sm:w-10 md:h-8 md:w-8 lg:h-6 lg:w-6 ${action.color} icon-pulse`} />
                      <ArrowForwardIcon className="h-9 w-9 sm:h-8 sm:w-8 md:h-7 md:w-7 lg:h-5 lg:w-5 text-muted-foreground group-hover:text-primary group-hover:translate-x-1 transition-all" />
                    </div>
                    <div className="text-left w-full">
                      <p className="font-semibold text-2xl sm:text-xl md:text-lg lg:text-base">{action.label}</p>
                      <p className="text-xl sm:text-lg md:text-base lg:text-sm text-muted-foreground mt-2 sm:mt-1.5 md:mt-1">
                        {action.description}
                      </p>
                    </div>
                  </Button>
                );
              })}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Attendance Class Selection Dialog */}
      <Dialog open={attendanceDialogOpen} onOpenChange={setAttendanceDialogOpen}>
        <DialogContent className="max-w-lg sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="text-3xl sm:text-2xl md:text-xl">Mark Attendance</DialogTitle>
            <DialogDescription className="text-xl sm:text-lg md:text-base lg:text-sm">
              Select a class to mark attendance for today
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-6 sm:space-y-5 md:space-y-4 py-6 sm:py-5 md:py-4">
            <Select value={selectedClass} onValueChange={setSelectedClass}>
              <SelectTrigger className="min-h-[56px] sm:min-h-[52px] md:min-h-[48px] lg:min-h-[40px] text-xl sm:text-lg md:text-base">
                <SelectValue placeholder="Select a class" />
              </SelectTrigger>
              <SelectContent>
                {classes?.map((cls) => (
                  <SelectItem key={cls.id} value={cls.id} className="text-xl sm:text-lg md:text-base py-4 sm:py-3 md:py-2">
                    {cls.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <div className="flex flex-col sm:flex-row gap-4 sm:gap-3 md:gap-2 justify-end">
              <Button
                variant="outline"
                className="min-h-[56px] sm:min-h-[52px] md:min-h-[48px] lg:min-h-[40px] px-8 sm:px-6 md:px-5 lg:px-4 text-xl sm:text-lg md:text-base w-full sm:w-auto touch-manipulation"
                onClick={() => setAttendanceDialogOpen(false)}
              >
                Cancel
              </Button>
              <Button 
                onClick={handleAttendanceSubmit}
                className="min-h-[56px] sm:min-h-[52px] md:min-h-[48px] lg:min-h-[40px] px-8 sm:px-6 md:px-5 lg:px-4 text-xl sm:text-lg md:text-base w-full sm:w-auto touch-manipulation"
              >
                Continue
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}
