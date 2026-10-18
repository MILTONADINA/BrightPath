import { useState } from 'react';
import Box from '@mui/material/Box';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Checkbox } from '@/components/ui/checkbox';
import { Label } from '@/components/ui/label';
import { useDepartmentPresets } from '@/hooks/useDepartmentPresets';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { backendApi } from '@/lib/backend-api';
import { useAuth } from '@/contexts/AuthContext';
import { toast } from 'sonner';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Badge } from '@/components/ui/badge';
import { ErrorState } from '@/components/shared/ErrorState';

interface DepartmentPresetsWizardProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function DepartmentPresetsWizard({ open, onOpenChange }: DepartmentPresetsWizardProps) {
  const { profile } = useAuth();
  const {
    data: presets = [],
    isLoading: presetsLoading,
    error: presetsError,
    refetch: refetchPresets,
  } = useDepartmentPresets();
  const queryClient = useQueryClient();

  const academicPresets = presets.filter((p) => p.type === 'academic');
  const administrativePresets = presets.filter((p) => p.type === 'administrative');

  // Pre-select recommended (academic + key admin)
  const recommendedIds = [
    ...academicPresets.slice(0, 6).map((p) => p.id),
    ...administrativePresets.filter((p) => ['ADM', 'EXAM', 'GC'].includes(p.code)).map((p) => p.id),
  ];

  const [selectedIds, setSelectedIds] = useState<string[] | null>(null);
  const selected = selectedIds ?? recommendedIds;

  const createMutation = useMutation({
    mutationFn: async () => {
      if (!profile?.school_id) throw new Error('No school context');

      const selectedPresets = presets.filter((p) => selected.includes(p.id));

      const departments = selectedPresets.map((preset) => ({
        school_id: profile.school_id!,
        tenant_id: profile.tenant_id!,
        name: preset.name,
        code: preset.code,
        description: preset.description,
      }));

      await backendApi.post('/departments/bulk', { departments });
    },
    onSuccess: () => {
      toast.success('Departments created successfully');
      onOpenChange(false);
      return queryClient.invalidateQueries({ queryKey: ['departments'] });
    },
    onError: (error: Error) => {
      toast.error('Failed to create departments', {
        description: error.message,
      });
    },
  });

  const togglePreset = (id: string) => {
    setSelectedIds((current) => {
      const prev = current ?? recommendedIds;
      return prev.includes(id) ? prev.filter((i) => i !== id) : [...prev, id];
    });
  };

  const selectAll = () => setSelectedIds(presets.map((p) => p.id));
  const selectRecommended = () => setSelectedIds(recommendedIds);
  const clearAll = () => setSelectedIds([]);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent sx={{ maxWidth: '3xl', maxHeight: '80vh' }}>
        <DialogHeader>
          <DialogTitle>Set Up Your Departments</DialogTitle>
          <DialogDescription>
            We've pre-selected the most common departments for your institution level. You can add
            or remove any before applying.
          </DialogDescription>
        </DialogHeader>

        {presetsLoading ? (
          <Box sx={{ p: 3, textAlign: 'center' }}>Loading department presets...</Box>
        ) : presetsError ? (
          // INV-TRUTH-001: a failed institution/preset read is not an empty
          // preset catalogue; keep the empty controls hidden behind an error.
          <ErrorState
            error={presetsError}
            title="Failed to load department presets"
            retry={() => {
              void refetchPresets();
            }}
          />
        ) : (
          <>
            <Box
              sx={{
                display: 'flex',
                flexDirection: 'column',
                gap: 2,
                overflowY: 'auto',
                py: 2,
                maxHeight: '50vh',
              }}
            >
              <Box sx={{ display: 'flex', gap: 1 }}>
                <Button type="button" variant="outline" size="sm" onClick={selectRecommended}>
                  Recommended
                </Button>
                <Button type="button" variant="outline" size="sm" onClick={selectAll}>
                  Select All
                </Button>
                <Button type="button" variant="outline" size="sm" onClick={clearAll}>
                  Clear All
                </Button>
                <Box sx={{ ml: 'auto', fontSize: '0.875rem', color: 'text.secondary' }}>
                  {selected.length} selected
                </Box>
              </Box>

              <Tabs defaultValue="academic">
                <TabsList
                  sx={{ display: 'grid', width: '100%', gridTemplateColumns: 'repeat(2, 1fr)' }}
                >
                  <TabsTrigger value="academic">Academic ({academicPresets.length})</TabsTrigger>
                  <TabsTrigger value="administrative">
                    Administrative ({administrativePresets.length})
                  </TabsTrigger>
                </TabsList>

                <TabsContent
                  value="academic"
                  sx={{ display: 'flex', flexDirection: 'column', gap: 1.5, mt: 2 }}
                >
                  {academicPresets.map((preset) => (
                    <Box
                      key={preset.id}
                      sx={{
                        display: 'flex',
                        alignItems: 'flex-start',
                        gap: 1.5,
                        borderRadius: 2,
                        border: 1,
                        borderColor: 'divider',
                        p: 1.5,
                        '&:hover': { bgcolor: 'action.selected' },
                      }}
                    >
                      <Checkbox
                        id={preset.id}
                        checked={selected.includes(preset.id)}
                        onCheckedChange={() => togglePreset(preset.id)}
                      />
                      <Box sx={{ flex: 1 }}>
                        <Label htmlFor={preset.id} sx={{ cursor: 'pointer', fontWeight: 500 }}>
                          {preset.name}
                        </Label>
                        <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>
                          Code: {preset.code}
                        </Box>
                        {preset.tags.length > 0 && (
                          <Box sx={{ display: 'flex', gap: 0.5, mt: 0.5 }}>
                            {preset.tags.map((tag) => (
                              <Badge key={tag} variant="secondary" sx={{ fontSize: '0.75rem' }}>
                                {tag}
                              </Badge>
                            ))}
                          </Box>
                        )}
                      </Box>
                    </Box>
                  ))}
                </TabsContent>

                <TabsContent
                  value="administrative"
                  sx={{ display: 'flex', flexDirection: 'column', gap: 1.5, mt: 2 }}
                >
                  {administrativePresets.map((preset) => (
                    <Box
                      key={preset.id}
                      sx={{
                        display: 'flex',
                        alignItems: 'flex-start',
                        gap: 1.5,
                        borderRadius: 2,
                        border: 1,
                        borderColor: 'divider',
                        p: 1.5,
                        '&:hover': { bgcolor: 'action.selected' },
                      }}
                    >
                      <Checkbox
                        id={preset.id}
                        checked={selected.includes(preset.id)}
                        onCheckedChange={() => togglePreset(preset.id)}
                      />
                      <Box sx={{ flex: 1 }}>
                        <Label htmlFor={preset.id} sx={{ cursor: 'pointer', fontWeight: 500 }}>
                          {preset.name}
                        </Label>
                        <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>
                          Code: {preset.code}
                        </Box>
                      </Box>
                    </Box>
                  ))}
                </TabsContent>
              </Tabs>
            </Box>

            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
                Cancel
              </Button>
              <Button
                onClick={() => createMutation.mutate()}
                disabled={selected.length === 0 || createMutation.isPending}
              >
                {createMutation.isPending
                  ? 'Creating...'
                  : `Apply ${selected.length} Department${selected.length !== 1 ? 's' : ''}`}
              </Button>
            </DialogFooter>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}
