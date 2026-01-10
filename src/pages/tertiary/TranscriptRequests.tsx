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
      <div className="flex items-center justify-center min-h-[400px]">
        <CircularProgress className="h-8 w-8 animate-spin text-primary" />
      </div>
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
    <div className="space-y-6">
      <PageHeader
        title="Transcript Requests"
        description="Request official and unofficial academic transcripts"
      />

      {/* Summary Cards */}
      <div className="grid gap-4 md:grid-cols-4">
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium">Total Requests</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{requests?.length || 0}</div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-yellow-600">Pending</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-yellow-600">
              {requests?.filter((r) => r.status === "pending").length || 0}
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-green-600">Ready</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-green-600">
              {requests?.filter((r) => r.status === "ready").length || 0}
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-gray-600">Delivered</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-gray-600">
              {requests?.filter((r) => r.status === "delivered").length || 0}
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Actions */}
      <div className="flex justify-end">
        <Button onClick={() => setIsRequestDialogOpen(true)}>
          <AddIcon className="mr-2 h-4 w-4" />
          Request Transcript
        </Button>
      </div>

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
                  <TableHead className="text-center">Copies</TableHead>
                  <TableHead>Delivery</TableHead>
                  <TableHead className="text-center">Fee</TableHead>
                  <TableHead className="text-center">Status</TableHead>
                  <TableHead>Date</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {requests.map((request) => {
                  const DeliveryIcon = deliveryIcons[request.delivery_method || "email"];
                  return (
                    <TableRow key={request.id}>
                      <TableCell className="font-medium">
                        {typeLabels[request.transcript_type]}
                      </TableCell>
                      <TableCell className="max-w-[150px] truncate">
                        {request.purpose || "-"}
                      </TableCell>
                      <TableCell className="text-center">{request.copies_requested}</TableCell>
                      <TableCell>
                        <div className="flex items-center gap-1">
                          {DeliveryIcon && <DeliveryIcon className="h-4 w-4" />}
                          <span className="capitalize">{request.delivery_method}</span>
                        </div>
                      </TableCell>
                      <TableCell className="text-center">
                        <Badge variant={request.fee_paid ? "default" : "secondary"}>
                          KES {request.fee_amount}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-center">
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
            <div className="text-center py-12 text-muted-foreground">
              <DescriptionIcon className="h-12 w-12 mx-auto mb-4 opacity-20" />
              <p>No transcript requests yet</p>
              <Button
                variant="outline"
                className="mt-4"
                onClick={() => setIsRequestDialogOpen(true)}
              >
                Request your first transcript
              </Button>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Request Dialog */}
      <Dialog open={isRequestDialogOpen} onOpenChange={setIsRequestDialogOpen}>
        <DialogContent className="sm:max-w-[500px]">
          <DialogHeader>
            <DialogTitle>Request Transcript</DialogTitle>
            <DialogDescription>
              Submit a new transcript request
            </DialogDescription>
          </DialogHeader>
          <div className="grid gap-4 py-4">
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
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
              </div>
              <div className="space-y-2">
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
              </div>
            </div>
            <div className="space-y-2">
              <Label>Purpose *</Label>
              <Input
                placeholder="e.g., Graduate school application"
                value={formData.purpose}
                onChange={(e) => setFormData({ ...formData, purpose: e.target.value })}
              />
            </div>
            <div className="space-y-2">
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
            </div>
            {formData.delivery_method === "mail" && (
              <>
                <div className="space-y-2">
                  <Label>Recipient Name</Label>
                  <Input
                    placeholder="Name of recipient/institution"
                    value={formData.recipient_name}
                    onChange={(e) => setFormData({ ...formData, recipient_name: e.target.value })}
                  />
                </div>
                <div className="space-y-2">
                  <Label>Mailing Address</Label>
                  <Textarea
                    placeholder="Full postal address"
                    value={formData.recipient_address}
                    onChange={(e) => setFormData({ ...formData, recipient_address: e.target.value })}
                  />
                </div>
              </>
            )}
          </div>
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
    </div>
  );
}
