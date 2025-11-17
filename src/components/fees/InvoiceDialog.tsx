import { useState } from "react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useCreateInvoice } from "@/hooks/useInvoices";
import { prodConsole } from "@/lib/production-logger";
import { useStudents } from "@/hooks/useStudents";
import { useTerms } from "@/hooks/useAcademicData";
import { useFeeProfiles } from "@/hooks/useFees";
import { supabase } from "@/integrations/supabase/client";
import { Plus, Trash2 } from "lucide-react";
import type { FeeProfile } from "@/types/database";

interface CreateInvoiceDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function CreateInvoiceDialog({ open, onOpenChange }: CreateInvoiceDialogProps) {
  const createMutation = useCreateInvoice();
  const { data: students } = useStudents();
  const { data: terms } = useTerms();
  const { data: feeProfiles } = useFeeProfiles();

  const [formData, setFormData] = useState({
    student_id: "",
    term_id: "",
    due_date: "",
    notes: "",
  });

  const [items, setItems] = useState<Array<{ description: string; amount: number; fee_profile_id?: string }>>([
    { description: "", amount: 0 },
  ]);

  const addItem = () => {
    setItems([...items, { description: "", amount: 0 }]);
  };

  const removeItem = (index: number) => {
    setItems(items.filter((_, i) => i !== index));
  };

  const updateItem = (index: number, field: string, value: string | number | undefined) => {
    const newItems = [...items];
    newItems[index] = { ...newItems[index], [field]: value };
    setItems(newItems);
  };

  const applyFeeProfile = (index: number, profileId: string) => {
    const profile = feeProfiles?.find((p: FeeProfile) => p.id === profileId);
    if (profile) {
      updateItem(index, "description", profile.name);
      updateItem(index, "amount", Number(profile.amount));
      updateItem(index, "fee_profile_id", profileId);
    }
  };

