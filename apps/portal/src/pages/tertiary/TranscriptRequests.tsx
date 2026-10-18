/**
 * Transcript Requests
 * Request and track academic transcripts
 */

import { useState } from "react";
import { ErrorState } from "@/components/shared/ErrorState";
import AddIcon from "@mui/icons-material/Add";
import DescriptionIcon from "@mui/icons-material/Description";
import DownloadIcon from "@mui/icons-material/Download";
import LocalShippingIcon from "@mui/icons-material/LocalShipping";
import EmailIcon from "@mui/icons-material/Email";
import CircularProgress from "@mui/material/CircularProgress";
import Alert from "@mui/material/Alert";
import AlertTitle from "@mui/material/AlertTitle";
import { PageHeader } from "@/components/shared/PageHeader";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { useAuth } from "@/contexts/AuthContext";
import { RequestTranscriptDialog } from "./RequestTranscriptDialog";
import { useTranscriptRequests, useRequestTranscript } from "@/hooks/useCourseCredits";
import { toast } from "sonner";
import { format } from "date-fns";
import { useTenantConfig } from '@/hooks/useTenantConfig';

import Box from "@mui/material/Box";

interface _TranscriptRequest {
  id: string;
  transcript_type: "official" | "unofficial" | "sealed";
  purpose?: string;
  recipient_name?: string;
  recipient_address?: string;
  delivery_method?: "email" | "mail" | "pickup";
  copies_requested: number;
  status: "pending" | "processing" | "ready" | "delivered" | "cancelled";
  fee_amount: string;
  fee_paid: boolean;
  created_at: string;
}

const statusColors: Record<string, "default" | "secondary" | "destructive" | "outline" | "success" | "warning"> = {
  pending: "warning",
  processing: "secondary",
  ready: "success",
  delivered: "outline",
  cancelled: "destructive",
};

const typeLabels: Record<string, string> = {
  official: "Official Transcript",
  unofficial: "Unofficial Transcript",
  sealed: "Sealed Transcript",
};

const deliveryIcons: Record<string, React.ElementType> = {
  email: EmailIcon,
  mail: LocalShippingIcon,
  pickup: DownloadIcon,
};

