import { prodConsole } from "@/lib/production-logger";
import { useState, useEffect, useMemo } from "react";
import { useCreateCommunication, useStudentsForCommunication, useParentsForCommunication, useStaffForCommunication, useAddCommunicationRecipients, useSendCommunication } from "@/hooks/useCommunication";
import { useClassSections } from "@/hooks/useAcademicData";
import { useDepartments } from "@/hooks/queries/useStaff";
import {
  fetchClassEnrollmentIds,
  fetchDepartmentStaffIds,
  RECIPIENT_GROUP_RESOLUTION_UNAVAILABLE,
} from "@/lib/api/communication";
import { toast } from "@/hooks/useToast";
import type {
  StudentRecipient,
  ParentRecipient,
  StaffRecipient,
  CommunicationFormData,
  UseCommunicationDialogOptions,
} from "./types";
import { toParentRecipients, toStaffRecipients, toStudentRecipients } from "./recipientRows";

const MAX_RECIPIENTS_PER_COMMUNICATION = 100;

export function useCommunicationDialog({
  open,
  onOpenChange,
  communication,
  isViewOnly = false,
  initialMessage,
}: UseCommunicationDialogOptions) {
  const createMutation = useCreateCommunication();
  const addRecipientsMutation = useAddCommunicationRecipients();
  const sendMutation = useSendCommunication();
  const { data: studentRows } = useStudentsForCommunication();
  const { data: parentRows } = useParentsForCommunication();
  const { data: staffRows } = useStaffForCommunication();
  const students = useMemo(() => toStudentRecipients(studentRows), [studentRows]);
  const parents = useMemo(() => toParentRecipients(parentRows), [parentRows]);
  const staff = useMemo(() => toStaffRecipients(staffRows), [staffRows]);
  const { data: classes } = useClassSections();
  const { data: departments } = useDepartments();

  const [formData, setFormData] = useState<CommunicationFormData>({
    type: "sms",
    subject: "",
    body: "",
    recipients: { students: [], parents: [], staff: [] },
    parent_id: null,
  });

  const [step, setStep] = useState(1);
  const [recipientTab, setRecipientTab] = useState("groups");
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedClass, setSelectedClass] = useState<string>("");
  const [selectedDepartment, setSelectedDepartment] = useState<string>("");
  const [draftIdempotencyKey, setDraftIdempotencyKey] = useState(() =>
    crypto.randomUUID(),
  );

  useEffect(() => {
    if (communication) {
      setFormData({
        type: communication.type || "sms",
        subject: communication.subject || "",
        body: communication.body || "",
        recipients: { students: [], parents: [], staff: [] },
        parent_id: null,
      });
    } else if (!open) {
      setFormData({
        type: "sms",
        subject: "",
        body: "",
        recipients: { students: [], parents: [], staff: [] },
        parent_id: null,
      });
      setStep(1);
      setDraftIdempotencyKey(crypto.randomUUID());
    } else if (open && initialMessage) {
      setFormData({
        type: "sms",
        subject: initialMessage.subject || "",
        body: initialMessage.body || "",
        recipients: { students: [], parents: [], staff: [] },
        parent_id: initialMessage.parentId,
      });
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

    const allRecipients = [
      ...formData.recipients.students.map(id => ({ recipient_id: id, recipient_type: "student" as const })),
      ...formData.recipients.parents.map(id => ({ recipient_id: id, recipient_type: "parent" as const })),
      ...formData.recipients.staff.map(id => ({ recipient_id: id, recipient_type: "staff" as const })),
    ];
    if (allRecipients.length > MAX_RECIPIENTS_PER_COMMUNICATION) {
      toast({
        title: "Too many recipients",
        description: `Select no more than ${MAX_RECIPIENTS_PER_COMMUNICATION} recipients per communication.`,
        variant: "destructive",
      });
      return;
    }

    try {
      const result = await createMutation.mutateAsync({
        type: formData.type,
        subject: formData.subject,
        body: formData.body,
        idempotencyKey: draftIdempotencyKey,
      });
      if (allRecipients.length > 0) {
        await addRecipientsMutation.mutateAsync({
          communicationId: result.id,
          recipients: allRecipients,
        });
      }

      await sendMutation.mutateAsync(result.id);
      onOpenChange(false);
    } catch (error) {
      prodConsole.error('Failed to create communication:', error);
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
      ids = students?.map((s: StudentRecipient) => s.recipient_id).filter((id): id is string => !!id) || [];
    } else if (type === "parents") {
      ids = parents?.map((p: ParentRecipient) => p.recipient_id).filter(Boolean) as string[] || [];
    } else if (type === "staff") {
      ids = staff?.map((s: StaffRecipient) => s.recipient_id).filter((id): id is string => !!id) || [];
    }
    setFormData(prev => ({
      ...prev,
      recipients: { ...prev.recipients, [type]: ids }
    }));
  };

  // GATED: class/department recipient-group resolution has no backend route, so
  // the two group-add controls are disabled in CommunicationRecipientSelect. The
  // handlers stay defensively wired but treat the known-unavailable sentinel as a
  // quiet no-op (never a swallowed 404, never an error toast). Users add members
  // individually on the Individuals tab.
  const isGroupResolutionUnavailable = (error: unknown) =>
    error instanceof Error && error.message === RECIPIENT_GROUP_RESOLUTION_UNAVAILABLE;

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
      if (isGroupResolutionUnavailable(error)) return;
      const { prodConsole } = await import("@/lib/production-logger");
      prodConsole.error("Error selecting students by class:", error);
      toast({ title: "Selection failed", description: "Could not select students for that class. Please try again.", variant: "destructive" });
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
      if (isGroupResolutionUnavailable(error)) return;
      const { prodConsole } = await import("@/lib/production-logger");
      prodConsole.error("Error selecting staff by department:", error);
      toast({ title: "Selection failed", description: "Could not select staff for that department. Please try again.", variant: "destructive" });
    }
  };

  const getFilteredStudents = () => {
    if (!students) return [];
    return students.filter((s: StudentRecipient) => !!s.recipient_id && (
      s.full_name?.toLowerCase().includes(searchQuery.toLowerCase()) ||
      s.admission_number?.toLowerCase().includes(searchQuery.toLowerCase())
    ));
  };

  const getFilteredParents = () => {
    if (!parents) return [];
    return parents.filter((p) =>
      // Drop guardians with no linked user account: their recipient_id is null,
      // which the backend @IsUUID() rejects (the row would be silently dropped).
      !!p.recipient_id && (
        p.full_name?.toLowerCase().includes(searchQuery.toLowerCase()) ||
        p.phone?.toLowerCase().includes(searchQuery.toLowerCase()) ||
        p.email?.toLowerCase().includes(searchQuery.toLowerCase())
      )
    );
  };

  const getFilteredStaff = () => {
    if (!staff) return [];
    return staff.filter((s: StaffRecipient) => !!s.recipient_id && (
      s.full_name?.toLowerCase().includes(searchQuery.toLowerCase()) ||
      s.staff_number?.toLowerCase().includes(searchQuery.toLowerCase())
    ));
  };

  const getTotalRecipients = () => {
    return formData.recipients.students.length +
           formData.recipients.parents.length +
           formData.recipients.staff.length;
  };

  const getRecipientDetails = () => {
    const studentDetails = formData.recipients.students
      .map(id => students?.find((s: StudentRecipient) => s.recipient_id === id))
      .filter(Boolean)
      .map((s) => ({ name: s?.full_name, type: "Student" }));

    const parentDetails = formData.recipients.parents
      .map(recipientId => parents?.find((p) => p.recipient_id === recipientId))
      .filter(Boolean)
      .map((p) => ({ name: p?.full_name, type: "Parent" }));

    const staffDetails = formData.recipients.staff
      .map(id => staff?.find((s: StaffRecipient) => s.recipient_id === id))
      .filter(Boolean)
      .map((s) => ({ name: s?.full_name, type: "Staff" }));

    return [...studentDetails, ...parentDetails, ...staffDetails];
  };

  return {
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
    students,
    parents,
    staff,
    classes,
    departments,
    createMutation,
    addRecipientsMutation,
    sendMutation,
    handleSubmit,
    handleRecipientChange,
    handleSelectAll,
    handleSelectByClass,
    handleSelectByDepartment,
    getFilteredStudents,
    getFilteredParents,
    getFilteredStaff,
    getTotalRecipients,
    getRecipientDetails,
  };
}
