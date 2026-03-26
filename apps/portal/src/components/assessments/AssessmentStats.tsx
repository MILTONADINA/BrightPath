import { useQuery } from "@tanstack/react-query";
import Box from "@mui/material/Box";
import { fetchAssessmentWorkflowStats } from "@/lib/api/grades";
import AccessTimeIcon from "@mui/icons-material/AccessTime";
import AssignmentIcon from "@mui/icons-material/Assignment";
import CheckCircleIcon from "@mui/icons-material/CheckCircle";
import ErrorIcon from "@mui/icons-material/Error";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

export default function AssessmentStats() {
  const { data: stats } = useQuery({
    queryKey: ["assessment-stats"],
    queryFn: async () => {
      return fetchAssessmentWorkflowStats();
    },
  });

  const statCards = [
    {
      title: "Total Assessments",
      value: stats?.total || 0,
      icon: AssignmentIcon,
      color: "text-blue-500",
    },
    {
      title: "Completed",
      value: stats?.completed || 0,
      icon: CheckCircleIcon,
      color: "text-green-500",
    },
    {
      title: "Pending",
      value: stats?.pending || 0,
      icon: AccessTimeIcon,
      color: "text-yellow-500",
    },
    {
      title: "In Review",
      value: stats?.inReview || 0,
      icon: ErrorIcon,
      color: "text-orange-500",
    },
  ];

  return (
    <Box sx={{ display: 'grid', gap: 2, gridTemplateColumns: { xs: '1fr', md: 'repeat(2, 1fr)', lg: 'repeat(4, 1fr)' } }}>
      {statCards.map((stat) => {
        const Icon = stat.icon;
        return (
          <Card key={stat.title}>
            <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
              <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>{stat.title}</CardTitle>
              <Icon className={`h-4 w-4 ${stat.color}`} />
            </CardHeader>
            <CardContent>
              <Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>{stat.value}</Box>
            </CardContent>
          </Card>
        );
      })}
    </Box>
  );
}
