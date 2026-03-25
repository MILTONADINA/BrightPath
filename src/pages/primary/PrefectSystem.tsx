import React, { useState, useMemo } from 'react';
import AddIcon from "@mui/icons-material/Add";
import EmojiEventsIcon from "@mui/icons-material/EmojiEvents";
import PeopleIcon from "@mui/icons-material/People";
import SearchIcon from "@mui/icons-material/Search";
import SecurityIcon from "@mui/icons-material/Security";
import StarIcon from "@mui/icons-material/Star";
// unused ErrorState removed
// unused import removed
import { useAuth } from '@/contexts/AuthContext';
import { useAcademicYears } from '@/hooks/useAcademicData';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Input } from '@/components/ui/input';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Label } from '@/components/ui/label';
import { toast } from 'sonner';
import { format } from 'date-fns';
import { appointPrefect } from '@/lib/api/institution';
import { usePrefects } from "@/hooks/primary/usePrefects";
import { useTranslation } from "react-i18next";
import Box from "@mui/material/Box";

const PrefectSystem: React.FC = () => {
  const { profile } = useAuth();
  const tenantId = profile?.tenant_id;
  const [isAppointDialogOpen, setIsAppointDialogOpen] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');

  // Use existing hook instead of inline query
  const { data: academicYears } = useAcademicYears();
  
  // Get current academic year from the list
  const academicYear = useMemo(() => {
    return academicYears?.find((y: { is_current?: boolean }) => y.is_current);
  }, [academicYears]);

  // Fetch prefects
  const { data: prefects, isLoading } = usePrefects(tenantId, (academicYear?.id as string) || undefined);

  // Prefect positions template
  const prefectPositions = [
    { title: 'Head Boy', icon: Crown, color: 'text-yellow-600', bgColor: 'bg-yellow-50' },
    { title: 'Head Girl', icon: Crown, color: 'text-pink-600', bgColor: 'bg-pink-50' },
    { title: 'Deputy Head Boy', icon: SecurityIcon, color: 'text-blue-600', bgColor: 'bg-blue-50' },
    { title: 'Deputy Head Girl', icon: SecurityIcon, color: 'text-purple-600', bgColor: 'bg-purple-50' },
    { title: 'Time Keeper', icon: StarIcon, color: 'text-green-600', bgColor: 'bg-green-50' },
    { title: 'Dining Prefect', icon: StarIcon, color: 'text-orange-600', bgColor: 'bg-orange-50' },
    { title: 'Health Prefect', icon: StarIcon, color: 'text-red-600', bgColor: 'bg-red-50' },
    { title: 'Sports Captain', icon: StarIcon, color: 'text-indigo-600', bgColor: 'bg-indigo-50' }
  ];

  // Filter prefects
  const filteredPrefects = prefects?.filter(p => 
    p.students?.first_name?.toLowerCase().includes(searchTerm.toLowerCase()) ||
    p.students?.last_name?.toLowerCase().includes(searchTerm.toLowerCase()) ||
    p.position?.toLowerCase().includes(searchTerm.toLowerCase())
  );

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
      {/* Header */}
      <Box sx={{ flexDirection: { md: 'row' }, alignItems: { md: 'center' }, justifyContent: { md: 'space-between' } ,  display: 'flex', flexDirection: 'column' }}>
        <div>
          <Box component="h1" className="tracking-tight" sx={{ fontSize: '1.875rem', fontWeight: 700, display: 'flex', alignItems: 'center', gap: 1 }}>
            <EmojiEventsIcon sx={{ height: 32, width: 32, color: 'warning.main' }} />
            Prefect System
          </Box>
          <Box component="p" sx={{ color: 'text.secondary' }}>
            Student leadership for {academicYear?.name || 'Current'} Academic Year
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
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Head Prefects</CardTitle>
          </CardHeader>
          <CardContent>
            <Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'yellow.600' }}>
              {prefects?.filter(p => p.position?.includes('Head')).length || 0}
            </Box>
          </CardContent>
        </Card>
        <Card>
          <CardHeader sx={{ pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Class Prefects</CardTitle>
          </CardHeader>
          <CardContent>
            <Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'blue.600' }}>
              {prefects?.filter(p => p.position?.includes('Class')).length || 0}
            </Box>
          </CardContent>
        </Card>
        <Card>
          <CardHeader sx={{ pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Other Positions</CardTitle>
          </CardHeader>
          <CardContent>
            <Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'green.600' }}>
              {prefects?.filter(p => !p.position?.includes('Head') && !p.position?.includes('Class')).length || 0}
            </Box>
          </CardContent>
        </Card>
      </Box>

      {/* Leadership Board */}
      <Card>
        <CardHeader>
          <CardTitle sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
            <Crown sx={{ height: 20, width: 20, color: 'warning.main' }} />
            School Leadership Board
          </CardTitle>
          <CardDescription>Key student leadership positions</CardDescription>
        </CardHeader>
        <CardContent>
          <Box sx={{ gridTemplateColumns: { md: 'repeat(4, 1fr)' } ,  display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 2 }}>
            {prefectPositions.map((position, index) => {
              const holder = prefects?.find(p => p.position === position.title);
              return (
                <div 
                  key={position.title} 
                  className={`p-4 rounded-lg border-2 ${position.bgColor} ${holder ? 'border-current' : 'border-dashed border-gray-300'}`}
                >
                  <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mb: 1 }}>
                    <position.icon className={`h-5 w-5 ${position.color}`} />
                    <Box component="span" sx={{ fontWeight: 500, fontSize: '0.875rem' }}>{position.title}</Box>
                  </Box>
                  {holder ? (
                    <Box sx={{ textAlign: 'center', mt: 2 }}>
                      <Box sx={{ width: '64px', height: '64px', borderRadius: '9999px', bgcolor: 'gray.200', mx: 'auto', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '1.5rem' }}>
                        {holder.students?.first_name?.[0]}{holder.students?.last_name?.[0]}
                      </Box>
                      <Box component="p" sx={{ mt: 1, fontWeight: 500 }}>
                        {holder.students?.first_name} {holder.students?.last_name}
                      </Box>
                    </Box>
                  ) : (
                    <Box sx={{ textAlign: 'center', mt: 2, py: 2, color: 'text.secondary', fontSize: '0.875rem' }}>
                      Position vacant
                    </Box>
                  )}
                </div>
              );
            })}
          </Box>
        </CardContent>
      </Card>

      {/* Search */}
      <Box sx={{ position: 'relative' }}>
        <SearchIcon className="top-1/2 -translate-y-1/2" sx={{ position: 'absolute', left: 12, height: 16, width: 16, color: 'text.secondary' }} />
        <Input
          placeholder="Search prefects..."
          value={searchTerm}
          onChange={(e) => setSearchTerm(e.target.value)}
          sx={{ pl: 5 }}
        />
      </Box>

      {/* All Prefects */}
      <Card>
        <CardHeader>
          <CardTitle>All Prefects</CardTitle>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <Box sx={{ textAlign: 'center', py: 4 }}>Loading...</Box>
          ) : filteredPrefects?.length ? (
            <Box sx={{ gridTemplateColumns: { lg: 'repeat(3, 1fr)' } ,  display: 'grid', gridTemplateColumns: 'repeat(1, minmax(0, 1fr))', gap: 2 }}>
              {filteredPrefects.map((prefect) => (
                <Box key={prefect.id} sx={{ display: 'flex', alignItems: 'center', gap: 2, p: 2, border: 1, borderColor: 'divider', borderRadius: '8px' }}>
                  <Box sx={{ width: '48px', height: '48px', borderRadius: '9999px', bgcolor: 'gray.200', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '1.125rem', fontWeight: 700 }}>
                    {prefect.students?.first_name?.[0]}{prefect.students?.last_name?.[0]}
                  </Box>
                  <Box sx={{ flex: 1 }}>
                    <Box component="p" sx={{ fontWeight: 500 }}>
                      {prefect.students?.first_name} {prefect.students?.last_name}
                    </Box>
                    <Badge variant="secondary">{prefect.position}</Badge>
                  </Box>
                </Box>
              ))}
            </Box>
          ) : (
            <Box sx={{ textAlign: 'center', py: 4, color: 'text.secondary' }}>
              No prefects found
            </Box>
          )}
        </CardContent>
      </Card>

      {/* Appoint Dialog */}
      <Dialog open={isAppointDialogOpen} onOpenChange={setIsAppointDialogOpen}>
        <DialogContent sx={{ maxWidth: 'lg' }}>
          <DialogHeader>
            <DialogTitle>Appoint New Prefect</DialogTitle>
            <DialogDescription>
              Select a student and assign them a leadership position
            </DialogDescription>
          </DialogHeader>
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
            <div>
              <Label>Student</Label>
              <Select>
                <SelectTrigger>
                  <SelectValue placeholder="Select student" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="1">John Kamau</SelectItem>
                  <SelectItem value="2">Jane Wanjiku</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label>Position</Label>
              <Select>
                <SelectTrigger>
                  <SelectValue placeholder="Select position" />
                </SelectTrigger>
                <SelectContent>
                  {prefectPositions.map((pos) => (
                    <SelectItem key={pos.title} value={pos.title}>{pos.title}</SelectItem>
                  ))}
                  <SelectItem value="Class Prefect">Class Prefect</SelectItem>
                  <SelectItem value="Library Prefect">Library Prefect</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label>Appointed Date</Label>
              <Input type="date" defaultValue={format(new Date(), 'yyyy-MM-dd')} />
            </div>
          </Box>
          <DialogFooter>
            <Button variant="outline" onClick={() => setIsAppointDialogOpen(false)}>
              Cancel
            </Button>
            <Button>Appoint Prefect</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </Box>
  );
};

export default PrefectSystem;
