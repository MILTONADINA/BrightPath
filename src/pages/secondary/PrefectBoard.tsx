import React, { useState } from 'react';
import AddIcon from "@mui/icons-material/Add";
import CalendarTodayIcon from "@mui/icons-material/CalendarToday";
import HomeIcon from "@mui/icons-material/Home";
import PeopleIcon from "@mui/icons-material/People";
import SecurityIcon from "@mui/icons-material/Security";
import { ErrorState } from "@/components/shared/ErrorState";
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useAuth } from '@/contexts/AuthContext';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { toast } from 'sonner';
import { format } from 'date-fns';
import {
  fetchPrefectBoard,
  appointPrefectBoardMember,
  removePrefectBoardMember,
  fetchPrefectDutyRoster,
  createPrefectDutyAssignment,
  fetchActiveStudents,
  type PrefectBoardMember,
  type PrefectDutyAssignment
} from '@/lib/api/institution';
import { useTranslation } from "react-i18next";
import Box from "@mui/material/Box";

const PrefectBoard: React.FC = () => {
  const { profile, error: authError } = useAuth();
  const tenantId = profile?.tenant_id;
  const queryClient = useQueryClient();
  const [isAppointDialogOpen, setIsAppointDialogOpen] = useState(false);
  const [selectedCategory, setSelectedCategory] = useState<string>('all');

  // Sample academic year - in production, get from context
  const academicYearId = '00000000-0000-0000-0000-000000000001';

  // Form state
  const [newAppointment, setNewAppointment] = useState({
    student_id: '',
    position: '',
    category: 'school' as PrefectBoardMember['category'],
    house_name: '',
    responsibilities: '',
    appointed_date: new Date().toISOString().split('T')[0]
  });

  // School positions
  const schoolPositions = [
    'Head Boy',
    'Head Girl',
    'Deputy Head Boy',
    'Deputy Head Girl',
    'Games Captain',
    'Library Prefect',
    'Dining Hall Prefect',
    'Chapel Prefect',
    'Entertainment Prefect'
  ];

  const housePositions = [
    'House Captain',
    'House Vice-Captain',
    'House Prefect'
  ];

  const houses = ['Eagles', 'Hawks', 'Falcons', 'Lions'];

  // Fetch students using service layer
  const { data: students, error: studentsError } = useQuery({
    queryKey: ['secondary-students', tenantId],
    queryFn: () => fetchActiveStudents(tenantId!),
    enabled: !!tenantId
  });

  // Fetch prefects using service layer
  const { data: prefects, isLoading, error: prefectsError } = useQuery({
    queryKey: ['prefect-board', tenantId, academicYearId, selectedCategory],
    queryFn: () => fetchPrefectBoard(
      tenantId!, 
      academicYearId,
      selectedCategory !== 'all' ? selectedCategory as PrefectBoardMember['category'] : undefined
    ),
    enabled: !!tenantId
  });

  // Fetch duty roster using service layer
  const { data: dutyRoster, error: dutyRosterError } = useQuery({
    queryKey: ['prefect-duty-roster', tenantId],
    queryFn: () => fetchPrefectDutyRoster(tenantId!),
    enabled: !!tenantId
  });

  // Appoint prefect mutation
  const appointMutation = useMutation({
    mutationFn: () => appointPrefectBoardMember(tenantId!, {
      academic_year_id: academicYearId,
      student_id: newAppointment.student_id,
      position: newAppointment.position,
      category: newAppointment.category,
      house_name: newAppointment.house_name || undefined,
      responsibilities: newAppointment.responsibilities.split(',').map(r => r.trim()).filter(Boolean),
      appointed_date: newAppointment.appointed_date,
      is_active: true,
      appointed_by: profile?.id
    }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['prefect-board'] });
      toast.success('Prefect appointed successfully');
      setIsAppointDialogOpen(false);
      setNewAppointment({
        student_id: '',
        position: '',
        category: 'school',
        house_name: '',
        responsibilities: '',
        appointed_date: new Date().toISOString().split('T')[0]
      });
    },
    onError: () => {
      toast.error('Failed to appoint prefect');
    }
  });

  // Remove prefect mutation
  const removeMutation = useMutation({
    mutationFn: (id: string) => removePrefectBoardMember(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['prefect-board'] });
      toast.success('Prefect removed from board');
    },
    onError: () => {
      toast.error('Failed to remove prefect');
    }
  });

  const getCategoryColor = (category: string) => {
    const colors: Record<string, string> = {
      school: 'bg-blue-100 text-blue-800',
      house: 'bg-purple-100 text-purple-800',
      class: 'bg-green-100 text-green-800',
      department: 'bg-orange-100 text-orange-800'
    };
    return colors[category] || 'bg-gray-100 text-gray-800';
  };

  const getPositionIcon = (position: string) => {
    if (position.includes('Head')) return Crown;
    if (position.includes('Captain')) return Shield;
    if (position.includes('House')) return Home;
    return Users;
  };

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
      {/* Header */}
      <Box sx={{ flexDirection: { md: 'row' }, alignItems: { md: 'center' }, justifyContent: { md: 'space-between' } ,  display: 'flex', flexDirection: 'column' }}>
        <div>
          <Box component="h1" className="tracking-tight" sx={{ fontSize: '1.875rem', fontWeight: 700, display: 'flex', alignItems: 'center', gap: 1 }}>
            <Crown sx={{ height: 32, width: 32, color: 'warning.main' }} />
            Prefect Board
          </Box>
          <Box component="p" sx={{ color: 'text.secondary' }}>
            Manage student leadership positions and duties
          </Box>
        </div>
        <Button onClick={() => setIsAppointDialogOpen(true)}>
          <AddIcon sx={{ mr: 1, height: 16, width: 16 }} />
          Appoint Prefect
        </Button>
      </Box>

      {/* Stats */}
      <Box sx={{ gridTemplateColumns: { md: 'repeat(4, 1fr)' } ,  display: 'grid', gap: 2 }}>
        <Card>
          <CardHeader sx={{ pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Total Prefects</CardTitle>
          </CardHeader>
          <CardContent>
            <Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>{prefects?.length || 0}</Box>
          </CardContent>
        </Card>
        <Card>
          <CardHeader sx={{ pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>School Prefects</CardTitle>
          </CardHeader>
          <CardContent>
            <Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'blue.600' }}>
              {prefects?.filter((p: PrefectBoardMember) => p.category === 'school').length || 0}
            </Box>
          </CardContent>
        </Card>
        <Card>
          <CardHeader sx={{ pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>House Prefects</CardTitle>
          </CardHeader>
          <CardContent>
            <Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'purple.600' }}>
              {prefects?.filter((p: PrefectBoardMember) => p.category === 'house').length || 0}
            </Box>
          </CardContent>
        </Card>
        <Card>
          <CardHeader sx={{ pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Duties This Week</CardTitle>
          </CardHeader>
          <CardContent>
            <Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'green.600' }}>{dutyRoster?.length || 0}</Box>
          </CardContent>
        </Card>
      </Box>

      {/* Filter */}
      <Card>
        <CardContent sx={{ pt: 3 }}>
          <Select value={selectedCategory} onValueChange={setSelectedCategory}>
            <SelectTrigger sx={{ width: '200px' }}>
              <SelectValue placeholder="Filter by category" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Categories</SelectItem>
              <SelectItem value="school">School Prefects</SelectItem>
              <SelectItem value="house">House Prefects</SelectItem>
              <SelectItem value="class">Class Prefects</SelectItem>
              <SelectItem value="department">Department Prefects</SelectItem>
            </SelectContent>
          </Select>
        </CardContent>
      </Card>

      <Tabs defaultValue="board">
        <TabsList>
          <TabsTrigger value="board">
            <Crown sx={{ height: 16, width: 16, mr: 1 }} />
            Prefect Board
          </TabsTrigger>
          <TabsTrigger value="duties">
            <CalendarTodayIcon sx={{ height: 16, width: 16, mr: 1 }} />
            Duty Roster
          </TabsTrigger>
          <TabsTrigger value="houses">
            <HomeIcon sx={{ height: 16, width: 16, mr: 1 }} />
            House Prefects
          </TabsTrigger>
        </TabsList>

        <TabsContent value="board" sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
          {isLoading ? (
            <Box sx={{ textAlign: 'center', py: 4 }}>Loading prefects...</Box>
          ) : prefects?.length === 0 ? (
            <Card>
              <CardContent sx={{ py: 4, textAlign: 'center', color: 'text.secondary' }}>
                No prefects appointed yet. Click "Appoint Prefect" to add one.
              </CardContent>
            </Card>
          ) : (
            <Box sx={{ gridTemplateColumns: { lg: 'repeat(3, 1fr)' } ,  display: 'grid', gap: 2 }}>
              {prefects?.map((prefect: PrefectBoardMember) => {
                const PositionIcon = getPositionIcon(prefect.position);
                return (
                  <Card key={prefect.id} sx={{ overflow: 'hidden' }}>
                    <CardHeader>
                      <Box sx={{ display: 'flex', alignItems: 'flex-start', gap: 1.5 }}>
                        <Avatar sx={{ height: 48, width: 48 }}>
                          <AvatarImage src={prefect.student?.photo_url} />
                          <AvatarFallback>
                            {prefect.student?.first_name?.[0]}{prefect.student?.last_name?.[0]}
                          </AvatarFallback>
                        </Avatar>
                        <Box sx={{ flex: 1 }}>
                          <CardTitle sx={{ fontSize: '1.125rem' }}>
                            {prefect.student?.first_name} {prefect.student?.last_name}
                          </CardTitle>
                          <CardDescription sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
                            <PositionIcon sx={{ height: 12, width: 12 }} />
                            {prefect.position}
                          </CardDescription>
                        </Box>
                      </Box>
                    </CardHeader>
                    <CardContent>
                      <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                        <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                          <Badge className={getCategoryColor(prefect.category)}>
                            {prefect.category}
                          </Badge>
                          {prefect.house_name && (
                            <Badge variant="outline">{prefect.house_name}</Badge>
                          )}
                        </Box>
                        {prefect.responsibilities?.length > 0 && (
                          <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 0.5, mt: 1 }}>
                            {prefect.responsibilities.slice(0, 2).map((resp: string) => (
                              <Badge key={resp} variant="secondary" sx={{ fontSize: '0.75rem' }}>{resp}</Badge>
                            ))}
                          </Box>
                        )}
                        <Box sx={{ fontSize: '0.75rem', color: 'text.secondary', mt: 1 }}>
                          Appointed: {format(new Date(prefect.appointed_date), 'MMM d, yyyy')}
                        </Box>
                        <Button 
                          variant="outline" 
                          size="sm" 
                          sx={{ width: '100%', mt: 1 }}
                          onClick={() => removeMutation.mutate(prefect.id)}
                          disabled={removeMutation.isPending}
                        >
                          Remove
                        </Button>
                      </Box>
                    </CardContent>
                  </Card>
                );
              })}
            </Box>
          )}
        </TabsContent>

        <TabsContent value="duties" sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
          <Card>
            <CardHeader>
              <CardTitle>Duty Roster</CardTitle>
            </CardHeader>
            <CardContent>
              {dutyRoster?.length === 0 ? (
                <Box sx={{ textAlign: 'center', py: 4, color: 'text.secondary' }}>
                  No duties scheduled yet.
                </Box>
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Date</TableHead>
                      <TableHead>Prefect</TableHead>
                      <TableHead>Duty</TableHead>
                      <TableHead>Time</TableHead>
                      <TableHead>Location</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {dutyRoster?.map((duty: PrefectDutyAssignment) => (
                      <TableRow key={duty.id}>
                        <TableCell>{format(new Date(duty.duty_date), 'MMM d')}</TableCell>
                        <TableCell>
                          {duty.prefect?.student?.first_name} {duty.prefect?.student?.last_name}
                        </TableCell>
                        <TableCell>{duty.duty_type}</TableCell>
                        <TableCell>{duty.time_slot || '-'}</TableCell>
                        <TableCell>{duty.location || '-'}</TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="houses" sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
          <Box sx={{ gridTemplateColumns: { md: 'repeat(2, 1fr)' } ,  display: 'grid', gap: 2 }}>
            {houses.map((house) => {
              const housePrefects = prefects?.filter((p: PrefectBoardMember) => p.house_name === house) || [];
              return (
                <Card key={house}>
                  <CardHeader>
                    <CardTitle sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                      <HomeIcon sx={{ height: 20, width: 20 }} />
                      {house} House
                    </CardTitle>
                  </CardHeader>
                  <CardContent>
                    {housePrefects.length === 0 ? (
                      <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>No prefects assigned</Box>
                    ) : (
                      <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                        {housePrefects.map((prefect: PrefectBoardMember) => (
                          <Box key={prefect.id} sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                              <Avatar sx={{ height: 32, width: 32 }}>
                                <AvatarFallback sx={{ fontSize: '0.75rem' }}>
                                  {prefect.student?.first_name?.[0]}{prefect.student?.last_name?.[0]}
                                </AvatarFallback>
                              </Avatar>
                              <div>
                                <Box component="p" sx={{ fontSize: '0.875rem', fontWeight: 500 }}>
                                  {prefect.student?.first_name} {prefect.student?.last_name}
                                </Box>
                                <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary' }}>{prefect.position}</Box>
                              </div>
                            </Box>
                          </Box>
                        ))}
                      </Box>
                    )}
                  </CardContent>
                </Card>
              );
            })}
          </Box>
        </TabsContent>
      </Tabs>

      {/* Appoint Dialog */}
      <Dialog open={isAppointDialogOpen} onOpenChange={setIsAppointDialogOpen}>
        <DialogContent sx={{ maxWidth: 'lg' }}>
          <DialogHeader>
            <DialogTitle>Appoint Prefect</DialogTitle>
            <DialogDescription>
              Assign a student to a leadership position
            </DialogDescription>
          </DialogHeader>
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
            <div>
              <Label>Student</Label>
              <Select value={newAppointment.student_id} onValueChange={(v) => setNewAppointment(prev => ({ ...prev, student_id: v }))}>
                <SelectTrigger>
                  <SelectValue placeholder="Select student" />
                </SelectTrigger>
                <SelectContent>
                  {students?.map(student => (
                    <SelectItem key={student.id} value={student.id}>
                      {student.first_name} {student.last_name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 2 }}>
              <div>
                <Label>Category</Label>
                <Select value={newAppointment.category} onValueChange={(v) => setNewAppointment(prev => ({ ...prev, category: v as PrefectBoardMember['category'] }))}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="school">School</SelectItem>
                    <SelectItem value="house">House</SelectItem>
                    <SelectItem value="class">Class</SelectItem>
                    <SelectItem value="department">Department</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label>Position</Label>
                <Select value={newAppointment.position} onValueChange={(v) => setNewAppointment(prev => ({ ...prev, position: v }))}>
                  <SelectTrigger>
                    <SelectValue placeholder="Select position" />
                  </SelectTrigger>
                  <SelectContent>
                    {(newAppointment.category === 'house' ? housePositions : schoolPositions).map(pos => (
                      <SelectItem key={pos} value={pos}>{pos}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </Box>
            {newAppointment.category === 'house' && (
              <div>
                <Label>House</Label>
                <Select value={newAppointment.house_name} onValueChange={(v) => setNewAppointment(prev => ({ ...prev, house_name: v }))}>
                  <SelectTrigger>
                    <SelectValue placeholder="Select house" />
                  </SelectTrigger>
                  <SelectContent>
                    {houses.map(house => (
                      <SelectItem key={house} value={house}>{house}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            )}
            <div>
              <Label>Appointment Date</Label>
              <Input 
                type="date"
                value={newAppointment.appointed_date}
                onChange={(e) => setNewAppointment(prev => ({ ...prev, appointed_date: e.target.value }))}
              />
            </div>
            <div>
              <Label>Responsibilities (comma separated)</Label>
              <Input 
                placeholder="e.g., Assembly, Discipline, Events"
                value={newAppointment.responsibilities}
                onChange={(e) => setNewAppointment(prev => ({ ...prev, responsibilities: e.target.value }))}
              />
            </div>
          </Box>
          <DialogFooter>
            <Button variant="outline" onClick={() => setIsAppointDialogOpen(false)}>
              Cancel
            </Button>
            <Button 
              onClick={() => appointMutation.mutate()}
              disabled={!newAppointment.student_id || !newAppointment.position || appointMutation.isPending}
            >
              {appointMutation.isPending ? 'Appointing...' : 'Appoint'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </Box>
  );
};

export default PrefectBoard;
