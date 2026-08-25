import { useState, useEffect } from "react";
import ErrorIcon from "@mui/icons-material/Error";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Alert, AlertDescription } from "@/components/ui/alert";
import Box from "@mui/material/Box";
import type { ConsentRecordWithStudent } from "@/hooks/useParentalConsent";

interface ConsentType {
  key: string;
  title: string;
  description: string;
  required: boolean;
}

interface ConsentDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  studentId: string | null;
  studentName: string;
  currentConsents: ConsentRecordWithStudent[];
  consentTypes: ConsentType[];
  onSubmit: (consents: { student_id: string; consent_type: string; granted: boolean }[]) => Promise<void>;
  isLoading: boolean;
}

export function ConsentDialog({
  open,
  onOpenChange,
  studentId,
  studentName,
  currentConsents,
  consentTypes,
  onSubmit,
  isLoading,
}: ConsentDialogProps) {
  const [consents, setConsents] = useState<Record<string, boolean>>({});

  useEffect(() => {
    if (open && studentId) {
      const initial: Record<string, boolean> = {};
      consentTypes.forEach((ct) => {
        const existing = currentConsents.find(
          (c) => c.student_id === studentId && c.consent_type === ct.key
        );
        initial[ct.key] = existing?.granted ?? false;
      });
      setConsents(initial);
    }
  }, [open, studentId, currentConsents, consentTypes]);

  const handleSubmit = async () => {
    if (!studentId) return;
    const data = consentTypes.map((ct) => ({
      student_id: studentId,
      consent_type: ct.key,
      granted: consents[ct.key] ?? false,
    }));
    await onSubmit(data);
    onOpenChange(false);
  };

  const requiredMissing = consentTypes.filter((ct) => ct.required && !consents[ct.key]);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent sx={{ maxWidth: { sm: 'lg' } }}>
        <DialogHeader>
          <DialogTitle>Consent Preferences for {studentName}</DialogTitle>
          <DialogDescription>Review and update consent preferences. Required items must be granted.</DialogDescription>
        </DialogHeader>
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2, py: 2, maxHeight: '60vh', overflow: 'auto' }}>
          {consentTypes.map((ct) => (
            <Box key={ct.key} sx={{ display: 'flex', alignItems: 'flex-start', gap: 1.5, p: 1.5, border: 1, borderColor: 'divider', borderRadius: '8px' }}>
              <Checkbox
                id={ct.key}
                checked={consents[ct.key] ?? false}
                onCheckedChange={(checked) => setConsents({ ...consents, [ct.key]: checked === true })}
              />
              <Box sx={{ flex: 1 }}>
                <Label htmlFor={ct.key} sx={{ fontWeight: 500, cursor: 'pointer' }}>
                  {ct.title}
                  {ct.required && <Badge variant="destructive" sx={{ ml: 1, fontSize: '0.75rem' }}>Required</Badge>}
                </Label>
                <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary', mt: 0.5 }}>{ct.description}</Box>
              </Box>
            </Box>
          ))}
        </Box>
        {requiredMissing.length > 0 && (
          <Alert variant="destructive">
            <ErrorIcon sx={{ height: 16, width: 16 }} />
            <AlertDescription>Required consents must be granted: {requiredMissing.map((c) => c.title).join(", ")}</AlertDescription>
          </Alert>
        )}
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button>
          <Button onClick={() => void handleSubmit()} disabled={isLoading || requiredMissing.length > 0}>
            {isLoading ? "Saving..." : "Save Preferences"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
