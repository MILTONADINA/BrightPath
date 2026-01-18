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
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center md:justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight flex items-center gap-2">
            <Crown className="h-8 w-8 text-yellow-500" />
            Prefect Board
          </h1>
          <p className="text-muted-foreground">
            Manage student leadership positions and duties
          </p>
        </div>
        <Button onClick={() => setIsAppointDialogOpen(true)}>
          <AddIcon className="mr-2 h-4 w-4" />
          Appoint Prefect
        </Button>
      </div>

      {/* Stats */}
      <div className="grid gap-4 md:grid-cols-4">
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium">Total Prefects</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{prefects?.length || 0}</div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium">School Prefects</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-blue-600">
              {prefects?.filter((p: PrefectBoardMember) => p.category === 'school').length || 0}
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium">House Prefects</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-purple-600">
              {prefects?.filter((p: PrefectBoardMember) => p.category === 'house').length || 0}
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium">Duties This Week</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-green-600">{dutyRoster?.length || 0}</div>
          </CardContent>
        </Card>
      </div>

      {/* Filter */}
      <Card>
        <CardContent className="pt-6">
          <Select value={selectedCategory} onValueChange={setSelectedCategory}>
            <SelectTrigger className="w-[200px]">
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
            <Crown className="h-4 w-4 mr-2" />
            Prefect Board
          </TabsTrigger>
          <TabsTrigger value="duties">
            <CalendarTodayIcon className="h-4 w-4 mr-2" />
            Duty Roster
          </TabsTrigger>
          <TabsTrigger value="houses">
            <HomeIcon className="h-4 w-4 mr-2" />
            House Prefects
          </TabsTrigger>
        </TabsList>

        <TabsContent value="board" className="space-y-4">
          {isLoading ? (
            <div className="text-center py-8">Loading prefects...</div>
          ) : prefects?.length === 0 ? (
            <Card>
              <CardContent className="py-8 text-center text-muted-foreground">
                No prefects appointed yet. Click "Appoint Prefect" to add one.
              </CardContent>
            </Card>
          ) : (
            <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
              {prefects?.map((prefect: PrefectBoardMember) => {
                const PositionIcon = getPositionIcon(prefect.position);
                return (
                  <Card key={prefect.id} className="overflow-hidden">
                    <CardHeader>
                      <div className="flex items-start gap-3">
                        <Avatar className="h-12 w-12">
                          <AvatarImage src={prefect.student?.photo_url} />
                          <AvatarFallback>
                            {prefect.student?.first_name?.[0]}{prefect.student?.last_name?.[0]}
                          </AvatarFallback>
                        </Avatar>
                        <div className="flex-1">
                          <CardTitle className="text-lg">
                            {prefect.student?.first_name} {prefect.student?.last_name}
                          </CardTitle>
                          <CardDescription className="flex items-center gap-1">
                            <PositionIcon className="h-3 w-3" />
                            {prefect.position}
                          </CardDescription>
                        </div>
                      </div>
                    </CardHeader>
                    <CardContent>
                      <div className="space-y-2">
                        <div className="flex items-center justify-between">
                          <Badge className={getCategoryColor(prefect.category)}>
                            {prefect.category}
                          </Badge>
                          {prefect.house_name && (
                            <Badge variant="outline">{prefect.house_name}</Badge>
                          )}
                        </div>
                        {prefect.responsibilities?.length > 0 && (
                          <div className="flex flex-wrap gap-1 mt-2">
                            {prefect.responsibilities.slice(0, 2).map((resp: string) => (
                              <Badge key={resp} variant="secondary" className="text-xs">{resp}</Badge>
                            ))}
                          </div>
                        )}
                        <div className="text-xs text-muted-foreground mt-2">
                          Appointed: {format(new Date(prefect.appointed_date), 'MMM d, yyyy')}
                        </div>
                        <Button 
                          variant="outline" 
                          size="sm" 
                          className="w-full mt-2"
                          onClick={() => removeMutation.mutate(prefect.id)}
                          disabled={removeMutation.isPending}
                        >
                          Remove
                        </Button>
                      </div>
                    </CardContent>
                  </Card>
                );
              })}
            </div>
          )}
        </TabsContent>

        <TabsContent value="duties" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>Duty Roster</CardTitle>
            </CardHeader>
            <CardContent>
              {dutyRoster?.length === 0 ? (
                <div className="text-center py-8 text-muted-foreground">
                  No duties scheduled yet.
                </div>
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

        <TabsContent value="houses" className="space-y-4">
          <div className="grid gap-4 md:grid-cols-2">
            {houses.map((house) => {
              const housePrefects = prefects?.filter((p: PrefectBoardMember) => p.house_name === house) || [];
              return (
                <Card key={house}>
                  <CardHeader>
                    <CardTitle className="flex items-center gap-2">
                      <HomeIcon className="h-5 w-5" />
                      {house} House
                    </CardTitle>
                  </CardHeader>
                  <CardContent>
                    {housePrefects.length === 0 ? (
                      <p className="text-sm text-muted-foreground">No prefects assigned</p>
                    ) : (
                      <div className="space-y-2">
                        {housePrefects.map((prefect: PrefectBoardMember) => (
                          <div key={prefect.id} className="flex items-center justify-between">
                            <div className="flex items-center gap-2">
                              <Avatar className="h-8 w-8">
                                <AvatarFallback className="text-xs">
                                  {prefect.student?.first_name?.[0]}{prefect.student?.last_name?.[0]}
                                </AvatarFallback>
                              </Avatar>
                              <div>
                                <p className="text-sm font-medium">
                                  {prefect.student?.first_name} {prefect.student?.last_name}
                                </p>
                                <p className="text-xs text-muted-foreground">{prefect.position}</p>
                              </div>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </CardContent>
                </Card>
              );
            })}
          </div>
        </TabsContent>
      </Tabs>

      {/* Appoint Dialog */}
      <Dialog open={isAppointDialogOpen} onOpenChange={setIsAppointDialogOpen}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>Appoint Prefect</DialogTitle>
            <DialogDescription>
              Assign a student to a leadership position
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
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
            <div className="grid grid-cols-2 gap-4">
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
            </div>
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
          </div>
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
    </div>
  );
};

export default PrefectBoard;
