import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { onActivate } from "@/lib/a11y/activate";
import ChevronRightIcon from "@mui/icons-material/ChevronRight";
import ErrorIcon from "@mui/icons-material/Error";
import NotificationsIcon from "@mui/icons-material/Notifications";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { useRecentAlerts } from "@/hooks/useDashboardData";
import { Skeleton } from "@/components/ui/skeleton";

import { useNavigate } from "react-router-dom";
import { Box } from "@mui/material";
import { ErrorState } from "@/components/shared/ErrorState";

export function AlertsWidget() {
  const { data: alerts, isLoading, error, refetch } = useRecentAlerts();
  const navigate = useNavigate();

  // Calculate dynamic height based on alert count
  const alertCount = alerts?.length || 0;
  const _getMaxHeight = () => {
    if (alertCount === 0) return "auto";
    if (alertCount <= 2) return "auto"; // No scroll for 1-2 alerts
    if (alertCount <= 4) return "max-h-[280px] sm:max-h-[320px]"; // Medium height for 3-4 alerts
    return "max-h-[320px] sm:max-h-[400px] lg:max-h-[450px]"; // Full height for 5+ alerts
  };

  const handleAlertClick = () => {
    // Navigate to relevant page based on alert type
    // This can be expanded based on alert.type
    void navigate("/analytics"); // void: router navigation does not reject unhandled
  };

  if (isLoading) {
    return (
      <Card>
        <CardHeader sx={{ pb: { sm: 2 } }}>
          <CardTitle sx={{ fontSize: { md: '1.25rem' }, fontWeight: 700 }}>Alerts &amp; Notifications</CardTitle>
          <CardDescription sx={{ fontSize: { md: '0.875rem' } }}>Recent system alerts</CardDescription>
        </CardHeader>
        <CardContent>
          <Box sx={{ display: { md: 'flex' }, flexDirection: { md: 'column' }, gap: { md: 1.5 } }}>
            {[1, 2].map((i) => (
              <Skeleton key={i} sx={{ height: { md: 80 }, width: '100%' }} />
            ))}
          </Box>
        </CardContent>
      </Card>
    );
  }

  if (error) {
    return (
      <Card sx={{ height: '100%' }}>
        <CardHeader sx={{ pb: { sm: 2 } }}>
          <CardTitle sx={{ fontSize: { md: '1.25rem' }, fontWeight: 700 }}>Alerts &amp; Notifications</CardTitle>
          <CardDescription sx={{ fontSize: { md: '0.875rem' } }}>Recent system alerts requiring attention</CardDescription>
        </CardHeader>
        <CardContent>
          <ErrorState
            error={error}
            title="Alerts unavailable"
            message="We couldn't verify recent alerts."
            retry={() => void refetch()}
          />
        </CardContent>
      </Card>
    );
  }

  return (
    <Card sx={{ display: 'flex', flexDirection: 'column', height: '100%' }}>
      <CardHeader sx={{ pb: { sm: 2 } }}>
        <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: { md: 1 } }}>
          <Box sx={{ flex: 1, minWidth: 0 }}>
            <CardTitle sx={{ fontSize: { md: '1.25rem' }, fontWeight: 700 }}>Alerts &amp; Notifications</CardTitle>
            <CardDescription sx={{ fontSize: { md: '0.875rem' } }}>Recent system alerts requiring attention</CardDescription>
          </Box>
          {alertCount > 0 && (
            <Badge variant="destructive" sx={{ flexShrink: 0, fontSize: { md: '0.75rem' }, px: { md: 1 }, py: { md: 0.25 } }}>
              {alertCount}
            </Badge>
          )}
        </Box>
      </CardHeader>
      <CardContent sx={{ flex: 1, display: 'flex', flexDirection: 'column' }}>
        {alertCount === 0 ? (
          <Box sx={{ display: { md: 'flex' }, flexDirection: { md: 'column' }, alignItems: 'center', justifyContent: 'center', py: { md: 6 }, gap: { md: 2 } }}>
            <Box sx={{ height: { md: 80 }, width: { md: 80 }, borderRadius: '50%', bgcolor: 'grey.100', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              <NotificationsIcon sx={{ height: { md: 40 }, width: { md: 40 }, color: 'text.secondary' }} />
            </Box>
            <Box sx={{ textAlign: 'center', display: { md: 'flex' }, flexDirection: { md: 'column' }, gap: { md: 0.75 } }}>
              <Box component="p" sx={{ fontSize: { md: '1.125rem' }, fontWeight: 500 }}>All clear!</Box>
              <Box component="p" sx={{ fontSize: { md: '0.875rem' }, color: 'text.secondary' }}>No alerts at the moment</Box>
            </Box>
          </Box>
        ) : (
          <>
            <Box sx={{ overflow: 'auto', maxHeight: alertCount <= 2 ? 'auto' : alertCount <= 4 ? { xs: 280, sm: 320 } : { xs: 320, sm: 400, lg: 450 }, pr: alertCount > 2 ? { xs: 1.5, sm: 1 } : 0 }}>
              <Box sx={{ display: { md: 'flex' }, flexDirection: { md: 'column' }, gap: { md: 1.5 } }}>
                {alerts?.map((alert) => (
                  <Box
                    key={alert.id}
                    onClick={() => handleAlertClick()}
                    sx={{ display: 'flex', alignItems: 'flex-start', gap: { md: 1.5 }, p: { md: 2 }, border: 1, borderColor: 'divider', borderRadius: 2, transition: 'all 150ms', cursor: 'pointer', minHeight: { md: 'auto' }, '&:hover': { bgcolor: 'action.hover', borderColor: 'primary.main', boxShadow: 2, transform: 'translateY(-2px)' } }} role="button" tabIndex={0} onKeyDown={onActivate(() => { handleAlertClick() })}>
                    <ErrorIcon
                      sx={{ height: { xs: 36, sm: 28, md: 20 }, width: { xs: 36, sm: 28, md: 20 }, mt: { xs: 0.5, sm: 0.25 }, flexShrink: 0, transition: 'transform 300ms', color: alert.severity === 'high' ? 'error.main' : alert.severity === 'medium' ? 'warning.main' : 'info.main' }}
                    />
                    <Box sx={{ flex: 1, display: { md: 'flex' }, flexDirection: { md: 'column' }, gap: { md: 0.5 }, minWidth: 0 }}>
                      <Badge
                        variant={
                          alert.severity === "high"
                            ? "destructive"
                            : alert.severity === "medium"
                            ? "outline"
                            : "secondary"
                        }
                        sx={{ fontSize: { md: '0.75rem' }, px: { md: 1 }, py: { md: 0.25 } }}
                      >
                        {alert.type.replace("_", " ").toUpperCase()}
                      </Badge>
                      <Box component="p" sx={{ fontSize: { md: '0.875rem' }, wordBreak: 'break-word', lineHeight: 1.625 }}>
                        {alert.message}
                      </Box>
                    </Box>
                    <ChevronRightIcon sx={{ height: { md: 16 }, width: { md: 16 }, color: 'text.secondary', transition: 'all 150ms', flexShrink: 0, mt: 0.5 }} />
                  </Box>
                ))}
              </Box>
            </Box>

            {alertCount > 0 && (
              <Button
                variant="outline"
                sx={{ width: '100%', mt: { md: 2 }, fontSize: { md: '0.875rem' }, minHeight: { md: '40px' } }}
                onClick={() => { void navigate("/analytics"); /* void: router navigation does not reject unhandled */ }}
              >
                View All Alerts ({alertCount})
              </Button>
            )}
          </>
        )}
      </CardContent>
    </Card>
  );
}
