import { useState, useEffect } from "react";
import ChatIcon from "@mui/icons-material/Chat";
import CheckCircleIcon from "@mui/icons-material/CheckCircle";
import CircularProgress from "@mui/material/CircularProgress";
import MailIcon from "@mui/icons-material/Mail";
import PeopleIcon from "@mui/icons-material/People";
import SearchIcon from "@mui/icons-material/Search";
import SendIcon from "@mui/icons-material/Send";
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
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import { useCreateCommunication, useStudentsForCommunication, useParentsForCommunication, useStaffForCommunication, useAddCommunicationRecipients, CommunicationWithDetails } from "@/hooks/useCommunication";
import { useClassSections } from "@/hooks/useAcademicData";
import { useDepartments } from "@/hooks/queries/useStaff";
import { fetchClassEnrollmentIds, fetchDepartmentStaffIds } from "@/lib/api/communication";
import { Box } from "@mui/material";

interface StudentRecipient {
  id: string;
  profiles: {
    full_name: string | null;
    email: string | null;
  } | null;
  admission_number?: string | null;
}

interface ParentRecipient {
  guardian_name: string | null;
  guardian_email: string | null;
  guardian_phone: string | null;
}

interface StaffRecipient {
  id: string;
  profiles: {
    full_name: string | null;
    email: string | null;
  } | null;
}

interface ClassSection {
  id: string;
  name: string;
}

interface Department {
  id: string;
  name: string;
}

interface CreateCommunicationDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  communication?: CommunicationWithDetails;
  isViewOnly?: boolean;
  initialMessage?: {
    parentId: string;
    subject?: string;
    body?: string;
    recipientType?: "students" | "parents" | "staff";
  };
}

