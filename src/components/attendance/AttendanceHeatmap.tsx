import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Calendar } from "lucide-react";
import { cn } from "@/lib/utils";

interface AttendanceHeatmapProps {
  studentId?: string;
  classId?: string;
}

export function AttendanceHeatmap({ studentId, classId }: AttendanceHeatmapProps) {
  // Mock data - in real app, fetch attendance records
  // Generate last 12 weeks of data
  const weeks = 12;
  const daysPerWeek = 5;

  const generateMockData = () => {
    const data = [];
    for (let week = 0; week < weeks; week++) {
      for (let day = 0; day < daysPerWeek; day++) {
        const random = Math.random();
        let status: "present" | "absent" | "late" | "none" = "present";
        
        if (random > 0.95) status = "absent";
        else if (random > 0.90) status = "late";
        else if (random > 0.85) status = "none";

        data.push({
          week,
          day,
          status,
          date: new Date(Date.now() - (weeks - week) * 7 * 24 * 60 * 60 * 1000 + day * 24 * 60 * 60 * 1000),
        });
      }
    }
    return data;
  };

  const attendanceData = generateMockData();

  const getColorClass = (status: string) => {
    switch (status) {
      case "present":
        return "bg-green-500 hover:bg-green-600";
      case "absent":
        return "bg-red-500 hover:bg-red-600";
      case "late":
        return "bg-yellow-500 hover:bg-yellow-600";
      case "none":
        return "bg-gray-200 hover:bg-gray-300 dark:bg-gray-700";
      default:
        return "bg-gray-100 hover:bg-gray-200";
    }
  };

  const days = ["Mon", "Tue", "Wed", "Thu", "Fri"];

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Calendar className="h-5 w-5" />
          Attendance Heatmap
        </CardTitle>
        <CardDescription>Visual representation of attendance patterns over time</CardDescription>
      </CardHeader>
      <CardContent>
        <div className="space-y-4">
          {/* Legend */}
          <div className="flex items-center gap-4 text-xs">
            <div className="flex items-center gap-2">
              <div className="h-3 w-3 bg-green-500 rounded" />
              <span>Present</span>
            </div>
            <div className="flex items-center gap-2">
              <div className="h-3 w-3 bg-yellow-500 rounded" />
              <span>Late</span>
            </div>
            <div className="flex items-center gap-2">
              <div className="h-3 w-3 bg-red-500 rounded" />
              <span>Absent</span>
            </div>
            <div className="flex items-center gap-2">
              <div className="h-3 w-3 bg-gray-200 dark:bg-gray-700 rounded" />
              <span>No Data</span>
            </div>
          </div>

          {/* Heatmap Grid */}
          <div className="overflow-x-auto">
            <div className="inline-block min-w-full">
              <div className="flex gap-1">
                {/* Day labels */}
                <div className="flex flex-col gap-1 mr-2">
                  <div className="h-4" /> {/* Spacer for week labels */}
                  {days.map((day) => (
                    <div key={day} className="h-4 text-xs text-muted-foreground flex items-center">
                      {day}
                    </div>
                  ))}
                </div>

                {/* Weeks */}
                {Array.from({ length: weeks }).map((_, weekIndex) => (
                  <div key={weekIndex} className="flex flex-col gap-1">
                    {/* Week number */}
                    <div className="h-4 text-xs text-muted-foreground text-center">
                      W{weeks - weekIndex}
                    </div>
                    {/* Days */}
                    {Array.from({ length: daysPerWeek }).map((_, dayIndex) => {
                      const dataPoint = attendanceData.find(
                        (d) => d.week === weekIndex && d.day === dayIndex
                      );
                      return (
                        <div
                          key={dayIndex}
                          className={cn(
                            "h-4 w-4 rounded-sm cursor-pointer transition-all",
                            getColorClass(dataPoint?.status || "none")
                          )}
                          title={dataPoint ? `${dataPoint.date.toLocaleDateString()}: ${dataPoint.status}` : "No data"}
                        />
                      );
                    })}
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}