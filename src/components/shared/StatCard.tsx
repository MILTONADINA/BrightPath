import { Card, CardContent, CardHeader } from "@/components/ui/card";
import SvgIconComponent from "@mui/icons-material/SvgIcon";
import { cn } from "@/lib/utils";

interface StatCardProps {
  title: string;
  value: string | number;
  icon: SvgIconComponent;
  description?: string;
  trend?: {
    value: number;
    isPositive: boolean;
  };
  iconColor?: string;
  iconBgColor?: string;
}

export function StatCard({
  title,
  value,
  icon: Icon,
  description,
  trend,
  iconColor = "text-primary",
  iconBgColor = "bg-primary/10",
}: StatCardProps) {
  return (
    <Card className="group transition-all duration-300 hover:shadow-lg hover:-translate-y-1 animate-fade-in cursor-pointer">
      <CardHeader className="pb-2">
        <div className="flex items-center justify-between">
          <p className="text-sm font-medium text-muted-foreground transition-colors group-hover:text-foreground">
            {title}
          </p>
          <div className={cn(
            "flex h-10 w-10 items-center justify-center rounded-lg transition-all duration-300 group-hover:scale-110",
            iconBgColor
          )}>
            <Icon className={cn("h-5 w-5 transition-transform duration-300 group-hover:scale-110", iconColor)} />
          </div>
        </div>
      </CardHeader>
      <CardContent>
        <div className="space-y-1">
          <p className="text-3xl font-bold transition-colors">{value}</p>
          {description && (
            <p className="text-xs text-muted-foreground">{description}</p>
          )}
          {trend && (
            <div className="flex items-center gap-1 text-xs">
              <span
                className={cn(
                  "font-medium inline-flex items-center gap-0.5",
                  trend.isPositive ? "text-success" : "text-destructive"
                )}
              >
                <span className="text-lg leading-none">
                  {trend.isPositive ? "↑" : "↓"}
                </span>
                {Math.abs(trend.value)}%
              </span>
              <span className="text-muted-foreground">from last period</span>
            </div>
          )}
        </div>
      </CardContent>
    </Card>
  );
}
