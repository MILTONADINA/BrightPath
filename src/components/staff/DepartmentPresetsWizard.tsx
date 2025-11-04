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
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import { useDepartmentPresets } from "@/hooks/useDepartmentPresets";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client.ts";
import { useAuth } from "@/contexts/AuthContext";
import { toast } from "sonner";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Badge } from "@/components/ui/badge";

interface DepartmentPresetsWizardProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function DepartmentPresetsWizard({
  open,
  onOpenChange,
}: DepartmentPresetsWizardProps) {
  const { profile } = useAuth();
  const { data: presets = [], isLoading } = useDepartmentPresets();
  const queryClient = useQueryClient();

  const academicPresets = presets.filter((p) => p.type === "academic");
  const administrativePresets = presets.filter((p) => p.type === "administrative");

  // Pre-select recommended (academic + key admin)
  const recommendedIds = [
    ...academicPresets.slice(0, 6).map((p) => p.id),
    ...administrativePresets.filter((p) =>
      ["ADM", "EXAM", "GC"].includes(p.code)
    ).map((p) => p.id),
  ];

  const [selectedIds, setSelectedIds] = useState<string[]>(recommendedIds);

  const createMutation = useMutation({
    mutationFn: async () => {
      if (!profile?.school_id) throw new Error("No school context");

      const selectedPresets = presets.filter((p) => selectedIds.includes(p.id));

      const { error } = await supabase.from("departments").insert(
        selectedPresets.map((preset) => ({
          school_id: profile.school_id,
          name: preset.name,
          code: preset.code,
          type: preset.type,
          tags: preset.tags,
          level: preset.institution_level,
          is_active: true,
          description: preset.description,
        }))
      );

      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["departments"] });
      toast.success("Departments created successfully");
      onOpenChange(false);
    },
    onError: (error: Error) => {
      toast.error("Failed to create departments", {
        description: error.message,
      });
    },
  });

  const togglePreset = (id: string) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((i) => i !== id) : [...prev, id]
    );
  };

  const selectAll = () => setSelectedIds(presets.map((p) => p.id));
  const selectRecommended = () => setSelectedIds(recommendedIds);
  const clearAll = () => setSelectedIds([]);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-3xl max-h-[80vh]">
        <DialogHeader>
          <DialogTitle>Set Up Your Departments</DialogTitle>
          <DialogDescription>
            We've pre-selected the most common departments for your institution level.
            You can add or remove any before applying.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4 overflow-y-auto py-4 max-h-[50vh]">
          <div className="flex gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={selectRecommended}
            >
              Recommended
            </Button>
            <Button type="button" variant="outline" size="sm" onClick={selectAll}>
              Select All
            </Button>
            <Button type="button" variant="outline" size="sm" onClick={clearAll}>
              Clear All
            </Button>
            <div className="ml-auto text-sm text-muted-foreground">
              {selectedIds.length} selected
            </div>
          </div>

          <Tabs defaultValue="academic">
            <TabsList className="grid w-full grid-cols-2">
              <TabsTrigger value="academic">
                Academic ({academicPresets.length})
              </TabsTrigger>
              <TabsTrigger value="administrative">
                Administrative ({administrativePresets.length})
              </TabsTrigger>
            </TabsList>

            <TabsContent value="academic" className="space-y-3 mt-4">
              {academicPresets.map((preset) => (
                <div
                  key={preset.id}
                  className="flex items-start space-x-3 rounded-lg border p-3 hover:bg-accent/50"
                >
                  <Checkbox
                    id={preset.id}
                    checked={selectedIds.includes(preset.id)}
                    onCheckedChange={() => togglePreset(preset.id)}
                  />
                  <div className="flex-1">
                    <Label
                      htmlFor={preset.id}
                      className="cursor-pointer font-medium"
                    >
                      {preset.name}
                    </Label>
                    <p className="text-sm text-muted-foreground">
                      Code: {preset.code}
                    </p>
                    {preset.tags.length > 0 && (
                      <div className="flex gap-1 mt-1">
                        {preset.tags.map((tag) => (
                          <Badge key={tag} variant="secondary" className="text-xs">
                            {tag}
                          </Badge>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              ))}
            </TabsContent>

            <TabsContent value="administrative" className="space-y-3 mt-4">
              {administrativePresets.map((preset) => (
                <div
                  key={preset.id}
                  className="flex items-start space-x-3 rounded-lg border p-3 hover:bg-accent/50"
                >
                  <Checkbox
                    id={preset.id}
                    checked={selectedIds.includes(preset.id)}
                    onCheckedChange={() => togglePreset(preset.id)}
                  />
                  <div className="flex-1">
                    <Label
                      htmlFor={preset.id}
                      className="cursor-pointer font-medium"
                    >
                      {preset.name}
                    </Label>
                    <p className="text-sm text-muted-foreground">
                      Code: {preset.code}
                    </p>
                  </div>
                </div>
              ))}
            </TabsContent>
          </Tabs>
        </div>

        <DialogFooter>
          <Button
            type="button"
            variant="outline"
            onClick={() => onOpenChange(false)}
          >
            Cancel
          </Button>
          <Button
            onClick={() => createMutation.mutate()}
            disabled={selectedIds.length === 0 || createMutation.isPending}
          >
            {createMutation.isPending
              ? "Creating..."
              : `Apply ${selectedIds.length} Department${selectedIds.length !== 1 ? "s" : ""}`}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
