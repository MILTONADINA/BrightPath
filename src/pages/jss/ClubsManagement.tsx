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
import Box from "@mui/material/Box";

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
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
      {/* Header */}
      <Box sx={{ display: 'flex', flexDirection: { xs: 'column', md: 'row' }, alignItems: { md: 'center' }, justifyContent: { md: 'space-between' } }}>
        <div>
          <Box component="h1" sx={{ fontSize: '1.875rem', fontWeight: 700, display: 'flex', alignItems: 'center', gap: 1 }}>
            <PeopleIcon sx={{ height: 32, width: 32, color: 'secondary.main' }} />
            Clubs & Societies
          </Box>
          <Box component="p" sx={{ color: 'text.secondary' }}>
            Manage student clubs, societies, and extracurricular activities
          </Box>
        </div>
        <Button onClick={() => setIsCreateDialogOpen(true)}>
          <AddIcon sx={{ mr: 1, height: 16, width: 16 }} />
          Create Club
        </Button>
      </Box>

      {/* Loading State */}
      {isLoading && (
        <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', py: 6 }}>
          <LoadingSpinner />
        </Box>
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
          <Box sx={{ display: 'grid', gap: 2, gridTemplateColumns: { md: 'repeat(4, 1fr)' } }}>
            <Card>
              <CardHeader sx={{ pb: 1 }}>
                <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Total Clubs</CardTitle>
              </CardHeader>
              <CardContent>
                <Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>{clubs?.length || 0}</Box>
              </CardContent>
            </Card>
            <Card>
              <CardHeader sx={{ pb: 1 }}>
                <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Academic</CardTitle>
              </CardHeader>
              <CardContent>
                <Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'blue.600' }}>
                  {clubs?.filter(c => c.category === 'academic').length || 0}
                </Box>
              </CardContent>
            </Card>
            <Card>
              <CardHeader sx={{ pb: 1 }}>
                <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Sports</CardTitle>
              </CardHeader>
              <CardContent>
                <Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'green.600' }}>
                  {clubs?.filter(c => c.category === 'sports').length || 0}
                </Box>
              </CardContent>
            </Card>
            <Card>
              <CardHeader sx={{ pb: 1 }}>
                <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Arts & Service</CardTitle>
              </CardHeader>
              <CardContent>
                <Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'purple.600' }}>
                  {clubs?.filter(c => c.category === 'arts' || c.category === 'service').length || 0}
                </Box>
              </CardContent>
            </Card>
          </Box>

          {/* Category Tabs and Search */}
          <Tabs value={selectedCategory} onValueChange={setSelectedCategory}>
            <Box sx={{ display: 'flex', flexDirection: { xs: 'column', md: 'row' }, alignItems: { md: 'center' }, justifyContent: { md: 'space-between' }, gap: 2 }}>
              <TabsList>
                {categories.map(cat => (
                  <TabsTrigger key={cat.value} value={cat.value}>
                    <cat.icon sx={{ height: 16, width: 16, mr: 0.5 }} />
                    <Box component="span" sx={{ display: { sm: 'inline' } }}>{cat.label}</Box>
                  </TabsTrigger>
                ))}
              </TabsList>
              <Box sx={{ position: 'relative', width: { xs: '100%', md: 256 } }}>
                <SearchIcon sx={{ position: 'absolute', left: 12, top: '50%', transform: 'translateY(-50%)', height: 16, width: 16, color: 'text.secondary' }} />
                <Input
                  placeholder="Search clubs..."
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  sx={{ pl: 5 }}
                />
              </Box>
            </Box>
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
                <Box sx={{ display: 'grid', gridTemplateColumns: { xs: 'repeat(1, minmax(0, 1fr))', lg: 'repeat(3, 1fr)' }, gap: 2 }}>
                  {filteredClubs.map((club) => {
                    const CategoryIcon = getCategoryIcon(club.category);
                    return (
                      <Box key={club.id} sx={{ border: 1, borderColor: 'divider', borderRadius: '8px', overflow: 'hidden', transition: 'box-shadow 150ms', '&:hover': { boxShadow: 3 } }}>
                        <div className={`h-2 ${getCategoryColor(club.category)}`} />
                        <Box sx={{ p: 2 }}>
                          <Box sx={{ display: 'flex', alignItems: 'flex-start', gap: 1.5 }}>
                            <div className={`p-2 rounded-lg ${getCategoryColor(club.category)} bg-opacity-10`}>
                              <CategoryIcon sx={{ height: 20, width: 20, color: 'primary.main' }} />
                            </div>
                            <Box sx={{ flex: 1, minWidth: 0 }}>
                              <Box component="h3" sx={{ fontWeight: 700, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{club.name}</Box>
                              <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary', display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden' }}>
                                {club.description || 'No description provided'}
                              </Box>
                              <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mt: 1 }}>
                                <Badge variant="secondary">{club.category}</Badge>
                                {club.meeting_schedule && (
                                  <Box component="span" sx={{ fontSize: '0.75rem', color: 'text.secondary' }}>
                                    {club.meeting_schedule}
                                  </Box>
                                )}
                              </Box>
                            </Box>
                          </Box>
                          <Box sx={{ display: 'flex', justifyContent: 'flex-end', mt: 1.5, pt: 1.5, borderTop: 1, borderColor: 'divider' }}>
                            <Button variant="outline" size="sm">View Members</Button>
                          </Box>
                        </Box>
                      </Box>
                    );
                  })}
                </Box>
              )}
            </CardContent>
          </Card>
        </>
      )}

      {/* Create Club Dialog */}
      <Dialog open={isCreateDialogOpen} onOpenChange={setIsCreateDialogOpen}>
        <DialogContent sx={{ maxWidth: 'lg' }}>
          <DialogHeader>
            <DialogTitle>Create New Club</DialogTitle>
            <DialogDescription>
              Set up a new student club or society
            </DialogDescription>
          </DialogHeader>
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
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
          </Box>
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
    </Box>
  );
};

export default ClubsManagement;
