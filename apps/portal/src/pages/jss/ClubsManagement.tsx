import React, { useState } from 'react';
import { useDeferredValue } from 'react';
import AddIcon from "@mui/icons-material/Add";
import CodeIcon from "@mui/icons-material/Code";
import EmojiEventsIcon from "@mui/icons-material/EmojiEvents";
import FavoriteIcon from "@mui/icons-material/Favorite";
import MenuBookIcon from "@mui/icons-material/MenuBook";
import PaletteIcon from "@mui/icons-material/Palette";
import PeopleIcon from "@mui/icons-material/People";
import SearchIcon from "@mui/icons-material/Search";
import Music from "@mui/icons-material/MusicNote";
import Users from "@mui/icons-material/People";
import { useQueryClient } from '@tanstack/react-query';
import { useAuth } from '@/contexts/AuthContext';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Input } from '@/components/ui/input';
import { toast } from 'sonner';
import { LoadingSpinner } from '@/components/shared/LoadingSpinner';
import { ErrorState } from '@/components/shared/ErrorState';
import { EmptyState } from '@/components/shared/EmptyState';
import {
  type StudentClub
} from '@/lib/api/institution';
import { useStudentClubPage } from "@/hooks/jss/useStudentClubs";

import Box from "@mui/material/Box";
import { CreateClubDialog } from "./CreateClubDialog";

const ClubsManagement: React.FC = () => {
  const { profile } = useAuth();
  const tenantId = profile?.tenant_id ?? undefined;
  const queryClient = useQueryClient();
  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [isCreateDialogOpen, setIsCreateDialogOpen] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const [page, setPage] = useState(1);
  const deferredSearch = useDeferredValue(searchTerm.trim());

  // Form state
  const [formData, setFormData] = useState({
    name: '',
    category: '' as StudentClub['category'] | '',
    description: '',
    meetingSchedule: '',
  });

  // Use custom hook
  const { data: clubPage, isLoading, error, createMutation } = useStudentClubPage(tenantId, {
    category: selectedCategory, search: deferredSearch || undefined, page, limit: 25,
  });
  const clubs = clubPage?.data ?? [];
  const summary = clubPage?.meta.summary;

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
            Clubs &amp; Societies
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
          retry={() => { void queryClient.invalidateQueries({ queryKey: ['student-clubs'] });/* void: invalidateQueries does not reject by default */ }}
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
                <Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>{summary?.total ?? 0}</Box>
              </CardContent>
            </Card>
            <Card>
              <CardHeader sx={{ pb: 1 }}>
                <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Academic</CardTitle>
              </CardHeader>
              <CardContent>
                <Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'blue.600' }}>
                  {summary?.byCategory.academic ?? 0}
                </Box>
              </CardContent>
            </Card>
            <Card>
              <CardHeader sx={{ pb: 1 }}>
                <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Sports</CardTitle>
              </CardHeader>
              <CardContent>
                <Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'green.600' }}>
                  {summary?.byCategory.sports ?? 0}
                </Box>
              </CardContent>
            </Card>
            <Card>
              <CardHeader sx={{ pb: 1 }}>
                <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Arts &amp; Service</CardTitle>
              </CardHeader>
              <CardContent>
                <Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'purple.600' }}>
                  {(summary?.byCategory.arts ?? 0) + (summary?.byCategory.service ?? 0)}
                </Box>
              </CardContent>
            </Card>
          </Box>

          {/* Category Tabs and Search */}
          <Tabs value={selectedCategory} onValueChange={(value) => { setSelectedCategory(value); setPage(1); }}>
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
                  onChange={(e) => { setSearchTerm(e.target.value); setPage(1); }}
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
                {clubPage?.meta.total ?? 0} clubs found
              </CardDescription>
            </CardHeader>
            <CardContent>
              {clubs.length === 0 ? (
                <EmptyState
                  title="No Clubs Found"
                  description={searchTerm
                    ? "No clubs match your search criteria."
                    : "No clubs have been created yet. Click 'Create Club' to add one."
                  }
                />
              ) : (
                <Box sx={{ display: 'grid', gridTemplateColumns: { xs: 'repeat(1, minmax(0, 1fr))', lg: 'repeat(3, 1fr)' }, gap: 2 }}>
                  {clubs.map((club) => {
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
                            <Button variant="outline" size="sm" disabled title="Member roster view coming soon" aria-label="View Members (coming soon)">View Members</Button>
                          </Box>
                        </Box>
                      </Box>
                    );
                  })}
                </Box>
              )}
              <Box sx={{ display: 'flex', justifyContent: 'space-between', mt: 2 }}>
                <Button variant="outline" disabled={page <= 1} onClick={() => setPage(page - 1)}>Previous</Button>
                <Button variant="outline" disabled={!clubPage?.meta.hasMore} onClick={() => setPage(page + 1)}>Next</Button>
              </Box>
            </CardContent>
          </Card>
        </>
      )}

      {/* Create Club Dialog */}
      <CreateClubDialog
        open={isCreateDialogOpen}
        onOpenChange={setIsCreateDialogOpen}
        formData={formData}
        setFormData={setFormData}
        onSubmit={handleSubmit}
        isPending={createMutation.isPending}
        categories={categories}
      />
    </Box>
  );
};

export default ClubsManagement;
