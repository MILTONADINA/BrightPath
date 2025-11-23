/**
 * Report Templates Hook
 * Manages reusable analytics report templates
 */

import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { useToast } from "@/hooks/use-toast";

export interface ReportTemplate {
  id: string;
  tenant_id: string;
  organization_id: string | null;
  name: string;
  description: string | null;
  report_type: 'finance' | 'academic' | 'attendance' | 'enrollment' | 'custom';
  query_config: unknown;
  visualization_config: unknown;
  filters: unknown;
  is_public: boolean;
  created_by: string | null;
  created_at: string;
  updated_at: string;
}

export function useReportTemplates() {
  const { profile } = useAuth();
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const { data: templates, isLoading } = useQuery({
    queryKey: ["report-templates", profile?.tenant_id],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("report_templates" as any)
        .select("id, tenant_id, organization_id, name, description, report_type, query_config, visualization_config, filters, is_public, created_by, created_at, updated_at")
        .eq("tenant_id", profile?.tenant_id ?? "")
        .order("created_at", { ascending: false });

      if (error) throw error;
      return (data || []) as unknown as ReportTemplate[];
    },
    enabled: !!profile?.tenant_id,
  });

  const createMutation = useMutation({
    mutationFn: async (templateData: Omit<ReportTemplate, 'id' | 'created_at' | 'updated_at' | 'tenant_id' | 'created_by'>) => {
      const { data, error } = await supabase
        .from("report_templates" as any)
        .insert({
          ...templateData,
          tenant_id: profile?.tenant_id ?? "",
          created_by: profile?.id ?? "",
        })
        .select()
        .single();

      if (error) throw error;
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["report-templates"] });
      toast({
        title: "Report template created",
        description: "You can now use this template to generate reports.",
      });
    },
    onError: (error: unknown) => {
      toast({
        title: "Failed to create template",
        description: (error instanceof Error ? error.message : String(error)),
        variant: "destructive",
      });
    },
  });

  const updateMutation = useMutation({
    mutationFn: async ({ id, ...updates }: Partial<ReportTemplate> & { id: string }) => {
      const { error } = await supabase
        .from("report_templates" as any)
        .update(updates)
        .eq("id", id);

      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["report-templates"] });
      toast({
        title: "Template updated",
      });
    },
    onError: (error: unknown) => {
      toast({
        title: "Failed to update template",
        description: (error instanceof Error ? error.message : String(error)),
        variant: "destructive",
      });
    },
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase
        .from("report_templates" as any)
        .delete()
        .eq("id", id);

      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["report-templates"] });
      toast({
        title: "Template deleted",
      });
    },
    onError: (error: unknown) => {
      toast({
        title: "Failed to delete template",
        description: (error instanceof Error ? error.message : String(error)),
        variant: "destructive",
      });
    },
  });

  return {
    templates: templates || [],
    isLoading,
    createTemplate: createMutation.mutate,
    updateTemplate: updateMutation.mutate,
    deleteTemplate: deleteMutation.mutate,
    isCreating: createMutation.isPending,
    isUpdating: updateMutation.isPending,
    isDeleting: deleteMutation.isPending,
  };
}
