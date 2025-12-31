import { Card, CardContent } from "@/components/ui/card";
import SvgIconComponent from "@mui/icons-material/SvgIcon";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";

interface QuickStatsProps {
  stats: Array<{
    label: string;
    value: string | number;
    icon: SvgIconComponent;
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
      <div className="grid gap-6 sm:gap-5 md:gap-4 grid-cols-1 sm:grid-cols-2 lg:grid-cols-4">
        {[1, 2, 3, 4].map((i) => (
          <Card key={i}>
            <CardContent className="p-7 sm:p-6 md:p-5 lg:p-6">
              <Skeleton className="h-24 sm:h-22 md:h-20 w-full" />
            </CardContent>
          </Card>
        ))}
      </div>
    );
  }

  return (
    <div className="grid gap-6 sm:gap-5 md:gap-4 grid-cols-1 sm:grid-cols-2 lg:grid-cols-4">
      {stats.map((stat, index) => {
        const Icon = stat.icon;
        return (
          <Card key={index} className="hover:shadow-md transition-shadow touch-manipulation">
            <CardContent className="p-7 sm:p-6 md:p-5 lg:p-6">
              <div className="flex items-center justify-between gap-5 sm:gap-4 md:gap-3">
                <div className="space-y-3 sm:space-y-2.5 md:space-y-2 min-w-0 flex-1">
                  <p className="text-base sm:text-sm md:text-sm text-muted-foreground truncate">{stat.label}</p>
                  <p className="text-3xl sm:text-2xl md:text-2xl font-bold truncate">{stat.value}</p>
                  {stat.trend && (
                    <p
                      className={cn(
                        "text-base sm:text-sm md:text-xs font-medium",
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
                    "p-4 sm:p-3.5 md:p-3 rounded-full shrink-0",
                    stat.color || "bg-primary/10"
                  )}
                >
                  <Icon className={cn("h-8 w-8 sm:h-7 sm:w-7 md:h-6 md:w-6", stat.color || "text-primary")} />
                </div>
              </div>
            </CardContent>
          </Card>
        );
      })}
    </div>
  );
}