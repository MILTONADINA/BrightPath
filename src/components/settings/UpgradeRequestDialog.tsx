import { useState } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client.ts";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { useToast } from "@/hooks/use-toast";
import { Loader2 } from "lucide-react";
import type { PlanInstance } from "@/types/common";

interface PlanTemplate {
  id: string;
  name: string;
  status: string;
  pricing: {
    base_monthly?: number;
    [key: string]: unknown;
  };
  features: unknown;
  parameters: unknown;
}

type UpgradeRequestDialogProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  currentPlan: PlanInstance | null;
};

export function UpgradeRequestDialog({
  open,
  onOpenChange,
  currentPlan,
}: UpgradeRequestDialogProps) {
  const { profile } = useAuth();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [selectedTemplate, setSelectedTemplate] = useState<string>("");
  const [reason, setReason] = useState("");

  // Fetch available plan templates
  const { data: templates, isLoading } = useQuery({
    queryKey: ["available-templates"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("plan_templates")
        .select(`
          id,
          name,
          status,
          pricing,
          features,
          parameters,
          created_at
        `)
        .eq("status", "active")
        .order("name")
        .limit(20);

      if (error) throw error;
      return data || [];
    },
  });

  const submitRequest = useMutation({
    mutationFn: async () => {
      const { error } = await supabase.from("upgrade_requests").insert({
        tenant_id: profile?.tenant_id,
        requested_by: profile?.id,
        current_plan_id: currentPlan?.id,
        requested_template_id: selectedTemplate || null,
        reason: reason,
        status: "pending",
      });

      if (error) throw error;
    },
    onSuccess: () => {
      toast({
        title: "Request submitted",
        description: "Your upgrade request has been sent to the vendor for review",
      });
      queryClient.invalidateQueries({ queryKey: ["upgrade-requests"] });
      onOpenChange(false);
      setSelectedTemplate("");
      setReason("");
    },
    onError: (error: Error) => {
      toast({
        title: "Error",
        description: error.message,
        variant: "destructive",
      });
    },
  });

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Request Plan Upgrade</DialogTitle>
          <DialogDescription>
            Submit a request to upgrade your subscription plan
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          <div className="space-y-2">
            <Label>Current Plan</Label>
            <div className="flex items-center gap-2">
              <Badge variant="outline">{currentPlan?.template?.name || "Free"}</Badge>
            </div>
          </div>

          <div className="space-y-2">
            <Label htmlFor="new-plan">Requested Plan (Optional)</Label>
            <Select value={selectedTemplate} onValueChange={setSelectedTemplate}>
              <SelectTrigger id="new-plan">
                <SelectValue placeholder="Select a plan or request custom" />
              </SelectTrigger>
              <SelectContent>
                {templates?.map((template) => (
                  <SelectItem key={template.id} value={template.id}>
                    {template.name}
                    {typeof template.pricing === 'object' && template.pricing !== null && 'base_monthly' in template.pricing && (
                      <span className="text-muted-foreground ml-2">
                        - KES {Number((template.pricing as Record<string, unknown>).base_monthly).toLocaleString()}/mo
                      </span>
                    )}
                  </SelectItem>
                ))}
                <SelectItem value="custom">Custom Plan</SelectItem>
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-2">
            <Label htmlFor="reason">Reason for Upgrade</Label>
            <Textarea
              id="reason"
              placeholder="Tell us what features or capacity you need..."
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              rows={4}
            />
            <p className="text-xs text-muted-foreground">
              Describe your needs and our team will review your request
            </p>
          </div>

          <Button
            onClick={() => submitRequest.mutate()}
            disabled={submitRequest.isPending || !reason}
            className="w-full"
          >
            {submitRequest.isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
            Submit Request
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
