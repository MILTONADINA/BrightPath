import React, { useState } from 'react';
import AddIcon from "@mui/icons-material/Add";
import CodeIcon from "@mui/icons-material/Code";
import EmojiEventsIcon from "@mui/icons-material/EmojiEvents";
import FavoriteIcon from "@mui/icons-material/Favorite";
import MenuBookIcon from "@mui/icons-material/MenuBook";
import PaletteIcon from "@mui/icons-material/Palette";
import PeopleIcon from "@mui/icons-material/People";
import SearchIcon from "@mui/icons-material/Search";
import { useQueryClient } from '@tanstack/react-query';
import { useAuth } from '@/contexts/AuthContext';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import { toast } from 'sonner';
import { LoadingSpinner } from '@/components/shared/LoadingSpinner';
import { ErrorState } from '@/components/shared/ErrorState';
import { EmptyState } from '@/components/shared/EmptyState';
import { 
  type StudentClub 
} from '@/lib/api/institution';
import { useStudentClubs } from "@/hooks/jss/useStudentClubs";
import { useTranslation } from "react-i18next";

const ClubsManagement: React.FC = () => {
  const { profile } = useAuth();
  const tenantId = profile?.tenant_id;
  const queryClient = useQueryClient();
  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [isCreateDialogOpen, setIsCreateDialogOpen] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');

  // Form state
  const [formData, setFormData] = useState({
    name: '',
    category: '' as StudentClub['category'] | '',
    description: '',
    meetingSchedule: '',
  });

  // Use custom hook
  const { data: clubs, isLoading, error, createMutation } = useStudentClubs(tenantId, selectedCategory);

  const resetForm = () => {
    setFormData({
      name: '',
      category: '',
      description: '',
      meetingSchedule: '',
    });
  };

  const handleSubmit = () => {
    if (!formData.name || !formData.category) {
      toast.error('Please fill in all required fields');
      return;
    }

    createMutation.mutate({
      name: formData.name,
      category: formData.category as StudentClub['category'],
      description: formData.description || undefined,
      meeting_schedule: formData.meetingSchedule || undefined,
      is_active: true,
    }, {
      onSuccess: () => {
        setIsCreateDialogOpen(false);
        resetForm();
      }
    });
  };

  // Club categories with icons
  const categories = [
    { value: 'all', label: 'All Clubs', icon: PeopleIcon },
    { value: 'academic', label: 'Academic', icon: MenuBookIcon },
    { value: 'sports', label: 'Sports', icon: EmojiEventsIcon },
    { value: 'arts', label: 'Arts', icon: PaletteIcon },
    { value: 'service', label: 'Service', icon: FavoriteIcon },
    { value: 'tech', label: 'Technology', icon: CodeIcon },
    { value: 'other', label: 'Other', icon: Music }
  ];

  // Filter clubs
  const filteredClubs = clubs?.filter(club => 
    searchTerm === '' || club.name?.toLowerCase().includes(searchTerm.toLowerCase())
  ) || [];

  const getCategoryIcon = (category: string) => {
    const cat = categories.find(c => c.value === category);
    return cat?.icon || Users;
  };

  const getCategoryColor = (category: string): string => {
    const colors: Record<string, string> = {
      academic: 'bg-blue-500',
      sports: 'bg-green-500',
      arts: 'bg-purple-500',
      service: 'bg-orange-500',
      tech: 'bg-cyan-500',
      other: 'bg-gray-500',
    };
    return colors[category] || 'bg-gray-500';
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center md:justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight flex items-center gap-2">
            <PeopleIcon className="h-8 w-8 text-purple-500" />
            Clubs & Societies
          </h1>
          <p className="text-muted-foreground">
            Manage student clubs, societies, and extracurricular activities
          </p>
        </div>
        <Button onClick={() => setIsCreateDialogOpen(true)}>
          <AddIcon className="mr-2 h-4 w-4" />
          Create Club
        </Button>
      </div>

      {/* Loading State */}
      {isLoading && (
        <div className="flex items-center justify-center py-12">
          <LoadingSpinner />
        </div>
      )}

      {/* Error State */}
      {error && !isLoading && (
        <ErrorState
          error={error}
          title="Failed to load clubs"
          message="Please try again or contact support."
          retry={() => queryClient.invalidateQueries({ queryKey: ['student-clubs'] })}
        />
      )}

      {/* Main Content */}
      {!isLoading && !error && (
        <>
          {/* Stats */}
          <div className="grid gap-4 md:grid-cols-4">
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-sm font-medium">Total Clubs</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold">{clubs?.length || 0}</div>
              </CardContent>
            </Card>
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-sm font-medium">Academic</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold text-blue-600">
                  {clubs?.filter(c => c.category === 'academic').length || 0}
                </div>
              </CardContent>
            </Card>
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-sm font-medium">Sports</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold text-green-600">
                  {clubs?.filter(c => c.category === 'sports').length || 0}
                </div>
              </CardContent>
            </Card>
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-sm font-medium">Arts & Service</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold text-purple-600">
                  {clubs?.filter(c => c.category === 'arts' || c.category === 'service').length || 0}
                </div>
              </CardContent>
            </Card>
          </div>

          {/* Category Tabs and Search */}
          <Tabs value={selectedCategory} onValueChange={setSelectedCategory}>
            <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
              <TabsList>
                {categories.map(cat => (
                  <TabsTrigger key={cat.value} value={cat.value}>
                    <cat.icon className="h-4 w-4 mr-1" />
                    <span className="hidden sm:inline">{cat.label}</span>
                  </TabsTrigger>
                ))}
              </TabsList>
              <div className="relative w-full md:w-64">
                <SearchIcon className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                <Input
                  placeholder="Search clubs..."
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  className="pl-10"
                />
              </div>
            </div>
          </Tabs>

          {/* Clubs Grid */}
          <Card>
            <CardHeader>
              <CardTitle>Active Clubs</CardTitle>
              <CardDescription>
                {filteredClubs.length} clubs found
              </CardDescription>
            </CardHeader>
            <CardContent>
              {filteredClubs.length === 0 ? (
                <EmptyState
                  title="No Clubs Found"
                  description={searchTerm 
                    ? "No clubs match your search criteria." 
                    : "No clubs have been created yet. Click 'Create Club' to add one."
                  }
                />
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                  {filteredClubs.map((club) => {
                    const CategoryIcon = getCategoryIcon(club.category);
                    return (
                      <div key={club.id} className="border rounded-lg overflow-hidden hover:shadow-md transition-shadow">
                        <div className={`h-2 ${getCategoryColor(club.category)}`} />
                        <div className="p-4">
                          <div className="flex items-start gap-3">
                            <div className={`p-2 rounded-lg ${getCategoryColor(club.category)} bg-opacity-10`}>
                              <CategoryIcon className="h-5 w-5 text-primary" />
                            </div>
                            <div className="flex-1 min-w-0">
                              <h3 className="font-bold truncate">{club.name}</h3>
                              <p className="text-sm text-muted-foreground line-clamp-2">
                                {club.description || 'No description provided'}
                              </p>
                              <div className="flex items-center gap-2 mt-2">
                                <Badge variant="secondary">{club.category}</Badge>
                                {club.meeting_schedule && (
                                  <span className="text-xs text-muted-foreground">
                                    {club.meeting_schedule}
                                  </span>
                                )}
                              </div>
                            </div>
                          </div>
                          <div className="flex justify-end mt-3 pt-3 border-t">
                            <Button variant="outline" size="sm">View Members</Button>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </CardContent>
          </Card>
        </>
      )}

      {/* Create Club Dialog */}
      <Dialog open={isCreateDialogOpen} onOpenChange={setIsCreateDialogOpen}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>Create New Club</DialogTitle>
            <DialogDescription>
              Set up a new student club or society
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div>
              <Label>Club Name *</Label>
              <Input 
                placeholder="e.g., Science Club" 
                value={formData.name}
                onChange={(e) => setFormData(prev => ({ ...prev, name: e.target.value }))}
              />
            </div>
            <div>
              <Label>Category *</Label>
              <Select 
                value={formData.category}
                onValueChange={(v) => setFormData(prev => ({ ...prev, category: v as StudentClub['category'] }))}
              >
                <SelectTrigger>
                  <SelectValue placeholder="Select category" />
                </SelectTrigger>
                <SelectContent>
                  {categories.filter(c => c.value !== 'all').map(cat => (
                    <SelectItem key={cat.value} value={cat.value}>
                      {cat.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label>Description</Label>
              <Textarea 
                placeholder="Brief description of the club"
                value={formData.description}
                onChange={(e) => setFormData(prev => ({ ...prev, description: e.target.value }))}
                rows={3}
              />
            </div>
            <div>
              <Label>Meeting Schedule</Label>
              <Input 
                placeholder="e.g., Every Tuesday at 3:30 PM" 
                value={formData.meetingSchedule}
                onChange={(e) => setFormData(prev => ({ ...prev, meetingSchedule: e.target.value }))}
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setIsCreateDialogOpen(false)}>
              Cancel
            </Button>
            <Button 
              onClick={handleSubmit}
              disabled={createMutation.isPending}
            >
              {createMutation.isPending ? 'Creating...' : 'Create Club'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
};

export default ClubsManagement;
