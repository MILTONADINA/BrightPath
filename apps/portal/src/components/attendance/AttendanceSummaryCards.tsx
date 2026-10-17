import Box from "@mui/material/Box";
import { useQuery } from "@tanstack/react-query";
import AccessTimeIcon from "@mui/icons-material/AccessTime";
import CancelIcon from "@mui/icons-material/Cancel";
import CheckCircleIcon from "@mui/icons-material/CheckCircle";
import PeopleIcon from "@mui/icons-material/People";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { fetchAttendanceWeeklySummary } from "@/lib/api/attendance";

export function AttendanceSummaryCards() {
  const { data: summary, isLoading, error } = useQuery({
    queryKey: ["attendance-summary"],
    queryFn: () => fetchAttendanceWeeklySummary(),
  });

  if (isLoading) {
    return (
      <Box sx={{ display: 'grid', gap: 2, gridTemplateColumns: { md: 'repeat(4, 1fr)' } }}>
        {[...Array(4)].map((_, i) => (
          <Skeleton key={i} sx={{ height: 128 }} />
        ))}
      </Box>
    );
  }

  // A failed weekly-summary read is not a week in which nobody attended.
  // Print "Unavailable", never a fabricated 0.
  const unavailable = Boolean(error) || !summary;
  const measured = (value: number | undefined) =>
    unavailable ? "Unavailable" : (value ?? 0);

  const cards = [
    {
      title: "Attendance Rate",
      value: unavailable ? "Unavailable" : `${summary?.attendanceRate ?? 0}%`,
      icon: PeopleIcon,
      description: "This week",
    },
    {
      title: "Present",
      value: measured(summary?.totalPresent),
      icon: CheckCircleIcon,
      description: "Students present",
    },
    {
      title: "Absent",
      value: measured(summary?.totalAbsent),
      icon: CancelIcon,
      description: "Students absent",
    },
    {
      title: "Late",
      value: measured(summary?.totalLate),
      icon: AccessTimeIcon,
      description: "Late arrivals",
    },
  ].map((card) =>
    unavailable ? { ...card, description: "Unable to load" } : card,
  );

  return (
    <Box sx={{ display: 'grid', gap: { xs: 2.5, sm: 2 }, gridTemplateColumns: { md: 'repeat(4, 1fr)' } }}>
      {cards.map((card) => (
        <Card key={card.title}>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: { sm: 1 } }}>
            <CardTitle sx={{ fontSize: { sm: '0.875rem' }, fontWeight: 500 }}>
              {card.title}
            </CardTitle>
            <card.icon sx={{ height: { md: 16 }, width: { md: 16 }, color: 'text.secondary', flexShrink: 0 }} />
          </CardHeader>
          <CardContent>
            <Box sx={{ fontSize: { lg: '1.125rem' }, fontWeight: 700 }}>
              {card.value}
            </Box>
            <Box component="p" sx={{ fontSize: { sm: '0.75rem' }, color: unavailable ? 'error.main' : 'text.secondary', mt: { sm: 0.5 } }}>
              {card.description}
            </Box>
          </CardContent>
        </Card>
      ))}
    </Box>
  );
}
