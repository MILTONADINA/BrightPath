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
import Box from "@mui/material/Box";

export default function DeliveryTrackingPage() {
  const { t } = useTranslation('pages');
  const [searchParams] = useSearchParams();
  const messageId = searchParams.get("id") || undefined;
  const { deliveryStatus, isLoading, error } = useDeliveryTracking(messageId);

  if (isLoading) {
    return <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: '400px' }}><CircularProgress sx={{ height: 32, width: 32, animation: 'spin 1s linear infinite', color: 'primary.main' }} /></Box>;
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
      <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
        <PageHeader title="Delivery Tracking" description="Track message delivery" />
        <Card>
          <CardContent sx={{ textAlign: 'center', py: 6, color: 'text.secondary' }}>
            <MessageIcon sx={{ height: 48, width: 48, mx: 'auto', mb: 2, opacity: 0.2 }} />
            <p>Enter a message ID to track</p>
          </CardContent>
        </Card>
      </Box>
    );
  }

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
      <PageHeader title="Delivery Tracking" description={`Message: ${messageId}`} />

      <Box sx={{ gridTemplateColumns: { md: 'repeat(4, 1fr)' } ,  display: 'grid', gap: 2 }}>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Channel</CardTitle>
            <MessageIcon sx={{ height: 16, width: 16, color: 'primary.main' }} />
          </CardHeader>
          <CardContent><Badge className={channelColors[deliveryStatus?.channel || ""] || ""}>{deliveryStatus?.channel || "-"}</Badge></CardContent>
        </Card>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Status</CardTitle>
            {deliveryStatus?.status === "delivered" || deliveryStatus?.status === "read" ? (
              <CheckCircleIcon sx={{ height: 16, width: 16, color: 'success.main' }} />
            ) : deliveryStatus?.status === "failed" ? (
              <ErrorIcon sx={{ height: 16, width: 16, color: 'error.main' }} />
            ) : (
              <ScheduleIcon sx={{ height: 16, width: 16, color: 'primary.main' }} />
            )}
          </CardHeader>
          <CardContent><Badge className={statusColors[deliveryStatus?.status || ""] || ""}>{deliveryStatus?.status || "-"}</Badge></CardContent>
        </Card>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Delivered At</CardTitle>
            <ScheduleIcon sx={{ height: 16, width: 16, color: 'success.main' }} />
          </CardHeader>
          <CardContent><Box sx={{ fontSize: '0.875rem' }}>{deliveryStatus?.deliveredAt ? format(new Date(deliveryStatus.deliveredAt), "MMM d, h:mm a") : "-"}</Box></CardContent>
        </Card>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Read At</CardTitle>
            <CheckCircleIcon sx={{ height: 16, width: 16, color: 'secondary.main' }} />
          </CardHeader>
          <CardContent><Box sx={{ fontSize: '0.875rem' }}>{deliveryStatus?.readAt ? format(new Date(deliveryStatus.readAt), "MMM d, h:mm a") : "-"}</Box></CardContent>
        </Card>
      </Box>

      {deliveryStatus?.errorMessage && (
        <Card sx={{ bgcolor: 'error.light', borderColor: 'error.light', border: 1 }}>
          <CardHeader><CardTitle sx={{ color: 'error.main' }}>Error</CardTitle></CardHeader>
          <CardContent><Box component="p" sx={{ color: 'error.main' }}>{deliveryStatus.errorMessage}</Box></CardContent>
        </Card>
      )}
    </Box>
  );
}
