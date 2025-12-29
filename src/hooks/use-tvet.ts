import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { backendApi } from "@/lib/backend-api";
import { useToast } from "@/hooks/use-toast";

// Types
interface CompetencyUnit {
  id: string;
  code: string;
  title: string;
  description?: string;
  level?: string;
  program_id?: string;
  credit_value?: number;
  programs?: { name: string };
  tenant_id: string;
}

interface CompetencyAssessment {
  id: string;
  student_id: string;
  competency_unit_id: string;
  assessment_date: string;
  theory_result: 'competent' | 'not_yet_competent' | 'pending';
  practical_result: 'competent' | 'not_yet_competent' | 'pending';
  overall_result: 'competent' | 'not_yet_competent';
  remarks?: string;
  assessor_id?: string;
  competency_units?: CompetencyUnit;
  students?: { first_name: string; last_name: string };
}

interface IndustryAttachment {
  id: string;
  student_id: string;
  company_name: string;
  company_address?: string;
  supervisor_name?: string;
  supervisor_phone?: string;
  supervisor_email?: string;
  start_date: string;
  end_date: string;
  status: string;
  logbook_url?: string;
  evaluation_score?: number;
  institution_supervisor_id?: string;
  students?: { first_name: string; last_name: string };
  attachment_logbooks?: LogbookEntry[];
}

interface LogbookEntry {
  id: string;
  attachment_id: string;
  log_date: string;
  activities: string;
  learnings?: string;
  hours_worked?: number;
  supervisor_approved: boolean;
  supervisor_approved_at?: string;
}

interface StudentCompetencyProgress {
  progress: {
    unit: CompetencyUnit;
    status: string;
    latestAssessment?: CompetencyAssessment;
    attemptCount: number;
  }[];
  summary: {
    totalUnits: number;
    competentUnits: number;
    progressPercentage: number;
    notYetCompetent: number;
    notAssessed: number;
  };
}

interface TvetStats {
  totalCompetencyUnits: number;
  totalAssessments: number;
  competentAssessments: number;
  competencyRate: number;
  activeAttachments: number;
  pendingAttachmentApprovals: number;
}

// ========== COMPETENCY UNITS ==========
export function useCompetencyUnits(filters?: {
  programId?: string;
  level?: string;
  search?: string;
}) {
  return useQuery({
    queryKey: ["competency-units", filters],
    queryFn: async () => {
      const params = new URLSearchParams();
      if (filters?.programId) params.append("programId", filters.programId);
      if (filters?.level) params.append("level", filters.level);
      if (filters?.search) params.append("search", filters.search);
      
      const { data } = await backendApi.get(`/tvet/competency-units?${params}`);
      return data.data as CompetencyUnit[];
    },
  });
}

export function useCompetencyUnit(id: string) {
  return useQuery({
    queryKey: ["competency-unit", id],
    queryFn: async () => {
      const { data } = await backendApi.get(`/tvet/competency-units/${id}`);
      return data.data;
    },
    enabled: !!id,
  });
}

export function useCreateCompetencyUnit() {
  const queryClient = useQueryClient();
  const { toast } = useToast();

  return useMutation({
    mutationFn: async (unit: Partial<CompetencyUnit>) => {
      const { data } = await backendApi.post("/tvet/competency-units", unit);
      return data.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["competency-units"] });
      toast({ title: "Competency unit created successfully" });
    },
    onError: () => {
      toast({ title: "Failed to create competency unit", variant: "destructive" });
    },
  });
}

// ========== COMPETENCY ASSESSMENTS ==========
export function useCompetencyAssessments(filters?: {
  studentId?: string;
  unitId?: string;
  assessorId?: string;
  result?: string;
  fromDate?: string;
  toDate?: string;
}) {
  return useQuery({
    queryKey: ["competency-assessments", filters],
    queryFn: async () => {
      const params = new URLSearchParams();
      if (filters?.studentId) params.append("studentId", filters.studentId);
      if (filters?.unitId) params.append("unitId", filters.unitId);
      if (filters?.assessorId) params.append("assessorId", filters.assessorId);
      if (filters?.result) params.append("result", filters.result);
      if (filters?.fromDate) params.append("fromDate", filters.fromDate);
      if (filters?.toDate) params.append("toDate", filters.toDate);
      
      const { data } = await backendApi.get(`/tvet/assessments?${params}`);
      return data.data as CompetencyAssessment[];
    },
  });
}

export function useCreateCompetencyAssessment() {
  const queryClient = useQueryClient();
  const { toast } = useToast();

  return useMutation({
    mutationFn: async (assessment: Partial<CompetencyAssessment>) => {
      const { data } = await backendApi.post("/tvet/assessments", assessment);
      return data.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["competency-assessments"] });
      toast({ title: "Assessment recorded successfully" });
    },
    onError: () => {
      toast({ title: "Failed to record assessment", variant: "destructive" });
    },
  });
}

export function useUpdateCompetencyAssessment() {
  const queryClient = useQueryClient();
  const { toast } = useToast();

  return useMutation({
    mutationFn: async ({ id, ...data }: Partial<CompetencyAssessment> & { id: string }) => {
      const response = await backendApi.patch(`/tvet/assessments/${id}`, data);
      return response.data.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["competency-assessments"] });
      toast({ title: "Assessment updated successfully" });
    },
    onError: () => {
      toast({ title: "Failed to update assessment", variant: "destructive" });
    },
  });
}

