import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";

export function AttendanceStatsCard() {
  const stats = [
    { label: "Present", value: 92.3, color: "bg-green-500" },
    { label: "Absent", value: 5.2, color: "bg-red-500" },
    { label: "Late", value: 2.5, color: "bg-yellow-500" },
  ];

  return (
    <Card>
      <CardHeader>
        <CardTitle>Attendance Breakdown</CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        {stats.map((stat) => (
          <div key={stat.label} className="space-y-2">
            <div className="flex justify-between text-sm">
              <span>{stat.label}</span>
              <span className="font-medium">{stat.value}%</span>
            </div>
            <Progress value={stat.value} className="h-2" />
          </div>
        ))}
      </CardContent>
    </Card>
  );
}