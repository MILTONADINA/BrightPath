/**
 * Subject Catalog Management Page
 * Institution-level subject definitions
 */

import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { useAuth } from "@/contexts/AuthContext";
import { LoadingSpinner } from "@/components/shared/LoadingSpinner";
import { supabase } from "@/integrations/supabase/client.ts";
import { Plus, BookOpen, Star, Users } from "lucide-react";

export default function SubjectCatalog() {
  const { profile } = useAuth();

  const { data: subjects, isLoading } = useQuery({
    queryKey: ["subject-catalog", profile?.tenant_id],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("subject_catalog")
        .select("id, tenant_id, subject_code, name, department_id, is_core, optional_group_id, applicable_levels, weighting, credits, description, created_at, updated_at")
        .eq("tenant_id", profile?.tenant_id)
        .order("name", { ascending: true });

      if (error) throw error;
      return data || [];
    },
    enabled: !!profile?.tenant_id,
  });

  const { data: optionGroups } = useQuery({
    queryKey: ["option-groups", profile?.tenant_id],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("subject_option_groups")
        .select("id, tenant_id, name, description, min_selections, max_selections, created_at, updated_at")
        .eq("tenant_id", profile?.tenant_id);

      if (error) throw error;
      return data || [];
    },
    enabled: !!profile?.tenant_id,
  });

  if (isLoading) {
    return <LoadingSpinner size="lg" text="Loading subjects..." />;
  }

  const coreSubjects = subjects?.filter((s: unknown) => s.is_core) || [];
  const optionalSubjects = subjects?.filter((s: unknown) => !s.is_core) || [];

  const getOptionGroupName = (groupId: string | null) => {
    if (!groupId) return null;
    const group = optionGroups?.find((g: unknown) => g.id === groupId);
    return (group as unknown)?.name;
  };

  return (
    <div className="container mx-auto py-6 space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold">Subject Catalog</h1>
          <p className="text-muted-foreground">
            Institution-level subject definitions and option groups
          </p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline">
            <Users className="h-4 w-4 mr-2" />
            Option Groups
          </Button>
          <Button>
            <Plus className="h-4 w-4 mr-2" />
            Add Subject
          </Button>
        </div>
      </div>

      {/* Core Subjects */}
      <div className="space-y-4">
        <div className="flex items-center gap-2">
          <Star className="h-5 w-5 text-primary" />
          <h2 className="text-xl font-semibold">Core Subjects</h2>
          <Badge variant="secondary">{coreSubjects.length}</Badge>
        </div>
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {coreSubjects.map((subject: unknown) => (
            <Card key={subject.id}>
              <CardHeader>
                <CardTitle className="text-lg flex items-center justify-between">
                  {subject.name}
                  <Badge variant="default">Core</Badge>
                </CardTitle>
                <CardDescription>{subject.subject_code}</CardDescription>
              </CardHeader>
              <CardContent className="space-y-2">
                {subject.description && (
                  <p className="text-sm text-muted-foreground">{subject.description}</p>
                )}
                <div className="flex flex-wrap gap-2">
                  {subject.applicable_levels?.map((level: string) => (
                    <Badge key={level} variant="outline">{level}</Badge>
                  ))}
                </div>
                {subject.weighting && (
                  <p className="text-sm">
                    <span className="text-muted-foreground">Weight:</span> {subject.weighting}
                  </p>
                )}
              </CardContent>
            </Card>
          ))}
        </div>
      </div>

      {/* Optional Subjects */}
      {optionalSubjects.length > 0 && (
        <div className="space-y-4">
          <div className="flex items-center gap-2">
            <BookOpen className="h-5 w-5 text-primary" />
            <h2 className="text-xl font-semibold">Optional Subjects</h2>
            <Badge variant="secondary">{optionalSubjects.length}</Badge>
          </div>
          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            {optionalSubjects.map((subject: unknown) => {
              const groupName = getOptionGroupName(subject.optional_group_id);

              return (
                <Card key={subject.id}>
                  <CardHeader>
                    <CardTitle className="text-lg flex items-center justify-between">
                      {subject.name}
                      {groupName && <Badge variant="secondary">{groupName}</Badge>}
                    </CardTitle>
                    <CardDescription>{subject.subject_code}</CardDescription>
                  </CardHeader>
                  <CardContent className="space-y-2">
                    {subject.description && (
                      <p className="text-sm text-muted-foreground">{subject.description}</p>
                    )}
                    <div className="flex flex-wrap gap-2">
                      {subject.applicable_levels?.map((level: string) => (
                        <Badge key={level} variant="outline">{level}</Badge>
                      ))}
                    </div>
                    {subject.weighting && (
                      <p className="text-sm">
                        <span className="text-muted-foreground">Weight:</span> {subject.weighting}
                      </p>
                    )}
                  </CardContent>
                </Card>
              );
            })}
          </div>
        </div>
      )}

      {subjects?.length === 0 && (
        <Card>
          <CardContent className="py-12 text-center">
            <BookOpen className="h-12 w-12 mx-auto mb-4 text-muted-foreground" />
            <h3 className="text-lg font-semibold mb-2">No subjects defined</h3>
            <p className="text-muted-foreground mb-4">
              Create institution-level subjects that will be available across all classes
            </p>
            <Button>
              <Plus className="h-4 w-4 mr-2" />
              Add First Subject
            </Button>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
