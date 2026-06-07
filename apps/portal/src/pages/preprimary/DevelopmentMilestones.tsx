import React from 'react';
import CheckCircleIcon from "@mui/icons-material/CheckCircle";
import ChildCareIcon from "@mui/icons-material/ChildCare";
import CircleIcon from "@mui/icons-material/Circle";
import FilterListIcon from "@mui/icons-material/FilterList";
import SearchIcon from "@mui/icons-material/Search";
import StarIcon from "@mui/icons-material/Star";
import TrendingUpIcon from "@mui/icons-material/TrendingUp";

import { useAuth } from '@/contexts/AuthContext';
import {
  useECDChildren,
  useDevelopmentalMilestones,
  useChildMilestoneProgress,
  useRecordMilestoneProgress,
} from '@/hooks/usePreprimary';

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { MilestoneRecordDialog } from './MilestoneRecordDialog';
import { domainConfig, statusConfig, getSampleMilestones } from './milestonesConfig';
import { toast } from 'sonner';
import { useState } from 'react';

import Box from "@mui/material/Box";

interface Milestone {
  id: string;
  domain: string;
  milestone_name: string;
  description?: string;
  age_range_months_min?: number;
  age_range_months_max?: number;
  is_active?: boolean;
}

interface _ProgressData {
  status: string;
  notes: string;
}

// Map the Tailwind tokens stored in milestonesConfig to MUI palette values
// so the styling renders (Tailwind is not in this build).
const domainTextColor: Record<string, string> = {
  'text-blue-500': 'info.main',
  'text-green-500': 'success.main',
  'text-orange-500': 'warning.main',
  'text-pink-500': 'secondary.main',
  'text-purple-500': 'secondary.dark',
  'text-yellow-500': 'warning.light',
};
const domainBgColor: Record<string, string> = {
  'bg-blue-50': 'info.light',
  'bg-green-50': 'success.light',
  'bg-orange-50': 'warning.light',
  'bg-pink-50': 'secondary.light',
  'bg-purple-50': 'secondary.light',
  'bg-yellow-50': 'warning.light',
};
const statusBgColor: Record<string, string> = {
  'bg-gray-200': 'grey.300',
  'bg-yellow-300': 'warning.light',
  'bg-blue-300': 'info.light',
  'bg-green-400': 'success.main',
  'bg-purple-400': 'secondary.main',
};
// Map milestone status keys to a Badge variant (the MUI-native way to color a chip).
const statusBadgeVariant: Record<string, 'secondary' | 'warning' | 'default' | 'success'> = {
  not_started: 'secondary',
  emerging: 'warning',
  developing: 'default',
  achieved: 'success',
  exceeded: 'default',
};


