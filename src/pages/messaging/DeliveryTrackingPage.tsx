/**
 * Delivery Tracking Page
 * Track message delivery status
 */

import MessageIcon from "@mui/icons-material/Message";
import { ErrorState } from "@/components/shared/ErrorState";
import CheckCircleIcon from "@mui/icons-material/CheckCircle";
import ScheduleIcon from "@mui/icons-material/Schedule";
import ErrorIcon from "@mui/icons-material/Error";
import CircularProgress from "@mui/material/CircularProgress";
import { PageHeader } from "@/components/shared/PageHeader";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { useDeliveryTracking } from "@/hooks/useDeliveryTracking";
import { useSearchParams } from "react-router-dom";
import { format } from "date-fns";
import { useTranslation } from "react-i18next";

export default function DeliveryTrackingPage() {
  const { t } = useTranslation('pages');
  const [searchParams] = useSearchParams();
  const messageId = searchParams.get("id") || undefined;
  const { deliveryStatus, isLoading, error } = useDeliveryTracking(messageId);

  if (isLoading) {
    return <div className="flex items-center justify-center min-h-[400px]"><CircularProgress className="h-8 w-8 animate-spin text-primary" /></div>;
  }


  // Error state
  if (error) {
    return (
      <ErrorState
        error={error}
        title="Failed to load"
        message="Please try again or contact support."
      />
    );
  }
  const statusColors: Record<string, string> = { sent: "bg-blue-100 text-blue-800", delivered: "bg-green-100 text-green-800", read: "bg-purple-100 text-purple-800", failed: "bg-red-100 text-red-800" };
  const channelColors: Record<string, string> = { email: "bg-blue-100 text-blue-800", sms: "bg-green-100 text-green-800", whatsapp: "bg-green-200 text-green-900" };

  if (!messageId) {
    return (
      <div className="space-y-6">
        <PageHeader title="Delivery Tracking" description="Track message delivery" />
        <Card>
          <CardContent className="text-center py-12 text-muted-foreground">
            <MessageIcon className="h-12 w-12 mx-auto mb-4 opacity-20" />
            <p>Enter a message ID to track</p>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <PageHeader title="Delivery Tracking" description={`Message: ${messageId}`} />

      <div className="grid gap-4 md:grid-cols-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Channel</CardTitle>
            <MessageIcon className="h-4 w-4 text-blue-500" />
          </CardHeader>
          <CardContent><Badge className={channelColors[deliveryStatus?.channel || ""] || ""}>{deliveryStatus?.channel || "-"}</Badge></CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Status</CardTitle>
            {deliveryStatus?.status === "delivered" || deliveryStatus?.status === "read" ? (
              <CheckCircleIcon className="h-4 w-4 text-green-500" />
            ) : deliveryStatus?.status === "failed" ? (
              <ErrorIcon className="h-4 w-4 text-red-500" />
            ) : (
              <ScheduleIcon className="h-4 w-4 text-blue-500" />
            )}
          </CardHeader>
          <CardContent><Badge className={statusColors[deliveryStatus?.status || ""] || ""}>{deliveryStatus?.status || "-"}</Badge></CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Delivered At</CardTitle>
            <ScheduleIcon className="h-4 w-4 text-green-500" />
          </CardHeader>
          <CardContent><div className="text-sm">{deliveryStatus?.deliveredAt ? format(new Date(deliveryStatus.deliveredAt), "MMM d, h:mm a") : "-"}</div></CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Read At</CardTitle>
            <CheckCircleIcon className="h-4 w-4 text-purple-500" />
          </CardHeader>
          <CardContent><div className="text-sm">{deliveryStatus?.readAt ? format(new Date(deliveryStatus.readAt), "MMM d, h:mm a") : "-"}</div></CardContent>
        </Card>
      </div>

      {deliveryStatus?.errorMessage && (
        <Card className="border-red-200 bg-red-50">
          <CardHeader><CardTitle className="text-red-700">Error</CardTitle></CardHeader>
          <CardContent><p className="text-red-600">{deliveryStatus.errorMessage}</p></CardContent>
        </Card>
      )}
    </div>
  );
}
