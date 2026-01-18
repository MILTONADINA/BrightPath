import React from 'react';
import ChatBubbleIcon from "@mui/icons-material/ChatBubble";
import CheckCircleIcon from "@mui/icons-material/CheckCircle";
import ChildCareIcon from "@mui/icons-material/ChildCare";
import CircleIcon from "@mui/icons-material/Circle";
import FavoriteIcon from "@mui/icons-material/Favorite";
import FilterListIcon from "@mui/icons-material/FilterList";
import PaletteIcon from "@mui/icons-material/Palette";
import SearchIcon from "@mui/icons-material/Search";
import StarIcon from "@mui/icons-material/Star";
import TrendingUpIcon from "@mui/icons-material/TrendingUp";
import { ErrorState } from "@/components/shared/ErrorState";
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
import { Textarea } from '@/components/ui/textarea';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Label } from '@/components/ui/label';
import { toast } from 'sonner';
import { useState } from 'react';
import { useTranslation } from "react-i18next";

interface Milestone {
  id: string;
  domain: string;
  milestone_name: string;
  description?: string;
  age_range_months_min?: number;
  age_range_months_max?: number;
  is_active?: boolean;
}

interface ProgressData {
  status: string;
  notes: string;
}

// Domain icons and colors
const domainConfig = {
  cognitive: { icon: Brain, color: 'text-blue-500', bgColor: 'bg-blue-50', label: 'Cognitive' },
  language: { icon: ChatBubbleIcon, color: 'text-green-500', bgColor: 'bg-green-50', label: 'Language' },
  physical_motor: { icon: Hand, color: 'text-orange-500', bgColor: 'bg-orange-50', label: 'Physical & Motor' },
  social_emotional: { icon: FavoriteIcon, color: 'text-pink-500', bgColor: 'bg-pink-50', label: 'Social-Emotional' },
  self_help: { icon: ChildCareIcon, color: 'text-purple-500', bgColor: 'bg-purple-50', label: 'Self-Help' },
  creative: { icon: PaletteIcon, color: 'text-yellow-500', bgColor: 'bg-yellow-50', label: 'Creative' }
};

// Status progression
const statusConfig = {
  not_started: { label: 'Not Started', color: 'bg-gray-200', order: 0 },
  emerging: { label: 'Emerging', color: 'bg-yellow-300', order: 1 },
  developing: { label: 'Developing', color: 'bg-blue-300', order: 2 },
  achieved: { label: 'Achieved', color: 'bg-green-400', order: 3 },
  exceeded: { label: 'Exceeded', color: 'bg-purple-400', order: 4 }
};

