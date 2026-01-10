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
import { supabase } from "@/integrations/supabase/client";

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
      // Fetch students enrolled in this class
      const { data: enrollments, error } = await supabase
        .from("student_enrollments")
        .select("student_id")
        .eq("class_section_id", classId)
        .eq("status", "active");

      if (error) {
        const { prodConsole } = await import("@/lib/production-logger");
        prodConsole.error("Error fetching class enrollments:", error);
        return;
      }

      const classStudentIds = enrollments?.map((e) => e.student_id).filter(Boolean) as string[] || [];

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
      // Fetch staff members in this department
      const { data: staffDepts, error } = await supabase
        .from("staff_departments")
        .select("staff_id")
        .eq("department_id", deptId);

      if (error) {
        const { prodConsole } = await import("@/lib/production-logger");
        prodConsole.error("Error fetching staff by department:", error);
        return;
      }

      const deptStaffIds = staffDepts?.map((sd) => sd.staff_id).filter(Boolean) as string[] || [];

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
      <DialogContent className="max-w-4xl max-h-[90vh] overflow-y-auto w-[95vw] sm:w-full p-6 sm:p-5 md:p-6">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-3 sm:gap-2 text-2xl sm:text-xl md:text-lg">
            <span className="text-2xl sm:text-xl">{getCommunicationIcon(formData.type)}</span>
            <span className="truncate">{isViewOnly ? "View Communication" : communication ? "Edit Communication" : "Create Communication"}</span>
          </DialogTitle>
          <DialogDescription className="text-base sm:text-sm">
            {isViewOnly
              ? "View communication details and recipients"
              : "Create a new communication to send to students, parents, or staff"
            }
          </DialogDescription>
        </DialogHeader>

        {isViewOnly ? (
          <div className="space-y-6 sm:space-y-5 md:space-y-4 py-5 sm:py-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 sm:gap-5 md:gap-4">
              <div>
                <Label className="text-base sm:text-sm">Type</Label>
                <div className="flex items-center gap-3 sm:gap-2 mt-2 sm:mt-1">
                  <span className="text-2xl sm:text-xl md:text-lg">{getCommunicationIcon(communication?.type || "")}</span>
                  <span className="font-medium text-base sm:text-sm">{communication?.type?.toUpperCase()}</span>
                </div>
              </div>
              <div>
                <Label className="text-base sm:text-sm">Status</Label>
                <div className="mt-2 sm:mt-1">
                  <span className={`px-3 py-2 sm:px-2 sm:py-1 rounded text-base sm:text-sm ${
                    communication?.status === "sent" ? "bg-green-100 text-green-800" :
                    communication?.status === "sending" ? "bg-yellow-100 text-yellow-800" :
                    communication?.status === "failed" ? "bg-red-100 text-red-800" :
                    "bg-gray-100 text-gray-800"
                  }`}>
                    {communication?.status}
                  </span>
                </div>
              </div>
            </div>
            <div>
              <Label className="text-base sm:text-sm">Subject</Label>
              <div className="mt-2 sm:mt-1 p-4 sm:p-3 md:p-2 bg-gray-50 rounded text-base sm:text-sm">{communication?.subject}</div>
            </div>
            <div>
              <Label className="text-base sm:text-sm">Content</Label>
              <div className="mt-2 sm:mt-1 p-4 sm:p-3 md:p-2 bg-gray-50 rounded whitespace-pre-wrap text-base sm:text-sm">{communication?.body}</div>
            </div>
          </div>
        ) : (
          <form onSubmit={handleSubmit}>
            <div className="space-y-8 sm:space-y-7 md:space-y-6 py-5 sm:py-4">
              {step === 1 && (
                <>
                  <div className="space-y-6 sm:space-y-5 md:space-y-4">
                    <h3 className="text-xl sm:text-lg md:text-lg font-semibold">Communication Details</h3>
                    <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-6 sm:gap-5 md:gap-4">
                      <div className="space-y-3 sm:space-y-2">
                        <Label htmlFor="type" className="text-base sm:text-sm">Type *</Label>
                        <Select
                          value={formData.type}
                          onValueChange={(value) => setFormData({ ...formData, type: value })}
                        >
                          <SelectTrigger className="h-12 sm:h-11 md:h-10 text-base sm:text-sm">
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent className="text-base sm:text-sm">
                            <SelectItem value="sms">📱 SMS</SelectItem>
                            <SelectItem value="email">📧 Email</SelectItem>
                            <SelectItem value="whatsapp">💬 WhatsApp</SelectItem>
                          </SelectContent>
                        </Select>
                      </div>
                    </div>
                    <div className="space-y-3 sm:space-y-2">
                      <Label htmlFor="subject" className="text-base sm:text-sm">Subject</Label>
                      <Input
                        id="subject"
                        placeholder="Enter subject (optional for SMS)"
                        value={formData.subject}
                        onChange={(e) => setFormData({ ...formData, subject: e.target.value })}
                        className="h-12 sm:h-11 md:h-10 text-base sm:text-sm"
                      />
                    </div>
                    <div className="space-y-3 sm:space-y-2">
                      <Label htmlFor="body" className="text-base sm:text-sm">Message Content *</Label>
                      <Textarea
                        id="body"
                        placeholder="Enter your message content..."
                        value={formData.body}
                        onChange={(e) => setFormData({ ...formData, body: e.target.value })}
                        rows={6}
                        required
                        className="text-base sm:text-sm min-h-[160px] sm:min-h-[140px]"
                      />
                      <p className="text-sm sm:text-xs text-muted-foreground">
                        {formData.type === "sms" && "SMS messages should be under 160 characters"}
                      </p>
                    </div>
                  </div>
                </>
              )}

              {step === 2 && (
                <>
                  <div className="space-y-4">
                    <div className="flex items-center justify-between">
                      <h3 className="text-lg font-semibold">Select Recipients</h3>
                      <Badge variant="secondary" className="text-sm">
                        {getTotalRecipients()} selected
                      </Badge>
                    </div>
                    <p className="text-sm text-muted-foreground">
                      Choose recipients by groups or search for individuals
                    </p>

                    <Tabs value={recipientTab} onValueChange={setRecipientTab}>
                      <TabsList className="grid w-full grid-cols-2">
                        <TabsTrigger value="groups">Groups</TabsTrigger>
                        <TabsTrigger value="individuals">Individuals</TabsTrigger>
                      </TabsList>

                      <TabsContent value="groups" className="space-y-4 mt-4">
                        <div className="space-y-3">
                          {/* Select All Groups */}
                          <div className="p-4 border rounded-lg space-y-3">
                            <Label className="text-base font-semibold">Quick Select</Label>
                            <div className="flex flex-wrap gap-2">
                              <Button
                                type="button"
                                variant="outline"
                                size="sm"
                                onClick={() => handleSelectAll("students")}
                              >
                                <CheckCircleIcon className="h-3 w-3 mr-1" />
                                All Students
                              </Button>
                              <Button
                                type="button"
                                variant="outline"
                                size="sm"
                                onClick={() => handleSelectAll("parents")}
                              >
                                <CheckCircleIcon className="h-3 w-3 mr-1" />
                                All Parents
                              </Button>
                              <Button
                                type="button"
                                variant="outline"
                                size="sm"
                                onClick={() => handleSelectAll("staff")}
                              >
                                <CheckCircleIcon className="h-3 w-3 mr-1" />
                                All Staff
                              </Button>
                            </div>
                          </div>

                          {/* By Class */}
                          <div className="p-4 border rounded-lg space-y-3">
                            <Label className="text-base font-semibold">By Class</Label>
                            <Select value={selectedClass} onValueChange={setSelectedClass}>
                              <SelectTrigger className="bg-background">
                                <SelectValue placeholder="Select a class" />
                              </SelectTrigger>
                              <SelectContent className="bg-popover z-50">
                                {classes?.map((cls: ClassSection) => (
                                  <SelectItem key={cls.id} value={cls.id}>
                                    {cls.name}
                                  </SelectItem>
                                ))}
                              </SelectContent>
                            </Select>
                            {selectedClass && (
                              <div className="flex gap-2">
                                <Button
                                  type="button"
                                  variant="secondary"
                                  size="sm"
                                  onClick={() => handleSelectByClass(selectedClass)}
                                >
                                  Add Class Students
                                </Button>
                              </div>
                            )}
                          </div>

                          {/* By Department */}
                          <div className="p-4 border rounded-lg space-y-3">
                            <Label className="text-base font-semibold">By Department</Label>
                            <Select value={selectedDepartment} onValueChange={setSelectedDepartment}>
                              <SelectTrigger className="bg-background">
                                <SelectValue placeholder="Select a department" />
                              </SelectTrigger>
                              <SelectContent className="bg-popover z-50">
                                {(departments as Department[] | undefined)?.map((dept) => (
                                  <SelectItem key={dept.id} value={dept.id}>
                                    {dept.name}
                                  </SelectItem>
                                ))}
                              </SelectContent>
                            </Select>
                            {selectedDepartment && (
                              <div className="flex gap-2">
                                <Button
                                  type="button"
                                  variant="secondary"
                                  size="sm"
                                  onClick={() => handleSelectByDepartment(selectedDepartment)}
                                >
                                  Add Department Staff
                                </Button>
                              </div>
                            )}
                          </div>
                        </div>
                      </TabsContent>

                      <TabsContent value="individuals" className="space-y-4 mt-4">
                        {/* Search */}
                        <div className="relative">
                          <SearchIcon className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
                          <Input
                            placeholder="Search by name, email, or phone..."
                            value={searchQuery}
                            onChange={(e) => setSearchQuery(e.target.value)}
                            className="pl-9"
                          />
                        </div>

                        {/* Students */}
                        <div className="space-y-2">
                          <div className="flex items-center justify-between">
                            <Label className="flex items-center gap-2">
                              <PeopleIcon className="h-4 w-4" />
                              Students ({formData.recipients.students.length} selected)
                            </Label>
                          </div>
                          <ScrollArea className="h-40 border rounded-lg p-2">
                            {getFilteredStudents().map((student: StudentRecipient) => (
                              <div key={student.id} className="flex items-center space-x-2 py-2 hover:bg-muted/50 px-2 rounded">
                                <Checkbox
                                  id={`student-${student.id}`}
                                  checked={formData.recipients.students.includes(student.id)}
                                  onCheckedChange={(checked) =>
                                    handleRecipientChange("students", student.id, checked as boolean)
                                  }
                                />
                                <Label htmlFor={`student-${student.id}`} className="text-sm flex-1 cursor-pointer">
                                  <div>{student.profiles?.full_name}</div>
                                  <div className="text-xs text-muted-foreground">
                                    {student.admission_number} • {student.profiles?.email}
                                  </div>
                                </Label>
                              </div>
                            ))}
                          </ScrollArea>
                        </div>

                        {/* Parents */}
                        <div className="space-y-2">
                          <div className="flex items-center justify-between">
                            <Label className="flex items-center gap-2">
                              <MailIcon className="h-4 w-4" />
                              Parents ({formData.recipients.parents.length} selected)
                            </Label>
                          </div>
                          <ScrollArea className="h-40 border rounded-lg p-2">
                            {getFilteredParents().map((parent: ParentRecipient, index: number) => (
                              <div key={`parent-${index}`} className="flex items-center space-x-2 py-2 hover:bg-muted/50 px-2 rounded">
                                <Checkbox
                                  id={`parent-${index}`}
                                checked={formData.recipients.parents.includes(parent.guardian_email || "")}
                                onCheckedChange={(checked) =>
                                  handleRecipientChange("parents", parent.guardian_email || "", checked as boolean)
                                  }
                                />
                                <Label htmlFor={`parent-${index}`} className="text-sm flex-1 cursor-pointer">
                                  <div>{parent.guardian_name}</div>
                                  <div className="text-xs text-muted-foreground">
                                    {parent.guardian_phone} • {parent.guardian_email}
                                  </div>
                                </Label>
                              </div>
                            ))}
                          </ScrollArea>
                        </div>

                        {/* Staff */}
                        <div className="space-y-2">
                          <div className="flex items-center justify-between">
                            <Label className="flex items-center gap-2">
                              <ChatIcon className="h-4 w-4" />
                              Staff ({formData.recipients.staff.length} selected)
                            </Label>
                          </div>
                          <ScrollArea className="h-40 border rounded-lg p-2">
                            {getFilteredStaff().map((staffMember: StaffRecipient) => (
                              <div key={staffMember.id} className="flex items-center space-x-2 py-2 hover:bg-muted/50 px-2 rounded">
                                <Checkbox
                                  id={`staff-${staffMember.id}`}
                                  checked={formData.recipients.staff.includes(staffMember.id)}
                                  onCheckedChange={(checked) =>
                                    handleRecipientChange("staff", staffMember.id, checked as boolean)
                                  }
                                />
                                <Label htmlFor={`staff-${staffMember.id}`} className="text-sm flex-1 cursor-pointer">
                                  <div>{staffMember.profiles?.full_name}</div>
                                  <div className="text-xs text-muted-foreground">
                                    {staffMember.profiles?.email}
                                  </div>
                                </Label>
                              </div>
                            ))}
                          </ScrollArea>
                        </div>
                      </TabsContent>
                    </Tabs>
                  </div>
                </>
              )}

              {step === 3 && (
                <>
                  <div className="space-y-6">
                    <div>
                      <h3 className="text-lg font-semibold mb-4">Review & Confirm</h3>
                      <p className="text-sm text-muted-foreground mb-4">
                        Please review your communication before sending
                      </p>
                    </div>

                    {/* Communication Details */}
                    <div className="border rounded-lg p-4 space-y-3">
                      <div className="flex items-center justify-between">
                        <h4 className="font-semibold text-sm">Communication Details</h4>
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          onClick={() => setStep(1)}
                        >
                          Edit
                        </Button>
                      </div>
                      <div className="space-y-2 text-sm">
                        <div className="flex items-center gap-2">
                          <span className="text-muted-foreground">Type:</span>
                          <span className="flex items-center gap-1">
                            {getCommunicationIcon(formData.type)} {formData.type.toUpperCase()}
                          </span>
                        </div>
                        {formData.subject && (
                          <div className="flex items-start gap-2">
                            <span className="text-muted-foreground">Subject:</span>
                            <span className="flex-1">{formData.subject}</span>
                          </div>
                        )}
                        <div className="flex items-start gap-2">
                          <span className="text-muted-foreground">Message:</span>
                          <div className="flex-1 bg-muted/50 p-3 rounded text-sm whitespace-pre-wrap">
                            {formData.body}
                          </div>
                        </div>
                        <div className="flex items-center gap-2 text-xs text-muted-foreground">
                          {formData.type === "sms" && `${formData.body.length} characters`}
                        </div>
                      </div>
                    </div>

                    {/* Recipients Summary */}
                    <div className="border rounded-lg p-4 space-y-3">
                      <div className="flex items-center justify-between">
                        <h4 className="font-semibold text-sm">Recipients</h4>
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          onClick={() => setStep(2)}
                        >
                          Edit
                        </Button>
                      </div>
                      <div className="flex items-center gap-2">
                        <Badge variant="secondary" className="text-base font-semibold">
                          {getTotalRecipients()} Total Recipients
                        </Badge>
                      </div>
                      <div className="grid grid-cols-3 gap-2 text-sm">
                        {formData.recipients.students.length > 0 && (
                          <div className="flex items-center gap-1">
                            <PeopleIcon className="h-4 w-4 text-blue-500" />
                            <span>{formData.recipients.students.length} Students</span>
                          </div>
                        )}
                        {formData.recipients.parents.length > 0 && (
                          <div className="flex items-center gap-1">
                            <MailIcon className="h-4 w-4 text-green-500" />
                            <span>{formData.recipients.parents.length} Parents</span>
                          </div>
                        )}
                        {formData.recipients.staff.length > 0 && (
                          <div className="flex items-center gap-1">
                            <ChatIcon className="h-4 w-4 text-purple-500" />
                            <span>{formData.recipients.staff.length} Staff</span>
                          </div>
                        )}
                      </div>

                      {/* Recipient List Preview */}
                      <ScrollArea className="max-h-32 border rounded p-2 mt-2">
                        <div className="space-y-1">
                          {getRecipientDetails().slice(0, 10).map((recipient, idx) => (
                            <div key={idx} className="text-sm flex items-center gap-2">
                              <Badge variant="outline" className="text-xs">
                                {recipient.type}
                              </Badge>
                              <span>{recipient.name}</span>
                            </div>
                          ))}
                          {getRecipientDetails().length > 10 && (
                            <div className="text-xs text-muted-foreground italic">
                              + {getRecipientDetails().length - 10} more recipients
                            </div>
                          )}
                        </div>
                      </ScrollArea>
                    </div>

                    {getTotalRecipients() === 0 && (
                      <div className="p-4 border border-warning/50 bg-warning/10 rounded-lg text-sm text-warning-foreground">
                        No recipients selected. Please go back and select at least one recipient.
                      </div>
                    )}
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
                      <CircularProgress className="mr-2 h-4 w-4 animate-spin" />
                    )}
                    <SendIcon className="mr-2 h-4 w-4" />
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
