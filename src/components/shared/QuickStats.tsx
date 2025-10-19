import { Card, CardContent } from "@/components/ui/card";
import { LucideIcon } from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";

interface QuickStatsProps {
  stats: Array<{
    label: string;
    value: string | number;
    icon: LucideIcon;
    trend?: {
      value: number;
      isPositive: boolean;
    };
    color?: string;
  }>;
  isLoading?: boolean;
}

export function QuickStats({ stats, isLoading }: QuickStatsProps) {
  if (isLoading) {
    return (
      <div className="grid gap-4 sm:gap-4 grid-cols-1 sm:grid-cols-2 lg:grid-cols-4">
        {[1, 2, 3, 4].map((i) => (
          <Card key={i}>
            <CardContent className="p-5 sm:p-5 lg:p-6">
              <Skeleton className="h-20 sm:h-20 w-full" />
            </CardContent>
          </Card>
        ))}
      </div>
    );
  }

  return (
    <div className="grid gap-4 sm:gap-4 grid-cols-1 sm:grid-cols-2 lg:grid-cols-4">
      {stats.map((stat, index) => {
        const Icon = stat.icon;
        return (
          <Card key={index} className="hover:shadow-md transition-shadow">
            <CardContent className="p-5 sm:p-5 lg:p-6">
              <div className="flex items-center justify-between gap-4 sm:gap-3">
                <div className="space-y-2 sm:space-y-2 min-w-0 flex-1">
                  <p className="text-sm sm:text-sm text-muted-foreground truncate">{stat.label}</p>
                  <p className="text-2xl sm:text-2xl font-bold truncate">{stat.value}</p>
                  {stat.trend && (
                    <p
                      className={cn(
                        "text-sm sm:text-xs font-medium",
                        stat.trend.isPositive ? "text-green-600" : "text-red-600"
                      )}
                    >
                      {stat.trend.isPositive ? "+" : ""}
                      {stat.trend.value}%
                    </p>
                  )}
                </div>
                <div
                  className={cn(
                    "p-3 sm:p-3 rounded-full shrink-0",
                    stat.color || "bg-primary/10"
                  )}
                >
                  <Icon className={cn("h-6 w-6 sm:h-6 sm:w-6", stat.color || "text-primary")} />
                </div>
              </div>
            </CardContent>
          </Card>
        );
      })}
    </div>
  );
}