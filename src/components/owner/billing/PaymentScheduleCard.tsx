import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import AccessTimeIcon from "@mui/icons-material/AccessTime";
import AttachMoneyIcon from "@mui/icons-material/AttachMoney";
import CalendarTodayIcon from "@mui/icons-material/CalendarToday";
import { Badge } from "@/components/ui/badge";
import { format, addMonths } from "date-fns";
import { PlanInstance } from "@/types/common";

interface PaymentScheduleCardProps {
  subscription?: PlanInstance;
}

export function PaymentScheduleCard({ subscription }: PaymentScheduleCardProps) {
  // Generate next 6 billing dates
  const upcomingBillings = Array.from({ length: 6 }, (_, i) => {
    const date = addMonths(new Date(), i + 1);
    return {
      date,
      amount: subscription?.monthly_price || 10000,
      status: i === 0 ? "upcoming" : "scheduled",
    };
  });

  return (
    <Card>
      <CardHeader>
        <CardTitle>Payment Schedule</CardTitle>
        <CardDescription>
          Upcoming billing dates for your subscription
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        {/* Current Billing Info */}
        <div className="bg-primary/5 p-4 rounded-lg space-y-2">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <CalendarTodayIcon className="h-4 w-4" />
              <span className="font-medium">Current Billing Cycle</span>
            </div>
            <Badge>Active</Badge>
          </div>
          <div className="grid grid-cols-2 gap-4 text-sm">
            <div>
              <p className="text-muted-foreground">Start Date</p>
              <p className="font-medium">{format(new Date(), "MMM d, yyyy")}</p>
            </div>
            <div>
              <p className="text-muted-foreground">Next Billing</p>
              <p className="font-medium">
                {format(addMonths(new Date(), 1), "MMM d, yyyy")}
              </p>
            </div>
          </div>
        </div>

        {/* Upcoming Billings */}
        <div className="space-y-3">
          <h4 className="text-sm font-medium">Upcoming Payments</h4>
          {upcomingBillings.map((billing, i) => (
            <div
              key={i}
              className="flex items-center justify-between p-3 border rounded-lg hover:bg-muted/50 transition-colors"
            >
              <div className="flex items-center gap-3">
                <div className={`p-2 rounded-full ${
                  billing.status === "upcoming" 
                    ? "bg-primary/10 text-primary" 
                    : "bg-muted"
                }`}>
                  <AccessTimeIcon className="h-4 w-4" />
                </div>
                <div>
                  <p className="font-medium">
                    {format(billing.date, "MMMM d, yyyy")}
                  </p>
                  <p className="text-sm text-muted-foreground">
                    {billing.status === "upcoming" ? "Next payment" : "Scheduled"}
                  </p>
                </div>
              </div>
              <div className="text-right">
                <p className="font-semibold">
                  {new Intl.NumberFormat("en-KE", {
                    style: "currency",
                    currency: "KES",
                  }).format(billing.amount)}
                </p>
                {billing.status === "upcoming" && (
                  <Badge variant="outline" className="text-xs">
                    <AttachMoneyIcon className="mr-1 h-3 w-3" />
                    Auto-pay
                  </Badge>
                )}
              </div>
            </div>
          ))}
        </div>

        {/* Annual Summary */}
        <div className="border-t pt-4">
          <div className="flex items-center justify-between text-sm">
            <span className="text-muted-foreground">
              Annual commitment (12 months)
            </span>
            <span className="font-bold text-lg">
              {new Intl.NumberFormat("en-KE", {
                style: "currency",
                currency: "KES",
              }).format((subscription?.monthly_price || 10000) * 12)}
            </span>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
