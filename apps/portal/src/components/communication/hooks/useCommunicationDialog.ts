import { useState, useEffect } from "react";
import { useCreateCommunication, useStudentsForCommunication, useParentsForCommunication, useStaffForCommunication, useAddCommunicationRecipients, CommunicationWithDetails } from "@/hooks/useCommunication";
import { useClassSections } from "@/hooks/useAcademicData";
import { useDepartments } from "@/hooks/queries/useStaff";
import { fetchClassEnrollmentIds, fetchDepartmentStaffIds } from "@/lib/api/communication";

// ── Shared types ──────────────────────────────────────────────────────

export interface StudentRecipient {
  id: string;
  profiles: {
    full_name: string | null;
    email: string | null;
  } | null;
  admission_number?: string | null;
}

export interface ParentRecipient {
  guardian_name: string | null;
  guardian_email: string | null;
  guardian_phone: string | null;
}

export interface StaffRecipient {
  id: string;
  profiles: {
    full_name: string | null;
    email: string | null;
  } | null;
}

export interface ClassSection {
  id: string;
  name: string;
}

export interface Department {
  id: string;
  name: string;
}

export interface CommunicationFormData {
  type: string;
  subject: string;
  body: string;
  recipients: {
    students: string[];
    parents: string[];
    staff: string[];
  };
  parent_id: string | null;
}

export interface UseCommunicationDialogOptions {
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

// ── Helper ────────────────────────────────────────────────────────────

export const getCommunicationIcon = (type: string) => {
  switch (type) {
    case "sms": return "\u{1F4F1}";
    case "email": return "\u{1F4E7}";
    case "whatsapp": return "\u{1F4AC}";
    default: return "\u{1F4E2}";
  }
};

// ── Hook ──────────────────────────────────────────────────────────────

export function useCommunicationDialog({
  open,
  onOpenChange,
  communication,
  isViewOnly = false,
  initialMessage,
}: UseCommunicationDialogOptions) {
  const createMutation = useCreateCommunication();
  const addRecipientsMutation = useAddCommunicationRecipients();
  const { data: students } = useStudentsForCommunication();
  const { data: parents } = useParentsForCommunication();
  const { data: staff } = useStaffForCommunication();
  const { data: classes } = useClassSections();
  const { data: departments } = useDepartments();

  const [formData, setFormData] = useState<CommunicationFormData>({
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

  return {
    // State
    formData,
    setFormData,
    step,
    setStep,
    recipientTab,
    setRecipientTab,
    searchQuery,
    setSearchQuery,
    selectedClass,
    setSelectedClass,
    selectedDepartment,
    setSelectedDepartment,

    // Data
    students,
    parents,
    staff,
    classes,
    departments,

    // Mutations
    createMutation,
    addRecipientsMutation,

    // Handlers
    handleSubmit,
    handleRecipientChange,
    handleSelectAll,
    handleSelectByClass,
    handleSelectByDepartment,

    // Derived
    getFilteredStudents,
    getFilteredParents,
    getFilteredStaff,
    getTotalRecipients,
    getRecipientDetails,
  };
}