  const [sendNotification, setSendNotification] = useState(true);
  const [sendEmail, setSendEmail] = useState(true);
  const [sendSMS, setSendSMS] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!formData.student_id || !formData.term_id || items.length === 0) {
      return;
    }

    const result = await createMutation.mutateAsync({
      student_id: formData.student_id,
      term_id: formData.term_id,
      due_date: formData.due_date,
      notes: formData.notes,
      items,
    });

    // Send notifications if requested
    if (sendNotification && result?.invoice_number) {
      try {
        // Fetch invoice details to get student/parent info
        const { data: invoiceData } = await supabase
          .from("invoices")
          .select(`
            *,
            students(
              profiles(id, email, full_name),
              guardian_email,
              guardian_phone,
              guardian_name
            ),
            terms(name)
          `)
          .eq("invoice_number", result.invoice_number)
          .maybeSingle();

        if (invoiceData) {
          type StudentWithProfile = {
            profiles?: { id: string; email?: string; full_name?: string } | null;
            guardian_email?: string | null;
            guardian_phone?: string | null;
            guardian_name?: string | null;
          };
          type TermData = { name?: string } | null;

          const student = invoiceData.students as StudentWithProfile | null;
          const parentEmail = student?.guardian_email || student?.profiles?.email;
          const parentPhone = student?.guardian_phone;
          const parentProfileId = student?.profiles?.id;
          const studentName = student?.profiles?.full_name || "Student";
          const termName = (invoiceData.terms as TermData)?.name || "";

          // Send email notification
          if (sendEmail && parentEmail && parentProfileId) {
            try {
              await supabase.functions.invoke("send-email", {
                body: {
                  recipientId: parentProfileId,
                  templateName: "invoice_created",
                  variables: {
                    student_name: studentName,
                    invoice_number: result.invoice_number,
                    total_amount: invoiceData.total_amount.toLocaleString(),
                    due_date: invoiceData.due_date ? new Date(invoiceData.due_date).toLocaleDateString() : "N/A",
                    term_name: termName,
                    school_name: "School",
                  },
                },
              });
            } catch (emailError) {
              prodConsole.error("Failed to send invoice email:", emailError);
            }
          }

          // Send SMS notification
          if (sendSMS && parentPhone) {
            try {
              await supabase.functions.invoke("send-sms", {
                body: {
                  to: parentPhone,
                  message: `New invoice ${result.invoice_number} for ${studentName}. Amount: ${invoiceData.total_amount.toLocaleString()} KES. Due: ${invoiceData.due_date ? new Date(invoiceData.due_date).toLocaleDateString() : "N/A"}`,
                },
              });
            } catch (smsError) {
              prodConsole.error("Failed to send invoice SMS:", smsError);
            }
          }
        }
      } catch (notificationError) {
        prodConsole.error("Failed to send notifications:", notificationError);
        // Don't fail invoice creation if notifications fail
      }
    }

    // Reset form
    setFormData({
      student_id: "",
      term_id: "",
      due_date: "",
      notes: "",
    });
    setItems([{ description: "", amount: 0 }]);
    setSendNotification(true);
    setSendEmail(true);
    setSendSMS(false);
    onOpenChange(false);
  };

  const currentTerm = terms?.find((t) => t.is_current);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-3xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Create Invoice</DialogTitle>
          <DialogDescription>
            Generate a new invoice for a student with fee items
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={handleSubmit}>
          <div className="space-y-4 py-4">
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="student_id">Student *</Label>
                <Select
                  value={formData.student_id}
                  onValueChange={(value) =>
                    setFormData({ ...formData, student_id: value })
                  }
                  required
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Select student" />
                  </SelectTrigger>
                  <SelectContent>
                    {students?.map((student) => (
                      <SelectItem key={student.id} value={student.id}>
                        {student.profiles.full_name} ({student.admission_number})
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-2">
                <Label htmlFor="term_id">Term *</Label>
                <Select
                  value={formData.term_id}
                  onValueChange={(value) =>
                    setFormData({ ...formData, term_id: value })
                  }
                  required
                >
                  <SelectTrigger>
                    <SelectValue placeholder={currentTerm?.name || "Select term"} />
                  </SelectTrigger>
                  <SelectContent>
                    {terms?.map((term) => (
                      <SelectItem key={term.id} value={term.id}>
                        {term.name} {term.is_current && "(Current)"}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div className="space-y-2">
              <Label htmlFor="due_date">Due Date</Label>
              <Input
                id="due_date"
                type="date"
                value={formData.due_date}
                onChange={(e) =>
                  setFormData({ ...formData, due_date: e.target.value })
                }
              />
            </div>

            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <Label>Invoice Items *</Label>
                <Button type="button" variant="outline" size="sm" onClick={addItem}>
                  <Plus className="mr-2 h-4 w-4" />
                  Add Item
                </Button>
              </div>

              {items.map((item, index) => (
                <div key={index} className="flex gap-2 items-start border rounded-lg p-3">
                  <div className="flex-1 space-y-2">
                    <Select
                      value={item.fee_profile_id || ""}
                      onValueChange={(value) => {
                        if (value) {
                          applyFeeProfile(index, value);
                        } else {
                          updateItem(index, "fee_profile_id", undefined);
                          updateItem(index, "description", "");
                          updateItem(index, "amount", 0);
                        }
                      }}
                    >
                      <SelectTrigger>
                        <SelectValue placeholder="Select fee profile or enter manually" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="manual">Manual Entry</SelectItem>
                        {feeProfiles?.map((profile: FeeProfile) => (
                          <SelectItem key={profile.id} value={profile.id}>
                            {profile.name} (KES {Number(profile.amount).toLocaleString()})
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>

                    <Input
                      placeholder="Description (e.g., Tuition Fee)"
                      value={item.description}
                      onChange={(e) => updateItem(index, "description", e.target.value)}
                      required
                    />
                    <Input
                      type="number"
                      placeholder="Amount (KES)"
                      min="0"
                      step="0.01"
                      value={item.amount || ""}
                      onChange={(e) => updateItem(index, "amount", parseFloat(e.target.value) || 0)}
                      required
                    />
                  </div>

                  {items.length > 1 && (
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      onClick={() => removeItem(index)}
                    >
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  )}
                </div>
              ))}

              <div className="flex justify-end border-t pt-4">
                <div className="text-right">
                  <p className="text-sm text-muted-foreground">Total Amount</p>
                  <p className="text-2xl font-bold">
                    KES {items.reduce((sum, item) => sum + item.amount, 0).toLocaleString()}
                  </p>
                </div>
              </div>
            </div>

            <div className="space-y-2">
              <Label htmlFor="notes">Notes (Optional)</Label>
              <Input
                id="notes"
                placeholder="Additional notes or instructions"
                value={formData.notes}
                onChange={(e) =>
                  setFormData({ ...formData, notes: e.target.value })
                }
              />
            </div>

            {/* Notification Options */}
            <div className="space-y-3 border-t pt-4">
              <div className="flex items-center space-x-2">
                <input
                  type="checkbox"
                  id="send_notification"
                  checked={sendNotification}
                  onChange={(e) => setSendNotification(e.target.checked)}
                  className="h-4 w-4 rounded border-gray-300"
                  aria-label="Send Notification to Parent/Guardian"
                />
                <Label htmlFor="send_notification" className="font-medium cursor-pointer">
                  Send Notification to Parent/Guardian
                </Label>
              </div>
              {sendNotification && (
                <div className="ml-6 space-y-2">
                  <div className="flex items-center space-x-2">
                    <input
                      type="checkbox"
                      id="send_email"
                      checked={sendEmail}
                      onChange={(e) => setSendEmail(e.target.checked)}
                      className="h-4 w-4 rounded border-gray-300"
                      aria-label="Send Email"
                    />
                    <Label htmlFor="send_email" className="text-sm cursor-pointer">
                      Send Email
                    </Label>
                  </div>
                  <div className="flex items-center space-x-2">
                    <input
                      type="checkbox"
                      id="send_sms"
                      checked={sendSMS}
                      onChange={(e) => setSendSMS(e.target.checked)}
                      className="h-4 w-4 rounded border-gray-300"
                      aria-label="Send SMS"
                    />
                    <Label htmlFor="send_sms" className="text-sm cursor-pointer">
                      Send SMS
                    </Label>
                  </div>
                </div>
              )}
            </div>
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={createMutation.isPending}>
              {createMutation.isPending ? "Creating..." : "Create Invoice"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
