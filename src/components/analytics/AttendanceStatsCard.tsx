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
        <CardTitle className="text-2xl sm:text-xl md:text-lg">Attendance Breakdown</CardTitle>
      </CardHeader>
      <CardContent className="space-y-6 sm:space-y-5 md:space-y-4">
        {stats.map((stat) => (
          <div key={stat.label} className="space-y-2.5 sm:space-y-2">
            <div className="flex justify-between text-base sm:text-sm">
              <span className="font-medium">{stat.label}</span>
              <span className="font-bold text-lg sm:text-base">{stat.value}%</span>
            </div>
            <Progress value={stat.value} className="h-3 sm:h-2.5 md:h-2" />
          </div>
        ))}
      </CardContent>
    </Card>
  );
}
