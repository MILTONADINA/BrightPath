import { useQuery } from "@tanstack/react-query";
import AccessTimeIcon from "@mui/icons-material/AccessTime";
import CancelIcon from "@mui/icons-material/Cancel";
import CheckCircleIcon from "@mui/icons-material/CheckCircle";
import PeopleIcon from "@mui/icons-material/People";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { startOfWeek, endOfWeek } from "date-fns";
import { ATTENDANCE_STATUS_VALUES } from "@/lib/constants/attendance";

export function AttendanceSummaryCards() {
  const { data: summary, isLoading } = useQuery({
    queryKey: ["attendance-summary"],
    queryFn: async () => {
      const weekStart = startOfWeek(new Date());
      const weekEnd = endOfWeek(new Date());

      const { data: sessions } = await supabase
        .from("attendance_sessions")
        .select(
          `
          id,
          date,
          attendance_records(
            status
          )
        `
        )
        .gte("date", weekStart.toISOString().split("T")[0])
        .lte("date", weekEnd.toISOString().split("T")[0]);

      let totalPresent = 0;
      let totalAbsent = 0;
      let totalLate = 0;
      let totalRecords = 0;

      sessions?.forEach(
        (session: {
          id: string;
          date: string;
          attendance_records: Array<{ status: string }> | null;
        }) => {
          session.attendance_records?.forEach((record: { status: string }) => {
            totalRecords++;
            if (record.status === ATTENDANCE_STATUS_VALUES.PRESENT)
              totalPresent++;
            if (record.status === ATTENDANCE_STATUS_VALUES.ABSENT)
              totalAbsent++;
            if (record.status === ATTENDANCE_STATUS_VALUES.LATE) totalLate++;
          });
        }
      );

      const attendanceRate =
        totalRecords > 0 ? Math.round((totalPresent / totalRecords) * 100) : 0;

      return {
        totalRecords,
        totalPresent,
        totalAbsent,
        totalLate,
        attendanceRate,
      };
    },
  });

  if (isLoading) {
    return (
      <div className="grid gap-4 md:grid-cols-4">
        {[...Array(4)].map((_, i) => (
          <Skeleton key={i} className="h-32" />
        ))}
      </div>
    );
  }

  const cards = [
    {
      title: "Attendance Rate",
      value: `${summary?.attendanceRate || 0}%`,
      icon: PeopleIcon,
      description: "This week",
    },
    {
      title: "Present",
      value: summary?.totalPresent || 0,
      icon: CheckCircleIcon,
      description: "Students present",
    },
    {
      title: "Absent",
      value: summary?.totalAbsent || 0,
      icon: CancelIcon,
      description: "Students absent",
    },
    {
      title: "Late",
      value: summary?.totalLate || 0,
      icon: AccessTimeIcon,
      description: "Late arrivals",
    },
  ];

  return (
    <div className="grid gap-5 sm:gap-4 md:grid-cols-4">
      {cards.map((card) => (
        <Card key={card.title}>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-3 sm:pb-2">
            <CardTitle className="text-base sm:text-sm font-medium">
              {card.title}
            </CardTitle>
            <card.icon className="h-6 w-6 sm:h-5 sm:w-5 md:h-4 md:w-4 text-muted-foreground shrink-0" />
          </CardHeader>
          <CardContent>
            <div className="text-3xl sm:text-2xl md:text-xl lg:text-lg font-bold">
              {card.value}
            </div>
            <p className="text-sm sm:text-xs text-muted-foreground mt-2 sm:mt-1">
              {card.description}
            </p>
          </CardContent>
        </Card>
      ))}
    </div>
  );
}