export function CreateCommunicationDialog({
  open,
  onOpenChange,
  communication,
  isViewOnly = false,
  initialMessage,
}: CreateCommunicationDialogProps) {
  const createMutation = useCreateCommunication();
  const addRecipientsMutation = useAddCommunicationRecipients();
  const { data: students } = useStudentsForCommunication();
  const { data: parents } = useParentsForCommunication();
  const { data: staff } = useStaffForCommunication();
  const { data: classes } = useClassSections();
  const { data: departments } = useDepartments();

  const [formData, setFormData] = useState({
    type: "sms",
    subject: "",
    body: "",
    recipients: {
      students: [] as string[],
      parents: [] as string[],
      staff: [] as string[],
    },
    parent_id: null as string | null,
  });

  const [step, setStep] = useState(1);
  const [recipientTab, setRecipientTab] = useState("groups");
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedClass, setSelectedClass] = useState<string>("");
  const [selectedDepartment, setSelectedDepartment] = useState<string>("");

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
        parent_id: null,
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
        parent_id: null,
      });
      setStep(1);
    } else if (open && initialMessage) {
      // Pre-fill with initial values when opening
      setFormData({
        type: "sms",
        subject: initialMessage.subject || "",
        body: initialMessage.body || "",
        recipients: {
          students: [],
          parents: [],
          staff: [],
        },
        parent_id: initialMessage.parentId,
      });
      // Set the appropriate recipient tab if specified
      if (initialMessage.recipientType) {
        setRecipientTab("individual");
      }
    }
  }, [communication, open, initialMessage]);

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

  const handleSelectAll = (type: "students" | "parents" | "staff") => {
    let ids: string[] = [];
    if (type === "students") {
      ids = students?.map((s: StudentRecipient) => s.id) || [];
    } else if (type === "parents") {
      ids = parents?.map((p: ParentRecipient) => p.guardian_email).filter(Boolean) as string[] || [];
    } else if (type === "staff") {
      ids = staff?.map((s: StaffRecipient) => s.id) || [];
    }

    setFormData(prev => ({
      ...prev,
      recipients: {
        ...prev.recipients,
        [type]: ids
      }
    }));
  };

  const handleSelectByClass = async (classId: string) => {
    try {
      const classStudentIds = await fetchClassEnrollmentIds(classId);

      setFormData(prev => ({
        ...prev,
        recipients: {
          ...prev.recipients,
          students: [...new Set([...prev.recipients.students, ...classStudentIds])]
        }
      }));
    } catch (error) {
      const { prodConsole } = await import("@/lib/production-logger");
      prodConsole.error("Error selecting students by class:", error);
    }
  };

  const handleSelectByDepartment = async (deptId: string) => {
    try {
      const deptStaffIds = await fetchDepartmentStaffIds(deptId);

      setFormData(prev => ({
        ...prev,
        recipients: {
          ...prev.recipients,
          staff: [...new Set([...prev.recipients.staff, ...deptStaffIds])]
        }
      }));
    } catch (error) {
      const { prodConsole } = await import("@/lib/production-logger");
      prodConsole.error("Error selecting staff by department:", error);
    }
  };

  const getFilteredStudents = () => {
    if (!students) return [];
    return students.filter((s: StudentRecipient) =>
      s.profiles?.full_name?.toLowerCase().includes(searchQuery.toLowerCase()) ||
      s.profiles?.email?.toLowerCase().includes(searchQuery.toLowerCase()) ||
      s.admission_number?.toLowerCase().includes(searchQuery.toLowerCase())
    );
  };

  const getFilteredParents = () => {
    if (!parents) return [];
    return (parents as ParentRecipient[]).filter((p) =>
      p.guardian_name?.toLowerCase().includes(searchQuery.toLowerCase()) ||
      p.guardian_phone?.toLowerCase().includes(searchQuery.toLowerCase()) ||
      p.guardian_email?.toLowerCase().includes(searchQuery.toLowerCase())
    );
  };

  const getFilteredStaff = () => {
    if (!staff) return [];
    return staff.filter((s: StaffRecipient) =>
      s.profiles?.full_name?.toLowerCase().includes(searchQuery.toLowerCase()) ||
      s.profiles?.email?.toLowerCase().includes(searchQuery.toLowerCase())
    );
  };

  const getTotalRecipients = () => {
    return formData.recipients.students.length +
           formData.recipients.parents.length +
           formData.recipients.staff.length;
  };

  const getRecipientDetails = () => {
    const studentDetails = formData.recipients.students
      .map(id => students?.find((s: StudentRecipient) => s.id === id))
      .filter(Boolean)
      .map((s) => ({ name: s?.profiles?.full_name, type: "Student" }));

    const parentDetails = formData.recipients.parents
      .map(email => (parents as ParentRecipient[] | undefined)?.find((p) => p.guardian_email === email))
      .filter(Boolean)
      .map((p) => ({ name: p?.guardian_name, type: "Parent" }));

    const staffDetails = formData.recipients.staff
      .map(id => staff?.find((s: StaffRecipient) => s.id === id))
      .filter(Boolean)
      .map((s) => ({ name: s?.profiles?.full_name, type: "Staff" }));

    return [...studentDetails, ...parentDetails, ...staffDetails];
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
      <DialogContent sx={{ maxWidth: '4xl', maxHeight: '90vh', overflowY: 'auto', width: { sm: '100%' }, p: { md: 3 } }}>
        <DialogHeader>
          <DialogTitle sx={{ display: 'flex', alignItems: 'center', gap: { sm: 1 }, fontSize: { md: '1.125rem' } }}>
            <Box component="span" sx={{ fontSize: { sm: '1.25rem' } }}>{getCommunicationIcon(formData.type)}</Box>
            <Box component="span" sx={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{isViewOnly ? "View Communication" : communication ? "Edit Communication" : "Create Communication"}</Box>
          </DialogTitle>
          <DialogDescription sx={{ fontSize: { sm: '0.875rem' } }}>
            {isViewOnly
              ? "View communication details and recipients"
              : "Create a new communication to send to students, parents, or staff"
            }
          </DialogDescription>
        </DialogHeader>

        {isViewOnly ? (
          <Box sx={{ display: { md: 'flex' }, flexDirection: { md: 'column' }, gap: { md: 2 }, py: { sm: 2 } }}>
            <Box sx={{ display: 'grid', gridTemplateColumns: { sm: 'repeat(2, 1fr)' }, gap: { md: 2 } }}>
              <div>
                <Label sx={{ fontSize: { sm: '0.875rem' } }}>Type</Label>
                <Box sx={{ display: 'flex', alignItems: 'center', gap: { sm: 1 }, mt: { sm: 0.5 } }}>
                  <Box component="span" sx={{ fontSize: { md: '1.125rem' } }}>{getCommunicationIcon(communication?.type || "")}</Box>
                  <Box component="span" sx={{ fontWeight: 500, fontSize: { sm: '0.875rem' } }}>{communication?.type?.toUpperCase()}</Box>
                </Box>
              </div>
              <div>
                <Label sx={{ fontSize: { sm: '0.875rem' } }}>Status</Label>
                <Box sx={{ mt: { sm: 0.5 } }}>
                  <Box component="span" sx={{
                    px: { xs: 1.5, sm: 1 }, py: { xs: 1, sm: 0.5 }, borderRadius: 1, fontSize: { xs: '1rem', sm: '0.875rem' },
                    bgcolor: communication?.status === "sent" ? 'success.light' : communication?.status === "sending" ? 'warning.light' : communication?.status === "failed" ? 'error.light' : 'grey.100',
                    color: communication?.status === "sent" ? 'success.dark' : communication?.status === "sending" ? 'warning.dark' : communication?.status === "failed" ? 'error.dark' : 'text.secondary',
                  }}>
                    {communication?.status}
                  </Box>
                </Box>
              </div>
            </Box>
            <div>
              <Label sx={{ fontSize: { sm: '0.875rem' } }}>Subject</Label>
              <Box sx={{ mt: { sm: 0.5 }, p: { md: 1 }, bgcolor: 'grey.50', borderRadius: 1, fontSize: { sm: '0.875rem' } }}>{communication?.subject}</Box>
            </div>
            <div>
              <Label sx={{ fontSize: { sm: '0.875rem' } }}>Content</Label>
              <Box sx={{ mt: { sm: 0.5 }, p: { md: 1 }, bgcolor: 'grey.50', borderRadius: 1, whiteSpace: 'pre-wrap', fontSize: { sm: '0.875rem' } }}>{communication?.body}</Box>
            </div>
          </Box>
        ) : (
          <form onSubmit={handleSubmit}>
            <Box sx={{ display: { md: 'flex' }, flexDirection: { md: 'column' }, gap: { md: 3 }, py: { sm: 2 } }}>
              {step === 1 && (
                <>
                  <Box sx={{ display: { md: 'flex' }, flexDirection: { md: 'column' }, gap: { md: 2 } }}>
                    <Box component="h3" sx={{ fontSize: { md: '1.125rem' }, fontWeight: 600 }}>Communication Details</Box>
                    <Box sx={{ display: 'grid', gridTemplateColumns: { md: 'repeat(3, 1fr)' }, gap: { md: 2 } }}>
                      <Box sx={{ display: { sm: 'flex' }, flexDirection: { sm: 'column' }, gap: { sm: 1 } }}>
                        <Label htmlFor="type" sx={{ fontSize: { sm: '0.875rem' } }}>Type *</Label>
                        <Select
                          value={formData.type}
                          onValueChange={(value) => setFormData({ ...formData, type: value })}
                        >
                          <SelectTrigger sx={{ height: { md: 40 }, fontSize: { sm: '0.875rem' } }}>
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent sx={{ fontSize: { sm: '0.875rem' } }}>
                            <SelectItem value="sms">📱 SMS</SelectItem>
                            <SelectItem value="email">📧 Email</SelectItem>
                            <SelectItem value="whatsapp">💬 WhatsApp</SelectItem>
                          </SelectContent>
                        </Select>
                      </Box>
                    </Box>
                    <Box sx={{ display: { sm: 'flex' }, flexDirection: { sm: 'column' }, gap: { sm: 1 } }}>
                      <Label htmlFor="subject" sx={{ fontSize: { sm: '0.875rem' } }}>Subject</Label>
                      <Input
                        id="subject"
                        placeholder="Enter subject (optional for SMS)"
                        value={formData.subject}
                        onChange={(e) => setFormData({ ...formData, subject: e.target.value })}
                        sx={{ height: { md: 40 }, fontSize: { sm: '0.875rem' } }}
                      />
                    </Box>
                    <Box sx={{ display: { sm: 'flex' }, flexDirection: { sm: 'column' }, gap: { sm: 1 } }}>
                      <Label htmlFor="body" sx={{ fontSize: { sm: '0.875rem' } }}>Message Content *</Label>
                      <Textarea
                        id="body"
                        placeholder="Enter your message content..."
                        value={formData.body}
                        onChange={(e) => setFormData({ ...formData, body: e.target.value })}
                        rows={6}
                        required
                        sx={{ fontSize: { sm: '0.875rem' }, minHeight: { sm: '140px' } }}
                      />
                      <Box component="p" sx={{ fontSize: { sm: '0.75rem' }, color: 'text.secondary' }}>
                        {formData.type === "sms" && "SMS messages should be under 160 characters"}
                      </Box>
                    </Box>
                  </Box>
                </>
              )}

              {step === 2 && (
                <>
                  <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
                    <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                      <Box component="h3" sx={{ fontSize: '1.125rem', fontWeight: 600 }}>Select Recipients</Box>
                      <Badge variant="secondary" sx={{ fontSize: '0.875rem' }}>
                        {getTotalRecipients()} selected
                      </Badge>
                    </Box>
                    <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>
                      Choose recipients by groups or search for individuals
                    </Box>

                    <Tabs value={recipientTab} onValueChange={setRecipientTab}>
                      <TabsList sx={{ display: 'grid', width: '100%', gridTemplateColumns: 'repeat(2, 1fr)' }}>
                        <TabsTrigger value="groups">Groups</TabsTrigger>
                        <TabsTrigger value="individuals">Individuals</TabsTrigger>
                      </TabsList>

                      <TabsContent value="groups" sx={{ display: 'flex', flexDirection: 'column', gap: 2, mt: 2 }}>
                        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.5 }}>
                          {/* Select All Groups */}
                          <Box sx={{ p: 2, border: 1, borderColor: 'divider', borderRadius: 2, display: 'flex', flexDirection: 'column', gap: 1.5 }}>
                            <Label sx={{ fontSize: '1rem', fontWeight: 600 }}>Quick Select</Label>
                            <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 1 }}>
                              <Button
                                type="button"
                                variant="outline"
                                size="sm"
                                onClick={() => handleSelectAll("students")}
                              >
                                <CheckCircleIcon sx={{ height: 12, width: 12, mr: 0.5 }} />
                                All Students
                              </Button>
                              <Button
                                type="button"
                                variant="outline"
                                size="sm"
                                onClick={() => handleSelectAll("parents")}
                              >
                                <CheckCircleIcon sx={{ height: 12, width: 12, mr: 0.5 }} />
                                All Parents
                              </Button>
                              <Button
                                type="button"
                                variant="outline"
                                size="sm"
                                onClick={() => handleSelectAll("staff")}
                              >
                                <CheckCircleIcon sx={{ height: 12, width: 12, mr: 0.5 }} />
                                All Staff
                              </Button>
                            </Box>
                          </Box>

                          {/* By Class */}
                          <Box sx={{ p: 2, border: 1, borderColor: 'divider', borderRadius: 2, display: 'flex', flexDirection: 'column', gap: 1.5 }}>
                            <Label sx={{ fontSize: '1rem', fontWeight: 600 }}>By Class</Label>
                            <Select value={selectedClass} onValueChange={setSelectedClass}>
                              <SelectTrigger sx={{ bgcolor: 'background.default' }}>
                                <SelectValue placeholder="Select a class" />
                              </SelectTrigger>
                              <SelectContent sx={{ zIndex: 50, bgcolor: 'background.paper' }}>
                                {classes?.map((cls: ClassSection) => (
                                  <SelectItem key={cls.id} value={cls.id}>
                                    {cls.name}
                                  </SelectItem>
                                ))}
                              </SelectContent>
                            </Select>
                            {selectedClass && (
                              <Box sx={{ display: 'flex', gap: 1 }}>
                                <Button
                                  type="button"
                                  variant="secondary"
                                  size="sm"
                                  onClick={() => handleSelectByClass(selectedClass)}
                                >
                                  Add Class Students
                                </Button>
                              </Box>
                            )}
                          </Box>

                          {/* By Department */}
                          <Box sx={{ p: 2, border: 1, borderColor: 'divider', borderRadius: 2, display: 'flex', flexDirection: 'column', gap: 1.5 }}>
                            <Label sx={{ fontSize: '1rem', fontWeight: 600 }}>By Department</Label>
                            <Select value={selectedDepartment} onValueChange={setSelectedDepartment}>
                              <SelectTrigger sx={{ bgcolor: 'background.default' }}>
                                <SelectValue placeholder="Select a department" />
                              </SelectTrigger>
                              <SelectContent sx={{ zIndex: 50, bgcolor: 'background.paper' }}>
                                {(departments as Department[] | undefined)?.map((dept) => (
                                  <SelectItem key={dept.id} value={dept.id}>
                                    {dept.name}
                                  </SelectItem>
                                ))}
                              </SelectContent>
                            </Select>
                            {selectedDepartment && (
                              <Box sx={{ display: 'flex', gap: 1 }}>
                                <Button
                                  type="button"
                                  variant="secondary"
                                  size="sm"
                                  onClick={() => handleSelectByDepartment(selectedDepartment)}
                                >
                                  Add Department Staff
                                </Button>
                              </Box>
                            )}
                          </Box>
                        </Box>
                      </TabsContent>

                      <TabsContent value="individuals" sx={{ display: 'flex', flexDirection: 'column', gap: 2, mt: 2 }}>
                        {/* Search */}
                        <Box sx={{ position: 'relative' }}>
                          <SearchIcon sx={{ position: 'absolute', left: 12, top: 12, height: 16, width: 16, color: 'text.secondary' }} />
                          <Input
                            placeholder="Search by name, email, or phone..."
                            value={searchQuery}
                            onChange={(e) => setSearchQuery(e.target.value)}
                            sx={{ pl: 4.5 }}
                          />
                        </Box>

                        {/* Students */}
                        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                          <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                            <Label sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                              <PeopleIcon sx={{ height: 16, width: 16 }} />
                              Students ({formData.recipients.students.length} selected)
                            </Label>
                          </Box>
                          <ScrollArea sx={{ height: 160, border: 1, borderColor: 'divider', borderRadius: 2, p: 1 }}>
                            {getFilteredStudents().map((student: StudentRecipient) => (
                              <Box key={student.id} sx={{ display: 'flex', alignItems: 'center', flexDirection: 'row', gap: 1, py: 1, px: 1, borderRadius: 1, '&:hover': { bgcolor: 'action.selected' } }}>
                                <Checkbox
                                  id={`student-${student.id}`}
                                  checked={formData.recipients.students.includes(student.id)}
                                  onCheckedChange={(checked) =>
                                    handleRecipientChange("students", student.id, checked as boolean)
                                  }
                                />
                                <Label htmlFor={`student-${student.id}`} sx={{ fontSize: '0.875rem', flex: 1, cursor: 'pointer' }}>
                                  <div>{student.profiles?.full_name}</div>
                                  <Box sx={{ fontSize: '0.75rem', color: 'text.secondary' }}>
                                    {student.admission_number} • {student.profiles?.email}
                                  </Box>
                                </Label>
                              </Box>
                            ))}
                          </ScrollArea>
                        </Box>

                        {/* Parents */}
                        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                          <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                            <Label sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                              <MailIcon sx={{ height: 16, width: 16 }} />
                              Parents ({formData.recipients.parents.length} selected)
                            </Label>
                          </Box>
                          <ScrollArea sx={{ height: 160, border: 1, borderColor: 'divider', borderRadius: 2, p: 1 }}>
                            {getFilteredParents().map((parent: ParentRecipient, index: number) => (
                              <Box key={`parent-${index}`} sx={{ display: 'flex', alignItems: 'center', flexDirection: 'row', gap: 1, py: 1, px: 1, borderRadius: 1, '&:hover': { bgcolor: 'action.selected' } }}>
                                <Checkbox
                                  id={`parent-${index}`}
                                checked={formData.recipients.parents.includes(parent.guardian_email || "")}
                                onCheckedChange={(checked) =>
                                  handleRecipientChange("parents", parent.guardian_email || "", checked as boolean)
                                  }
                                />
                                <Label htmlFor={`parent-${index}`} sx={{ fontSize: '0.875rem', flex: 1, cursor: 'pointer' }}>
                                  <div>{parent.guardian_name}</div>
                                  <Box sx={{ fontSize: '0.75rem', color: 'text.secondary' }}>
                                    {parent.guardian_phone} • {parent.guardian_email}
                                  </Box>
                                </Label>
                              </Box>
                            ))}
                          </ScrollArea>
                        </Box>

                        {/* Staff */}
                        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                          <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                            <Label sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                              <ChatIcon sx={{ height: 16, width: 16 }} />
                              Staff ({formData.recipients.staff.length} selected)
                            </Label>
                          </Box>
                          <ScrollArea sx={{ height: 160, border: 1, borderColor: 'divider', borderRadius: 2, p: 1 }}>
                            {getFilteredStaff().map((staffMember: StaffRecipient) => (
                              <Box key={staffMember.id} sx={{ display: 'flex', alignItems: 'center', flexDirection: 'row', gap: 1, py: 1, px: 1, borderRadius: 1, '&:hover': { bgcolor: 'action.selected' } }}>
                                <Checkbox
                                  id={`staff-${staffMember.id}`}
                                  checked={formData.recipients.staff.includes(staffMember.id)}
                                  onCheckedChange={(checked) =>
                                    handleRecipientChange("staff", staffMember.id, checked as boolean)
                                  }
                                />
                                <Label htmlFor={`staff-${staffMember.id}`} sx={{ fontSize: '0.875rem', flex: 1, cursor: 'pointer' }}>
                                  <div>{staffMember.profiles?.full_name}</div>
                                  <Box sx={{ fontSize: '0.75rem', color: 'text.secondary' }}>
                                    {staffMember.profiles?.email}
                                  </Box>
                                </Label>
                              </Box>
                            ))}
                          </ScrollArea>
                        </Box>
                      </TabsContent>
                    </Tabs>
                  </Box>
                </>
              )}

              {step === 3 && (
                <>
                  <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
                    <div>
                      <Box component="h3" sx={{ fontSize: '1.125rem', fontWeight: 600, mb: 2 }}>Review & Confirm</Box>
                      <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary', mb: 2 }}>
                        Please review your communication before sending
                      </Box>
                    </div>

                    {/* Communication Details */}
                    <Box sx={{ border: 1, borderColor: 'divider', borderRadius: 2, p: 2, display: 'flex', flexDirection: 'column', gap: 1.5 }}>
                      <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                        <Box component="h4" sx={{ fontWeight: 600, fontSize: '0.875rem' }}>Communication Details</Box>
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          onClick={() => setStep(1)}
                        >
                          Edit
                        </Button>
                      </Box>
                      <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1, fontSize: '0.875rem' }}>
                        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                          <Box component="span" sx={{ color: 'text.secondary' }}>Type:</Box>
                          <Box component="span" sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
                            {getCommunicationIcon(formData.type)} {formData.type.toUpperCase()}
                          </Box>
                        </Box>
                        {formData.subject && (
                          <Box sx={{ display: 'flex', alignItems: 'flex-start', gap: 1 }}>
                            <Box component="span" sx={{ color: 'text.secondary' }}>Subject:</Box>
                            <Box component="span" sx={{ flex: 1 }}>{formData.subject}</Box>
                          </Box>
                        )}
                        <Box sx={{ display: 'flex', alignItems: 'flex-start', gap: 1 }}>
                          <Box component="span" sx={{ color: 'text.secondary' }}>Message:</Box>
                          <Box sx={{ flex: 1, p: 1.5, borderRadius: 1, fontSize: '0.875rem', whiteSpace: 'pre-wrap', bgcolor: 'action.selected' }}>
                            {formData.body}
                          </Box>
                        </Box>
                        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, fontSize: '0.75rem', color: 'text.secondary' }}>
                          {formData.type === "sms" && `${formData.body.length} characters`}
                        </Box>
                      </Box>
                    </Box>

                    {/* Recipients Summary */}
                    <Box sx={{ border: 1, borderColor: 'divider', borderRadius: 2, p: 2, display: 'flex', flexDirection: 'column', gap: 1.5 }}>
                      <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                        <Box component="h4" sx={{ fontWeight: 600, fontSize: '0.875rem' }}>Recipients</Box>
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          onClick={() => setStep(2)}
                        >
                          Edit
                        </Button>
                      </Box>
                      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                        <Badge variant="secondary" sx={{ fontSize: '1rem', fontWeight: 600 }}>
                          {getTotalRecipients()} Total Recipients
                        </Badge>
                      </Box>
                      <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 1, fontSize: '0.875rem' }}>
                        {formData.recipients.students.length > 0 && (
                          <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
                            <PeopleIcon sx={{ height: 16, width: 16, color: 'primary.main' }} />
                            <span>{formData.recipients.students.length} Students</span>
                          </Box>
                        )}
                        {formData.recipients.parents.length > 0 && (
                          <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
                            <MailIcon sx={{ height: 16, width: 16, color: 'success.main' }} />
                            <span>{formData.recipients.parents.length} Parents</span>
                          </Box>
                        )}
                        {formData.recipients.staff.length > 0 && (
                          <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
                            <ChatIcon sx={{ height: 16, width: 16, color: 'secondary.main' }} />
                            <span>{formData.recipients.staff.length} Staff</span>
                          </Box>
                        )}
                      </Box>

                      {/* Recipient List Preview */}
                      <ScrollArea sx={{ maxHeight: 128, border: 1, borderColor: 'divider', borderRadius: 1, p: 1, mt: 1 }}>
                        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 0.5 }}>
                          {getRecipientDetails().slice(0, 10).map((recipient, idx) => (
                            <Box key={idx} sx={{ fontSize: '0.875rem', display: 'flex', alignItems: 'center', gap: 1 }}>
                              <Badge variant="outline" sx={{ fontSize: '0.75rem' }}>
                                {recipient.type}
                              </Badge>
                              <span>{recipient.name}</span>
                            </Box>
                          ))}
                          {getRecipientDetails().length > 10 && (
                            <Box sx={{ fontSize: '0.75rem', color: 'text.secondary', fontStyle: 'italic' }}>
                              + {getRecipientDetails().length - 10} more recipients
                            </Box>
                          )}
                        </Box>
                      </ScrollArea>
                    </Box>

                    {getTotalRecipients() === 0 && (
                      <Box sx={{ p: 2, border: 1, borderColor: 'warning.light', borderRadius: 2, fontSize: '0.875rem', bgcolor: 'warning.light', color: 'warning.contrastText' }}>
                        No recipients selected. Please go back and select at least one recipient.
                      </Box>
                    )}
                  </Box>
                </>
              )}
            </Box>

            <DialogFooter>
              {step === 1 && (
                <>
                  <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
                    Cancel
                  </Button>
                  <Button
                    type="button"
                    onClick={() => setStep(2)}
                    disabled={!formData.body.trim()}
                  >
                    Next: Select Recipients
                  </Button>
                </>
              )}
              {step === 2 && (
                <>
                  <Button type="button" variant="outline" onClick={() => setStep(1)}>
                    Back to Message
                  </Button>
                  <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
                    Cancel
                  </Button>
                  <Button
                    type="button"
                    onClick={() => setStep(3)}
                    disabled={getTotalRecipients() === 0}
                  >
                    Review & Confirm
                  </Button>
                </>
              )}
              {step === 3 && (
                <>
                  <Button type="button" variant="outline" onClick={() => setStep(2)}>
                    Back to Recipients
                  </Button>
                  <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
                    Cancel
                  </Button>
                  <Button
                    type="submit"
                    disabled={createMutation.isPending || addRecipientsMutation.isPending || getTotalRecipients() === 0}
                  >
                    {(createMutation.isPending || addRecipientsMutation.isPending) && (
                      <CircularProgress sx={{ mr: 1, height: 16, width: 16, animation: 'spin 1s linear infinite' }} />
                    )}
                    <SendIcon sx={{ mr: 1, height: 16, width: 16 }} />
                    Send Communication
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