const DevelopmentMilestones: React.FC = () => {
  const { user, tenantId, error: authError } = useAuth();
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedDomain, setSelectedDomain] = useState<string>('all');
  const [selectedChild, setSelectedChild] = useState<string>('');
  const [isRecordDialogOpen, setIsRecordDialogOpen] = useState(false);
  const [selectedMilestone, setSelectedMilestone] = useState<Milestone | null>(null);
  const [recordForm, setRecordForm] = useState({ status: '', notes: '' });

  // Use hooks instead of inline queries
  const { data: children, error: childrenError } = useECDChildren();
  const { data: milestones, isLoading, error: milestonesError } = useDevelopmentalMilestones();
  const { data: childProgress, error: childProgressError } = useChildMilestoneProgress(selectedChild || undefined);
  const recordProgressMutation = useRecordMilestoneProgress();

  // Handle recording progress
  const handleRecordSubmit = () => {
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
      <div className="space-y-6">
        {/* Header */}
        <div className="flex flex-col md:flex-row md:items-center md:justify-between">
          <div>
            <h1 className="text-3xl font-bold tracking-tight flex items-center gap-2">
              <StarIcon className="h-8 w-8 text-yellow-500" />
              Developmental Milestones
            </h1>
            <p className="text-muted-foreground">
              Track child development across key domains
            </p>
          </div>
        </div>

        {/* Child Selection */}
        <Card>
          <CardHeader>
            <CardTitle>Select Child</CardTitle>
            <CardDescription>Choose a child to view and record milestones</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="flex flex-wrap gap-2">
              {children?.map(child => (
                <Button
                  key={child.id}
                  variant={selectedChild === child.id ? 'default' : 'outline'}
                  onClick={() => setSelectedChild(child.id)}
                  className="flex items-center gap-2"
                >
                  <ChildCareIcon className="h-4 w-4" />
                  {child.first_name} {child.last_name}
                </Button>
              ))}
              {!children?.length && (
                <p className="text-muted-foreground">No children enrolled</p>
              )}
            </div>
          </CardContent>
        </Card>

        {/* Filters */}
        <div className="flex flex-col md:flex-row gap-4">
          <div className="flex-1 relative">
            <SearchIcon className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input
              placeholder="Search milestones..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="pl-10"
            />
          </div>
          <Select value={selectedDomain} onValueChange={setSelectedDomain}>
            <SelectTrigger className="w-[200px]">
              <FilterListIcon className="h-4 w-4 mr-2" />
              <SelectValue placeholder="All Domains" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Domains</SelectItem>
              {Object.entries(domainConfig).map(([key, config]) => (
                <SelectItem key={key} value={key}>{config.label}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        {/* Progress Overview (if child selected) */}
        {selectedChild && (
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <TrendingUpIcon className="h-5 w-5" />
                Progress Overview
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-2 md:grid-cols-6 gap-4">
                {Object.entries(domainConfig).map(([domain, config]) => {
                  const domainMilestones = milestones?.filter(m => m.domain === domain) || [];
                  const achieved = childProgress?.filter(
                    p => domainMilestones.some(m => m.id === p.milestone_id) && 
                    (p.status === 'achieved' || p.status === 'exceeded')
                  ).length || 0;
                  const total = domainMilestones.length;
                  const percent = total ? Math.round((achieved / total) * 100) : 0;
                  
                  return (
                    <div key={domain} className={`p-4 rounded-lg ${config.bgColor}`}>
                      <config.icon className={`h-6 w-6 ${config.color} mb-2`} />
                      <p className="text-sm font-medium">{config.label}</p>
                      <p className="text-2xl font-bold">{percent}%</p>
                      <p className="text-xs text-muted-foreground">{achieved}/{total} achieved</p>
                    </div>
                  );
                })}
              </div>
            </CardContent>
          </Card>
        )}

        {/* Milestones by Domain */}
        {isLoading ? (
          <div className="text-center py-8">Loading milestones...</div>
        ) : (
          <div className="space-y-6">
            {Object.entries(groupedMilestones || {}).map(([domain, domainMilestones]) => {
              const config = domainConfig[domain as keyof typeof domainConfig];
              return (
                <Card key={domain}>
                  <CardHeader>
                    <CardTitle className="flex items-center gap-2">
                      {config && <config.icon className={`h-5 w-5 ${config.color}`} />}
                      {config?.label || domain}
                    </CardTitle>
                  </CardHeader>
                  <CardContent>
                    <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-3">
                      {domainMilestones?.map((milestone: Milestone) => {
                        const status = getProgressStatus(milestone.id);
                        const statusInfo = statusConfig[status as keyof typeof statusConfig];
                        
                        return (
                          <div 
                            key={milestone.id}
                            className="p-4 border rounded-lg hover:shadow-md transition-shadow cursor-pointer"
                            onClick={() => handleRecordProgress(milestone)}
                          >
                            <div className="flex items-start justify-between">
                              <div className="flex-1">
                                <h4 className="font-medium">{milestone.milestone_name}</h4>
                                <p className="text-sm text-muted-foreground mt-1">
                                  {milestone.description}
                                </p>
                                <p className="text-xs text-muted-foreground mt-2">
                                  Age: {milestone.age_range_months_min}-{milestone.age_range_months_max} months
                                </p>
                              </div>
                              <div className="ml-2">
                                {status === 'achieved' || status === 'exceeded' ? (
                                  <CheckCircleIcon className="h-6 w-6 text-green-500" />
                                ) : (
                                  <CircleIcon className={`h-6 w-6 ${statusInfo?.color.replace('bg-', 'text-')}`} />
                                )}
                              </div>
                            </div>
                            {selectedChild && (
                              <Badge className={`mt-2 ${statusInfo?.color}`}>
                                {statusInfo?.label}
                              </Badge>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </CardContent>
                </Card>
              );
            })}
          </div>
        )}

        {/* Record Progress Dialog */}
        <Dialog open={isRecordDialogOpen} onOpenChange={setIsRecordDialogOpen}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Record Milestone Progress</DialogTitle>
              <DialogDescription>
                {selectedMilestone?.milestone_name}
              </DialogDescription>
            </DialogHeader>
            <div className="space-y-4">
              <div>
                <Label>Progress Status</Label>
                <Select 
                  value={recordForm.status} 
                  onValueChange={(v) => setRecordForm(prev => ({ ...prev, status: v }))}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Select status" />
                  </SelectTrigger>
                  <SelectContent>
                    {Object.entries(statusConfig).map(([key, config]) => (
                      <SelectItem key={key} value={key}>{config.label}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label>Observation Notes</Label>
                <Textarea
                  placeholder="Enter observations about this milestone..."
                  value={recordForm.notes}
                  onChange={(e) => setRecordForm(prev => ({ ...prev, notes: e.target.value }))}
                />
              </div>
            </div>
            <DialogFooter>
              <Button variant="outline" onClick={() => setIsRecordDialogOpen(false)}>
                Cancel
              </Button>
              <Button 
                onClick={() => recordProgressMutation.mutate(recordForm)}
                disabled={!recordForm.status}
              >
                Save Progress
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </div>
    </>
  );
};

// Sample milestones when database is empty
function getSampleMilestones() {
  return [
    { id: '1', domain: 'cognitive', milestone_name: 'Sorts objects by color', description: 'Can group objects by their color', age_range_months_min: 24, age_range_months_max: 36 },
    { id: '2', domain: 'cognitive', milestone_name: 'Counts to 5', description: 'Can count objects up to 5', age_range_months_min: 36, age_range_months_max: 48 },
    { id: '3', domain: 'cognitive', milestone_name: 'Recognizes shapes', description: 'Identifies circle, square, triangle', age_range_months_min: 30, age_range_months_max: 42 },
    { id: '4', domain: 'language', milestone_name: 'Uses 2-3 word sentences', description: 'Combines words to express needs', age_range_months_min: 24, age_range_months_max: 30 },
    { id: '5', domain: 'language', milestone_name: 'Follows 2-step instructions', description: 'Can follow two-part directions', age_range_months_min: 24, age_range_months_max: 36 },
    { id: '6', domain: 'language', milestone_name: 'Names familiar objects', description: 'Can identify and name everyday items', age_range_months_min: 18, age_range_months_max: 24 },
    { id: '7', domain: 'physical_motor', milestone_name: 'Runs confidently', description: 'Can run without falling', age_range_months_min: 24, age_range_months_max: 30 },
    { id: '8', domain: 'physical_motor', milestone_name: 'Holds pencil correctly', description: 'Uses tripod grip for writing', age_range_months_min: 36, age_range_months_max: 48 },
    { id: '9', domain: 'physical_motor', milestone_name: 'Catches a ball', description: 'Can catch a large ball with both hands', age_range_months_min: 36, age_range_months_max: 48 },
    { id: '10', domain: 'social_emotional', milestone_name: 'Plays with other children', description: 'Engages in cooperative play', age_range_months_min: 36, age_range_months_max: 48 },
    { id: '11', domain: 'social_emotional', milestone_name: 'Shows empathy', description: 'Responds to others feelings', age_range_months_min: 30, age_range_months_max: 42 },
    { id: '12', domain: 'self_help', milestone_name: 'Uses toilet independently', description: 'Goes to toilet with minimal help', age_range_months_min: 30, age_range_months_max: 42 },
    { id: '13', domain: 'self_help', milestone_name: 'Feeds self with spoon', description: 'Can eat using utensils', age_range_months_min: 18, age_range_months_max: 24 },
    { id: '14', domain: 'creative', milestone_name: 'Draws recognizable shapes', description: 'Can draw basic shapes intentionally', age_range_months_min: 36, age_range_months_max: 48 },
    { id: '15', domain: 'creative', milestone_name: 'Sings simple songs', description: 'Remembers and sings nursery rhymes', age_range_months_min: 24, age_range_months_max: 36 }
  ];
}

export default DevelopmentMilestones;
