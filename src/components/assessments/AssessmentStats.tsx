import { useQuery } from "@tanstack/react-query";
import AccessTimeIcon from "@mui/icons-material/AccessTime";
import AssignmentIcon from "@mui/icons-material/Assignment";
import CheckCircleIcon from "@mui/icons-material/CheckCircle";
import ErrorIcon from "@mui/icons-material/Error";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

export default function AssessmentStats() {
  const { data: stats } = useQuery({
    queryKey: ["assessment-stats"],
    queryFn: async () => {
      const { data: assessments } = await supabase
        .from("assessments")
        .select("id, status, workflow_status");

      const total = assessments?.length || 0;
      const completed = assessments?.filter(a => a.workflow_status === "released").length || 0;
      const pending = assessments?.filter(a => a.workflow_status === "draft").length || 0;
      const inReview = assessments?.filter(a => 
        a.workflow_status === "hod_review" || a.workflow_status === "exam_review"
      ).length || 0;

      return { total, completed, pending, inReview };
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
    <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
      {statCards.map((stat) => {
        const Icon = stat.icon;
        return (
          <Card key={stat.title}>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">{stat.title}</CardTitle>
              <Icon className={`h-4 w-4 ${stat.color}`} />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{stat.value}</div>
            </CardContent>
          </Card>
        );
      })}
    </div>
  );
}