// ========== INDUSTRY ATTACHMENTS ==========
export function useIndustryAttachments(filters?: {
  studentId?: string;
  status?: string;
  supervisorId?: string;
  upcoming?: boolean;
  ongoing?: boolean;
}) {
  return useQuery({
    queryKey: ["industry-attachments", filters],
    queryFn: async () => {
      const params = new URLSearchParams();
      if (filters?.studentId) params.append("studentId", filters.studentId);
      if (filters?.status) params.append("status", filters.status);
      if (filters?.supervisorId) params.append("supervisorId", filters.supervisorId);
      if (filters?.upcoming) params.append("upcoming", "true");
      if (filters?.ongoing) params.append("ongoing", "true");
      
      const { data } = await backendApi.get(`/tvet/attachments?${params}`);
      return data.data as IndustryAttachment[];
    },
  });
}

export function useIndustryAttachment(id: string) {
  return useQuery({
    queryKey: ["industry-attachment", id],
    queryFn: async () => {
      const { data } = await backendApi.get(`/tvet/attachments/${id}`);
      return data.data as IndustryAttachment;
    },
    enabled: !!id,
  });
}

export function useCreateIndustryAttachment() {
  const queryClient = useQueryClient();
  const { toast } = useToast();

  return useMutation({
    mutationFn: async (attachment: Partial<IndustryAttachment>) => {
      const { data } = await backendApi.post("/tvet/attachments", attachment);
      return data.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["industry-attachments"] });
      toast({ title: "Attachment created successfully" });
    },
    onError: () => {
      toast({ title: "Failed to create attachment", variant: "destructive" });
    },
  });
}

export function useApproveAttachment() {
  const queryClient = useQueryClient();
  const { toast } = useToast();

  return useMutation({
    mutationFn: async (id: string) => {
      const { data } = await backendApi.post(`/tvet/attachments/${id}/approve`);
      return data.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["industry-attachments"] });
      toast({ title: "Attachment approved" });
    },
    onError: () => {
      toast({ title: "Failed to approve attachment", variant: "destructive" });
    },
  });
}

export function useStartAttachment() {
  const queryClient = useQueryClient();
  const { toast } = useToast();

  return useMutation({
    mutationFn: async (id: string) => {
      const { data } = await backendApi.post(`/tvet/attachments/${id}/start`);
      return data.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["industry-attachments"] });
      toast({ title: "Attachment started" });
    },
    onError: () => {
      toast({ title: "Failed to start attachment", variant: "destructive" });
    },
  });
}

export function useCompleteAttachment() {
  const queryClient = useQueryClient();
  const { toast } = useToast();

  return useMutation({
    mutationFn: async ({ id, evaluationScore }: { id: string; evaluationScore: number }) => {
      const { data } = await backendApi.post(`/tvet/attachments/${id}/complete`, { evaluationScore });
      return data.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["industry-attachments"] });
      toast({ title: "Attachment completed" });
    },
    onError: () => {
      toast({ title: "Failed to complete attachment", variant: "destructive" });
    },
  });
}

// ========== LOGBOOK ==========
export function useLogbookEntries(attachmentId: string) {
  return useQuery({
    queryKey: ["logbook-entries", attachmentId],
    queryFn: async () => {
      const { data } = await backendApi.get(`/tvet/attachments/${attachmentId}/logbook`);
      return data.data as LogbookEntry[];
    },
    enabled: !!attachmentId,
  });
}

export function useAddLogbookEntry() {
  const queryClient = useQueryClient();
  const { toast } = useToast();

  return useMutation({
    mutationFn: async ({ attachmentId, ...entry }: Partial<LogbookEntry> & { attachmentId: string }) => {
      const { data } = await backendApi.post(`/tvet/attachments/${attachmentId}/logbook`, entry);
      return data.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["logbook-entries"] });
      toast({ title: "Logbook entry added" });
    },
    onError: () => {
      toast({ title: "Failed to add logbook entry", variant: "destructive" });
    },
  });
}

export function useApproveLogbookEntry() {
  const queryClient = useQueryClient();
  const { toast } = useToast();

  return useMutation({
    mutationFn: async (id: string) => {
      const { data } = await backendApi.post(`/tvet/logbook/${id}/approve`);
      return data.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["logbook-entries"] });
      toast({ title: "Logbook entry approved" });
    },
    onError: () => {
      toast({ title: "Failed to approve entry", variant: "destructive" });
    },
  });
}

// ========== STUDENT PROGRESS ==========
export function useStudentCompetencyProgress(studentId: string, programId?: string) {
  return useQuery({
    queryKey: ["student-competency-progress", studentId, programId],
    queryFn: async () => {
      const params = new URLSearchParams();
      if (programId) params.append("programId", programId);
      
      const { data } = await backendApi.get(`/tvet/students/${studentId}/progress?${params}`);
      return data.data as StudentCompetencyProgress;
    },
    enabled: !!studentId,
  });
}

// ========== STATS ==========
export function useTvetStats() {
  return useQuery({
    queryKey: ["tvet-stats"],
    queryFn: async () => {
      const { data } = await backendApi.get("/tvet/stats");
      return data.data as TvetStats;
    },
  });
}

