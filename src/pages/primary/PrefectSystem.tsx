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
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center md:justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight flex items-center gap-2">
            <EmojiEventsIcon className="h-8 w-8 text-yellow-500" />
            Prefect System
          </h1>
          <p className="text-muted-foreground">
            Student leadership for {academicYear?.name || 'Current'} Academic Year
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
            <CardTitle className="text-sm font-medium">Head Prefects</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-yellow-600">
              {prefects?.filter(p => p.position?.includes('Head')).length || 0}
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium">Class Prefects</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-blue-600">
              {prefects?.filter(p => p.position?.includes('Class')).length || 0}
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium">Other Positions</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-green-600">
              {prefects?.filter(p => !p.position?.includes('Head') && !p.position?.includes('Class')).length || 0}
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Leadership Board */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Crown className="h-5 w-5 text-yellow-500" />
            School Leadership Board
          </CardTitle>
          <CardDescription>Key student leadership positions</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            {prefectPositions.map((position, index) => {
              const holder = prefects?.find(p => p.position === position.title);
              return (
                <div 
                  key={position.title} 
                  className={`p-4 rounded-lg border-2 ${position.bgColor} ${holder ? 'border-current' : 'border-dashed border-gray-300'}`}
                >
                  <div className="flex items-center gap-2 mb-2">
                    <position.icon className={`h-5 w-5 ${position.color}`} />
                    <span className="font-medium text-sm">{position.title}</span>
                  </div>
                  {holder ? (
                    <div className="text-center mt-4">
                      <div className="w-16 h-16 rounded-full bg-gray-200 mx-auto flex items-center justify-center text-2xl">
                        {holder.students?.first_name?.[0]}{holder.students?.last_name?.[0]}
                      </div>
                      <p className="mt-2 font-medium">
                        {holder.students?.first_name} {holder.students?.last_name}
                      </p>
                    </div>
                  ) : (
                    <div className="text-center mt-4 py-4 text-muted-foreground text-sm">
                      Position vacant
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </CardContent>
      </Card>

      {/* Search */}
      <div className="relative">
        <SearchIcon className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
        <Input
          placeholder="Search prefects..."
          value={searchTerm}
          onChange={(e) => setSearchTerm(e.target.value)}
          className="pl-10"
        />
      </div>

      {/* All Prefects */}
      <Card>
        <CardHeader>
          <CardTitle>All Prefects</CardTitle>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <div className="text-center py-8">Loading...</div>
          ) : filteredPrefects?.length ? (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {filteredPrefects.map((prefect) => (
                <div key={prefect.id} className="flex items-center gap-4 p-4 border rounded-lg">
                  <div className="w-12 h-12 rounded-full bg-gray-200 flex items-center justify-center text-lg font-bold">
                    {prefect.students?.first_name?.[0]}{prefect.students?.last_name?.[0]}
                  </div>
                  <div className="flex-1">
                    <p className="font-medium">
                      {prefect.students?.first_name} {prefect.students?.last_name}
                    </p>
                    <Badge variant="secondary">{prefect.position}</Badge>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="text-center py-8 text-muted-foreground">
              No prefects found
            </div>
          )}
        </CardContent>
      </Card>

      {/* Appoint Dialog */}
      <Dialog open={isAppointDialogOpen} onOpenChange={setIsAppointDialogOpen}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>Appoint New Prefect</DialogTitle>
            <DialogDescription>
              Select a student and assign them a leadership position
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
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
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setIsAppointDialogOpen(false)}>
              Cancel
            </Button>
            <Button>Appoint Prefect</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
};

export default PrefectSystem;