const DevelopmentMilestones: React.FC = () => {
  useAuth();
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedDomain, setSelectedDomain] = useState<string>('all');
  const [selectedChild, setSelectedChild] = useState<string>('');
  const [isRecordDialogOpen, setIsRecordDialogOpen] = useState(false);
  const [selectedMilestone, setSelectedMilestone] = useState<Milestone | null>(null);
  const [recordForm, setRecordForm] = useState({ status: '', notes: '' });

  // Use hooks instead of inline queries
  const { data: children } = useECDChildren();
  const { data: milestones, isLoading } = useDevelopmentalMilestones();
  const { data: childProgress } = useChildMilestoneProgress(selectedChild || undefined);
  const recordProgressMutation = useRecordMilestoneProgress();

  // Handle recording progress
  const _handleRecordSubmit = () => {
    if (!selectedChild || !selectedMilestone) return;
    recordProgressMutation.mutate({
      studentId: selectedChild,
      milestoneId: selectedMilestone.id,
      status: recordForm.status,
      notes: recordForm.notes,
    }, {
      onSuccess: () => {
        setIsRecordDialogOpen(false);
        setRecordForm({ status: '', notes: '' });
      },
    });
  };

  // Filter milestones
  const filteredMilestones = (milestones || getSampleMilestones())?.filter(m => {
    const matchesSearch = m.milestone_name.toLowerCase().includes(searchTerm.toLowerCase()) ||
                          m.description?.toLowerCase().includes(searchTerm.toLowerCase());
    const matchesDomain = selectedDomain === 'all' || m.domain === selectedDomain;
    return matchesSearch && matchesDomain;
  });


  // Group by domain
  const groupedMilestones = filteredMilestones?.reduce((acc, m) => {
    if (!acc[m.domain]) acc[m.domain] = [];
    acc[m.domain].push(m);
    return acc;
  }, {} as Record<string, typeof milestones>);

  // Get progress status for a milestone
  const getProgressStatus = (milestoneId: string) => {
    const progress = childProgress?.find(p => p.milestone_id === milestoneId);
    return progress?.status || 'not_started';
  };

  const handleRecordProgress = (milestone: Milestone) => {
    if (!selectedChild) {
      toast.error('Please select a child first');
      return;
    }
    setSelectedMilestone(milestone);
    setRecordForm({ status: getProgressStatus(milestone.id), notes: '' });
    setIsRecordDialogOpen(true);
  };

  return (
    <>
      <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
        {/* Header */}
        <Box sx={{ display: 'flex', flexDirection: { xs: 'column', md: 'row' }, alignItems: { md: 'center' }, justifyContent: { md: 'space-between' } }}>
          <div>
            <Box component="h1" sx={{ fontSize: '1.875rem', fontWeight: 700, display: 'flex', alignItems: 'center', gap: 1 }}>
              <StarIcon sx={{ height: 32, width: 32, color: 'warning.main' }} />
              Developmental Milestones
            </Box>
            <Box component="p" sx={{ color: 'text.secondary' }}>
              Track child development across key domains
            </Box>
          </div>
        </Box>

        {/* Child Selection */}
        <Card>
          <CardHeader>
            <CardTitle>Select Child</CardTitle>
            <CardDescription>Choose a child to view and record milestones</CardDescription>
          </CardHeader>
          <CardContent>
            <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 1 }}>
              {children?.map(child => (
                <Button
                  key={child.id}
                  variant={selectedChild === child.id ? 'default' : 'outline'}
                  onClick={() => setSelectedChild(child.id)}
                  sx={{ display: 'flex', alignItems: 'center', gap: 1 }}
                >
                  <ChildCareIcon sx={{ height: 16, width: 16 }} />
                  {child.first_name} {child.last_name}
                </Button>
              ))}
              {!children?.length && (
                <Box component="p" sx={{ color: 'text.secondary' }}>No children enrolled</Box>
              )}
            </Box>
          </CardContent>
        </Card>

        {/* Filters */}
        <Box sx={{ display: 'flex', flexDirection: { xs: 'column', md: 'row' }, gap: 2 }}>
          <Box sx={{ flex: 1, position: 'relative' }}>
            <SearchIcon sx={{ position: 'absolute', left: 12, top: '50%', transform: 'translateY(-50%)', height: 16, width: 16, color: 'text.secondary' }} />
            <Input
              placeholder="Search milestones..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              sx={{ pl: 5 }}
            />
          </Box>
          <Select value={selectedDomain} onValueChange={setSelectedDomain}>
            <SelectTrigger sx={{ width: '200px' }}>
              <FilterListIcon sx={{ height: 16, width: 16, mr: 1 }} />
              <SelectValue placeholder="All Domains" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Domains</SelectItem>
              {Object.entries(domainConfig).map(([key, config]) => (
                <SelectItem key={key} value={key}>{config.label}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </Box>

        {/* Progress Overview (if child selected) */}
        {selectedChild && (
          <Card>
            <CardHeader>
              <CardTitle sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                <TrendingUpIcon sx={{ height: 20, width: 20 }} />
                Progress Overview
              </CardTitle>
            </CardHeader>
            <CardContent>
              <Box sx={{ display: 'grid', gridTemplateColumns: { xs: 'repeat(2, minmax(0, 1fr))', md: 'repeat(6, 1fr)' }, gap: 2 }}>
                {Object.entries(domainConfig).map(([domain, config]) => {
                  const domainMilestones = milestones?.filter(m => m.domain === domain) || [];
                  const achieved = childProgress?.filter(
                    p => domainMilestones.some(m => m.id === p.milestone_id) && 
                    (p.status === 'achieved' || p.status === 'exceeded')
                  ).length || 0;
                  const total = domainMilestones.length;
                  const percent = total ? Math.round((achieved / total) * 100) : 0;
                  
                  return (
                    <Box key={domain} sx={{ p: 2, borderRadius: '8px', bgcolor: domainBgColor[config.bgColor] }}>
                      <config.icon sx={{ height: 24, width: 24, mb: 1, color: domainTextColor[config.color] }} />
                      <Box component="p" sx={{ fontSize: '0.875rem', fontWeight: 500 }}>{config.label}</Box>
                      <Box component="p" sx={{ fontSize: '1.5rem', fontWeight: 700 }}>{percent}%</Box>
                      <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary' }}>{achieved}/{total} achieved</Box>
                    </Box>
                  );
                })}
              </Box>
            </CardContent>
          </Card>
        )}

        {/* Milestones by Domain */}
        {isLoading ? (
          <Box sx={{ textAlign: 'center', py: 4 }}>Loading milestones...</Box>
        ) : (
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
            {Object.entries(groupedMilestones || {}).map(([domain, domainMilestones]) => {
              const config = domainConfig[domain as keyof typeof domainConfig];
              return (
                <Card key={domain}>
                  <CardHeader>
                    <CardTitle sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                      {config && <config.icon sx={{ height: 20, width: 20, color: domainTextColor[config.color] }} />}
                      {config?.label || domain}
                    </CardTitle>
                  </CardHeader>
                  <CardContent>
                    <Box sx={{ gridTemplateColumns: { lg: 'repeat(3, 1fr)' } ,  display: 'grid', gap: 1.5 }}>
                      {domainMilestones?.map((milestone: Milestone) => {
                        const status = getProgressStatus(milestone.id);
                        const statusInfo = statusConfig[status as keyof typeof statusConfig];
                        
                        return (
                          <Box
                            key={milestone.id} sx={{ p: 2, border: 1, borderColor: 'divider', borderRadius: '8px', cursor: 'pointer', transition: 'box-shadow .2s', '&:hover': { boxShadow: 3 } }}
                            onClick={() => handleRecordProgress(milestone)}
                          >
                            <Box sx={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between' }}>
                              <Box sx={{ flex: 1 }}>
                                <Box component="h4" sx={{ fontWeight: 500 }}>{milestone.milestone_name}</Box>
                                <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary', mt: 0.5 }}>
                                  {milestone.description}
                                </Box>
                                <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary', mt: 1 }}>
                                  Age: {milestone.age_range_months_min}-{milestone.age_range_months_max} months
                                </Box>
                              </Box>
                              <Box sx={{ ml: 1 }}>
                                {status === 'achieved' || status === 'exceeded' ? (
                                  <CheckCircleIcon sx={{ height: 24, width: 24, color: 'success.main' }} />
                                ) : (
                                  <CircleIcon sx={{ height: 24, width: 24, color: statusInfo ? statusBgColor[statusInfo.color] : undefined }} />
                                )}
                              </Box>
                            </Box>
                            {selectedChild && (
                              <Box sx={{ mt: 1 }}>
                                <Badge variant={statusBadgeVariant[status] || 'secondary'}>
                                  {statusInfo?.label}
                                </Badge>
                              </Box>
                            )}
                          </Box>
                        );
                      })}
                    </Box>
                  </CardContent>
                </Card>
              );
            })}
          </Box>
        )}

        {/* Record Progress Dialog */}
        <MilestoneRecordDialog
          open={isRecordDialogOpen}
          onOpenChange={setIsRecordDialogOpen}
          selectedMilestone={selectedMilestone}
          recordForm={recordForm}
          onFormChange={setRecordForm}
          onSubmit={() => recordProgressMutation.mutate(recordForm)}
        />
      </Box>
    </>
  );
};

export default DevelopmentMilestones;
