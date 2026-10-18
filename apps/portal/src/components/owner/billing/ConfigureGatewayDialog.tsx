import { useState } from "react";
import { Box } from "@mui/material";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { toast } from "sonner";
import { upsertPaymentGateway } from "@/lib/api/settings/payment-gateways";

export interface ConfigureGatewayMethod {
  id: string;
  name: string;
  setupFields?: string[];
}

interface ConfigureGatewayDialogProps {
  method: ConfigureGatewayMethod | null;
  provider: string;
  /** Current enablement state — preserved on save so configuring never flips it. */
  isEnabled: boolean;
  onClose: () => void;
  onSaved: () => void;
}

/** Turn a human field label ("Consumer Secret") into a config key ("consumer_secret"). */
function fieldKey(label: string): string {
  return label
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "");
}

/**
 * Credential-entry dialog for a payment gateway. Persists the secret fields via
 * POST /finance/settings/gateways/:provider (encrypted at rest, preserve-on-empty
 * so blank fields keep the stored value). tenant_id is derived server-side.
 */
export function ConfigureGatewayDialog({
  method,
  provider,
  isEnabled,
  onClose,
  onSaved,
}: ConfigureGatewayDialogProps) {
  const [values, setValues] = useState<Record<string, string>>({});
  const [isSubmitting, setIsSubmitting] = useState(false);
  const fields = method?.setupFields ?? [];

  const handleSave = async () => {
    if (!method) return;
    const config: Record<string, unknown> = {};
    for (const f of fields) {
      const v = values[f]?.trim();
      if (v) config[fieldKey(f)] = v;
    }
    setIsSubmitting(true);
    try {
      await upsertPaymentGateway(provider, { config, is_enabled: isEnabled });
      toast.success(`${method.name} configured`);
      setValues({});
      onSaved();
      onClose();
    } catch {
      toast.error(`Failed to save ${method.name} configuration`);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <Dialog open={!!method} onOpenChange={(open) => !open && onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Configure {method?.name}</DialogTitle>
          <DialogDescription>
            Enter the gateway credentials. They are encrypted at rest and never
            shown again — leave a field blank to keep its stored value.
          </DialogDescription>
        </DialogHeader>

        <Box sx={{ display: "flex", flexDirection: "column", gap: 2, py: 1 }}>
          {fields.map((f) => (
            <Box key={f} sx={{ display: "flex", flexDirection: "column", gap: 1 }}>
              <Label htmlFor={`gw-${fieldKey(f)}`}>{f}</Label>
              <Input
                id={`gw-${fieldKey(f)}`}
                type="password"
                autoComplete="off"
                placeholder={`Enter ${f}`}
                value={values[f] ?? ""}
                onChange={(e) =>
                  setValues((prev) => ({ ...prev, [f]: e.target.value }))
                }
              />
            </Box>
          ))}
        </Box>

        <DialogFooter>
          <Button variant="outline" onClick={onClose} disabled={isSubmitting}>
            Cancel
          </Button>
          <Button onClick={() => { void handleSave(); /* handleSave catches its own errors */ }} disabled={isSubmitting}>
            Save Configuration
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
