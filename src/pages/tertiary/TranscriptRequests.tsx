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
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { useAuth } from "@/contexts/AuthContext";
import { useTranscriptRequests, useRequestTranscript } from "@/hooks/useCourseCredits";
import { toast } from "sonner";
import { format } from "date-fns";
import { useTranslation } from "react-i18next";
import Box from "@mui/material/Box";

interface TranscriptRequest {
  id: string;
  transcript_type: "official" | "unofficial" | "sealed";
  purpose?: string;
  recipient_name?: string;
  recipient_address?: string;
  delivery_method?: "email" | "mail" | "pickup";
  copies_requested: number;
  status: "pending" | "processing" | "ready" | "delivered" | "cancelled";
  fee_amount: number;
  fee_paid: boolean;
  created_at: string;
}

const statusColors: Record<string, string> = {
  pending: "bg-yellow-100 text-yellow-800",
  processing: "bg-blue-100 text-blue-800",
  ready: "bg-green-100 text-green-800",
  delivered: "bg-gray-100 text-gray-800",
  cancelled: "bg-red-100 text-red-800",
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
  const { t } = useTranslation('pages');
  const { user, error: authError } = useAuth();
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
  const { data: requests, isLoading, error: requestsError } = useTranscriptRequests(user?.id);
  const createMutation = useRequestTranscript();

  const resetForm = () => {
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
    if (!formData.purpose) {
      toast.error("Please specify the purpose");
      return;
    }
    createMutation.mutate(formData);
  };

  if (isLoading) {
    return (
      <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: '400px' }}>
        <CircularProgress sx={{ height: 32, width: 32, animation: 'spin 1s linear infinite', color: 'primary.main' }} />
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
        <Button onClick={() => setIsRequestDialogOpen(true)}>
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
                          KES {request.fee_amount}
                        </Badge>
                      </TableCell>
                      <TableCell sx={{ textAlign: 'center' }}>
                        <Badge className={statusColors[request.status]}>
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
                onClick={() => setIsRequestDialogOpen(true)}
              >
                Request your first transcript
              </Button>
            </Box>
          )}
        </CardContent>
      </Card>

      {/* Request Dialog */}
      <Dialog open={isRequestDialogOpen} onOpenChange={setIsRequestDialogOpen}>
        <DialogContent sx={{ maxWidth: { sm: '500px' } }}>
          <DialogHeader>
            <DialogTitle>Request Transcript</DialogTitle>
            <DialogDescription>
              Submit a new transcript request
            </DialogDescription>
          </DialogHeader>
          <Box sx={{ display: 'grid', gap: 2, py: 2 }}>
            <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 2 }}>
              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                <Label>Transcript Type</Label>
                <Select
                  value={formData.transcript_type}
                  onValueChange={(value: "official" | "unofficial" | "sealed") =>
                    setFormData({ ...formData, transcript_type: value })
                  }
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="official">Official (KES 500)</SelectItem>
                    <SelectItem value="unofficial">Unofficial (KES 200)</SelectItem>
                    <SelectItem value="sealed">Sealed (KES 500)</SelectItem>
                  </SelectContent>
                </Select>
              </Box>
              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                <Label>Number of Copies</Label>
                <Input
                  type="number"
                  min={1}
                  max={10}
                  value={formData.copies_requested}
                  onChange={(e) =>
                    setFormData({ ...formData, copies_requested: parseInt(e.target.value) || 1 })
                  }
                />
              </Box>
            </Box>
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
              <Label>Purpose *</Label>
              <Input
                placeholder="e.g., Graduate school application"
                value={formData.purpose}
                onChange={(e) => setFormData({ ...formData, purpose: e.target.value })}
              />
            </Box>
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
              <Label>Delivery Method</Label>
              <Select
                value={formData.delivery_method}
                onValueChange={(value: "email" | "mail" | "pickup") =>
                  setFormData({ ...formData, delivery_method: value })
                }
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="email">Email</SelectItem>
                  <SelectItem value="mail">Postal Mail</SelectItem>
                  <SelectItem value="pickup">Pickup</SelectItem>
                </SelectContent>
              </Select>
            </Box>
            {formData.delivery_method === "mail" && (
              <>
                <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                  <Label>Recipient Name</Label>
                  <Input
                    placeholder="Name of recipient/institution"
                    value={formData.recipient_name}
                    onChange={(e) => setFormData({ ...formData, recipient_name: e.target.value })}
                  />
                </Box>
                <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                  <Label>Mailing Address</Label>
                  <Textarea
                    placeholder="Full postal address"
                    value={formData.recipient_address}
                    onChange={(e) => setFormData({ ...formData, recipient_address: e.target.value })}
                  />
                </Box>
              </>
            )}
          </Box>
          <DialogFooter>
            <Button variant="outline" onClick={() => setIsRequestDialogOpen(false)}>
              Cancel
            </Button>
            <Button onClick={handleSubmit} disabled={createMutation.isPending}>
              {createMutation.isPending ? "Submitting..." : "Submit Request"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </Box>
  );
}