export default function TranscriptRequests() {

  const { user, } = useAuth();
  const { formatCurrency } = useTenantConfig();
  const [isRequestDialogOpen, setIsRequestDialogOpen] = useState(false);
  const [formData, setFormData] = useState({
    transcript_type: "official" as "official" | "unofficial" | "sealed",
    purpose: "",
    recipient_name: "",
    recipient_address: "",
    delivery_method: "email" as "email" | "mail" | "pickup",
    copies_requested: 1,
  });

  // Use existing hooks instead of inline queries
  const { data: requests, isLoading, error, } = useTranscriptRequests(user?.id);
  const createMutation = useRequestTranscript();

  const _resetForm = () => {
    setFormData({
      transcript_type: "official",
      purpose: "",
      recipient_name: "",
      recipient_address: "",
      delivery_method: "email",
      copies_requested: 1,
    });
  };

  const handleSubmit = () => {
    if (!user?.id) {
      toast.error("Sign in again before requesting a transcript");
      return;
    }
    if (!formData.purpose) {
      toast.error("Please specify the purpose");
      return;
    }
    createMutation.mutate({ ...formData, student_id: user.id });
  };

  if (isLoading) {
    return (
      <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: '400px' }}>
        <CircularProgress size={32} sx={{ color: 'primary.main' }} />
      </Box>
    );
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
  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
      <PageHeader
        title="Transcript Requests"
        description="Request official and unofficial academic transcripts"
      />

      <Alert severity="info">
        <AlertTitle>Coming soon</AlertTitle>
        Submitting transcript requests is not yet available. The request queue
        and online submission will be enabled in an upcoming release.
      </Alert>

      {/* Summary Cards */}
      <Box sx={{ gridTemplateColumns: { md: 'repeat(4, 1fr)' } ,  display: 'grid', gap: 2 }}>
        <Card>
          <CardHeader sx={{ pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Total Requests</CardTitle>
          </CardHeader>
          <CardContent>
            <Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>{requests?.length || 0}</Box>
          </CardContent>
        </Card>
        <Card>
          <CardHeader sx={{ pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500, color: 'warning.main' }}>Pending</CardTitle>
          </CardHeader>
          <CardContent>
            <Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'yellow.600' }}>
              {requests?.filter((r) => r.status === "pending").length || 0}
            </Box>
          </CardContent>
        </Card>
        <Card>
          <CardHeader sx={{ pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500, color: 'success.main' }}>Ready</CardTitle>
          </CardHeader>
          <CardContent>
            <Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'green.600' }}>
              {requests?.filter((r) => r.status === "ready").length || 0}
            </Box>
          </CardContent>
        </Card>
        <Card>
          <CardHeader sx={{ pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500, color: 'text.secondary' }}>Delivered</CardTitle>
          </CardHeader>
          <CardContent>
            <Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'gray.600' }}>
              {requests?.filter((r) => r.status === "delivered").length || 0}
            </Box>
          </CardContent>
        </Card>
      </Box>

      {/* Actions */}
      <Box sx={{ display: 'flex', justifyContent: 'flex-end' }}>
        <Button disabled>
          <AddIcon sx={{ mr: 1, height: 16, width: 16 }} />
          Request Transcript
        </Button>
      </Box>

      {/* Requests Table */}
      <Card>
        <CardHeader>
          <CardTitle>My Transcript Requests</CardTitle>
          <CardDescription>Track your transcript request history</CardDescription>
        </CardHeader>
        <CardContent>
          {requests && requests.length > 0 ? (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Type</TableHead>
                  <TableHead>Purpose</TableHead>
                  <TableHead sx={{ textAlign: 'center' }}>Copies</TableHead>
                  <TableHead>Delivery</TableHead>
                  <TableHead sx={{ textAlign: 'center' }}>Fee</TableHead>
                  <TableHead sx={{ textAlign: 'center' }}>Status</TableHead>
                  <TableHead>Date</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {requests.map((request) => {
                  const DeliveryIcon = deliveryIcons[request.delivery_method || "email"];
                  return (
                    <TableRow key={request.id}>
                      <TableCell sx={{ fontWeight: 500 }}>
                        {typeLabels[request.transcript_type]}
                      </TableCell>
                      <TableCell sx={{ maxWidth: '150px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                        {request.purpose || "-"}
                      </TableCell>
                      <TableCell sx={{ textAlign: 'center' }}>{request.copies_requested}</TableCell>
                      <TableCell>
                        <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
                          {DeliveryIcon && <DeliveryIcon sx={{ height: 16, width: 16 }} />}
                          <Box component="span" sx={{ textTransform: 'capitalize' }}>{request.delivery_method}</Box>
                        </Box>
                      </TableCell>
                      <TableCell sx={{ textAlign: 'center' }}>
                        <Badge variant={request.fee_paid ? "default" : "secondary"}>
                          {formatCurrency(request.fee_amount)}
                        </Badge>
                      </TableCell>
                      <TableCell sx={{ textAlign: 'center' }}>
                        <Badge variant={statusColors[request.status]}>
                          {request.status}
                        </Badge>
                      </TableCell>
                      <TableCell>
                        {format(new Date(request.created_at), "MMM d, yyyy")}
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          ) : (
            <Box sx={{ textAlign: 'center', py: 6, color: 'text.secondary' }}>
              <DescriptionIcon sx={{ height: 48, width: 48, mx: 'auto', mb: 2, opacity: 0.2 }} />
              <p>No transcript requests yet</p>
              <Button
                variant="outline"
                sx={{ mt: 2 }}
                disabled
              >
                Request your first transcript
              </Button>
            </Box>
          )}
        </CardContent>
      </Card>

      {/* Request Dialog */}
      <RequestTranscriptDialog
        isOpen={isRequestDialogOpen}
        onOpenChange={setIsRequestDialogOpen}
        formData={formData}
        setFormData={setFormData}
        onSubmit={handleSubmit}
        isPending={createMutation.isPending}
      />
    </Box>
  );
}
