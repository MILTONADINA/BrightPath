import { useState, useEffect } from "react";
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
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Checkbox } from "@/components/ui/checkbox";
import { useCreateCommunication, useStudentsForCommunication, useParentsForCommunication, useStaffForCommunication, useAddCommunicationRecipients, CommunicationWithDetails } from "@/hooks/useCommunication";
import { Loader2, Send, Users, Mail, MessageSquare } from "lucide-react";
import type { Student, Profile } from "@/types/database";

interface StudentWithProfile extends Student {
  profiles: Profile | null;
}

interface ParentProfile {
  guardian_name: string;
  guardian_phone: string;
  guardian_email: string;
}

interface StaffWithProfile {
  id: string;
  profiles: Profile | null;
}

interface CreateCommunicationDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  communication?: CommunicationWithDetails;
  isViewOnly?: boolean;
}

export function CreateCommunicationDialog({ 
  open, 
  onOpenChange, 
  communication, 
  isViewOnly = false 
}: CreateCommunicationDialogProps) {
  const createMutation = useCreateCommunication();
  const addRecipientsMutation = useAddCommunicationRecipients();
  const { data: students } = useStudentsForCommunication();
  const { data: parents } = useParentsForCommunication();
  const { data: staff } = useStaffForCommunication();

  const [formData, setFormData] = useState({
    type: "sms",
    subject: "",
    body: "",
    recipients: {
      students: [] as string[],
      parents: [] as string[],
      staff: [] as string[],
    },
  });

  const [step, setStep] = useState(1);

  useEffect(() => {
    if (communication) {
      setFormData({
        type: communication.type || "sms",
        subject: communication.subject || "",
        body: communication.body || "",
        recipients: {
          students: [],
          parents: [],
          staff: [],
        },
      });
    } else if (!open) {
      setFormData({
        type: "sms",
        subject: "",
        body: "",
        recipients: {
          students: [],
          parents: [],
          staff: [],
        },
      });
      setStep(1);
    }
  }, [communication, open]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (isViewOnly) {
      onOpenChange(false);
      return;
    }

    try {
      const result = await createMutation.mutateAsync({
        type: formData.type,
        subject: formData.subject,
        body: formData.body,
      });

      // Add recipients
      const allRecipients = [
        ...formData.recipients.students.map(id => ({ recipient_id: id, recipient_type: "student" as const })),
        ...formData.recipients.parents.map(id => ({ recipient_id: id, recipient_type: "parent" as const })),
        ...formData.recipients.staff.map(id => ({ recipient_id: id, recipient_type: "staff" as const })),
      ];

      if (allRecipients.length > 0) {
        await addRecipientsMutation.mutateAsync({
          communicationId: result.id,
          recipients: allRecipients,
        });
      }

      onOpenChange(false);
    } catch (error) {
      import('@/lib/production-logger').then(({ prodConsole }) => {
        prodConsole.error('Failed to create communication:', error);
      });
    }
  };

  const handleRecipientChange = (type: "students" | "parents" | "staff", id: string, checked: boolean) => {
    setFormData(prev => ({
      ...prev,
      recipients: {
        ...prev.recipients,
        [type]: checked 
          ? [...prev.recipients[type], id]
          : prev.recipients[type].filter(recipientId => recipientId !== id)
      }
    }));
  };

  const getTotalRecipients = () => {
    return formData.recipients.students.length + 
           formData.recipients.parents.length + 
           formData.recipients.staff.length;
  };

  const getCommunicationIcon = (type: string) => {
    switch (type) {
      case "sms": return "📱";
      case "email": return "📧";
      case "whatsapp": return "💬";
      default: return "📢";
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-4xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            {getCommunicationIcon(formData.type)}
            {isViewOnly ? "View Communication" : communication ? "Edit Communication" : "Create Communication"}
          </DialogTitle>
          <DialogDescription>
            {isViewOnly 
              ? "View communication details and recipients"
              : "Create a new communication to send to students, parents, or staff"
            }
          </DialogDescription>
        </DialogHeader>
        
        {isViewOnly ? (
          <div className="space-y-4 py-4">
            <div className="grid grid-cols-2 gap-4">
              <div>
                <Label>Type</Label>
                <div className="flex items-center gap-2 mt-1">
                  <span className="text-lg">{getCommunicationIcon(communication.type)}</span>
                  <span className="font-medium">{communication.type.toUpperCase()}</span>
                </div>
              </div>
              <div>
                <Label>Status</Label>
                <div className="mt-1">
                  <span className={`px-2 py-1 rounded text-sm ${
                    communication.status === "sent" ? "bg-green-100 text-green-800" :
                    communication.status === "sending" ? "bg-yellow-100 text-yellow-800" :
                    communication.status === "failed" ? "bg-red-100 text-red-800" :
                    "bg-gray-100 text-gray-800"
                  }`}>
                    {communication.status}
                  </span>
                </div>
              </div>
            </div>
            <div>
              <Label>Subject</Label>
              <div className="mt-1 p-2 bg-gray-50 rounded">{communication.subject}</div>
            </div>
            <div>
              <Label>Content</Label>
              <div className="mt-1 p-2 bg-gray-50 rounded whitespace-pre-wrap">{communication.body}</div>
            </div>
          </div>
        ) : (
          <form onSubmit={handleSubmit}>
            <div className="space-y-6 py-4">
              {step === 1 && (
                <>
                  <div className="space-y-4">
                    <h3 className="text-lg font-semibold">Communication Details</h3>
                    <div className="grid grid-cols-3 gap-4">
                      <div className="space-y-2">
                        <Label htmlFor="type">Type *</Label>
                        <Select
                          value={formData.type}
                          onValueChange={(value) => setFormData({ ...formData, type: value })}
                        >
                          <SelectTrigger>
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="sms">📱 SMS</SelectItem>
                            <SelectItem value="email">📧 Email</SelectItem>
                            <SelectItem value="whatsapp">💬 WhatsApp</SelectItem>
                          </SelectContent>
                        </Select>
                      </div>
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="subject">Subject</Label>
                      <Input
                        id="subject"
                        placeholder="Enter subject (optional for SMS)"
                        value={formData.subject}
                        onChange={(e) => setFormData({ ...formData, subject: e.target.value })}
                      />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="body">Message Content *</Label>
                      <Textarea
                        id="body"
                        placeholder="Enter your message content..."
                        value={formData.body}
                        onChange={(e) => setFormData({ ...formData, body: e.target.value })}
                        rows={6}
                        required
                      />
                      <p className="text-xs text-muted-foreground">
                        {formData.type === "sms" && "SMS messages should be under 160 characters"}
                      </p>
                    </div>
                  </div>
                </>
              )}

              {step === 2 && (
                <>
                  <div className="space-y-4">
                    <h3 className="text-lg font-semibold">Select Recipients</h3>
                    <div className="text-sm text-muted-foreground mb-4">
                      Total selected: {getTotalRecipients()} recipients
                    </div>

                    {/* Students */}
                    <div className="space-y-2">
                      <Label className="flex items-center gap-2">
                        <Users className="h-4 w-4" />
                        Students ({formData.recipients.students.length} selected)
                      </Label>
                      <div className="max-h-32 overflow-y-auto border rounded p-2">
                        {students?.map((student: StudentWithProfile) => (
                          <div key={student.id} className="flex items-center space-x-2 py-1">
                            <Checkbox
                              id={`student-${student.id}`}
                              checked={formData.recipients.students.includes(student.id)}
                              onCheckedChange={(checked) => 
                                handleRecipientChange("students", student.id, checked as boolean)
                              }
                            />
                            <Label htmlFor={`student-${student.id}`} className="text-sm">
                              {student.profiles?.full_name} ({student.profiles?.email})
                            </Label>
                          </div>
                        ))}
                      </div>
                    </div>

                    {/* Parents */}
                    <div className="space-y-2">
                      <Label className="flex items-center gap-2">
                        <Mail className="h-4 w-4" />
                        Parents ({formData.recipients.parents.length} selected)
                      </Label>
                      <div className="max-h-32 overflow-y-auto border rounded p-2">
                        {parents?.map((parent: ParentProfile, index: number) => (
                          <div key={`parent-${index}`} className="flex items-center space-x-2 py-1">
                            <Checkbox
                              id={`parent-${index}`}
                              checked={formData.recipients.parents.includes(parent.guardian_email)}
                              onCheckedChange={(checked) => 
                                handleRecipientChange("parents", parent.guardian_email, checked as boolean)
                              }
                            />
                            <Label htmlFor={`parent-${index}`} className="text-sm">
                              {parent.guardian_name} ({parent.guardian_phone})
                            </Label>
                          </div>
                        ))}
                      </div>
                    </div>

                    {/* Staff */}
                    <div className="space-y-2">
                      <Label className="flex items-center gap-2">
                        <MessageSquare className="h-4 w-4" />
                        Staff ({formData.recipients.staff.length} selected)
                      </Label>
                      <div className="max-h-32 overflow-y-auto border rounded p-2">
                        {staff?.map((staffMember: StaffWithProfile) => (
                          <div key={staffMember.id} className="flex items-center space-x-2 py-1">
                            <Checkbox
                              id={`staff-${staffMember.id}`}
                              checked={formData.recipients.staff.includes(staffMember.id)}
                              onCheckedChange={(checked) => 
                                handleRecipientChange("staff", staffMember.id, checked as boolean)
                              }
                            />
                            <Label htmlFor={`staff-${staffMember.id}`} className="text-sm">
                              {staffMember.profiles?.full_name} ({staffMember.profiles?.email})
                            </Label>
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>
                </>
              )}
            </div>
            
            <DialogFooter>
              {step === 1 && (
                <>
                  <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
                    Cancel
                  </Button>
                  <Button type="button" onClick={() => setStep(2)}>
                    Next: Select Recipients
                  </Button>
                </>
              )}
              {step === 2 && (
                <>
                  <Button type="button" variant="outline" onClick={() => setStep(1)}>
                    Back
                  </Button>
                  <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
                    Cancel
                  </Button>
                  <Button
                    type="submit"
                    disabled={createMutation.isPending || addRecipientsMutation.isPending}
                  >
                    {(createMutation.isPending || addRecipientsMutation.isPending) && (
                      <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    )}
                    <Send className="mr-2 h-4 w-4" />
                    Create Communication
                  </Button>
                </>
              )}
            </DialogFooter>
          </form>
        )}
      </DialogContent>
    </Dialog>
  );
}
