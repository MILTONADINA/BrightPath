import React, { useState } from 'react';
import ArrowForwardIcon from "@mui/icons-material/ArrowForward";
import CheckCircleIcon from "@mui/icons-material/CheckCircle";
import ExploreIcon from "@mui/icons-material/Explore";
import GpsFixedIcon from "@mui/icons-material/GpsFixed";
import MenuBookIcon from "@mui/icons-material/MenuBook";
import PeopleIcon from "@mui/icons-material/People";
import WorkIcon from "@mui/icons-material/Work";
import { ErrorState } from "@/components/shared/ErrorState";
import { useAuth } from '@/contexts/AuthContext';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Link } from 'react-router-dom';
import { fetchStudentPathwaySelection } from '@/lib/api/institution';
import { useSubjectPathways } from "@/hooks/jss/useSubjectPathways";
import { useTranslation } from "react-i18next";
import Box from "@mui/material/Box";

const SubjectStreaming: React.FC = () => {
  const { profile } = useAuth();
  const tenantId = profile?.tenant_id;

  // Fetch pathways
  const { data: pathways } = useSubjectPathways(tenantId);

  // Sample pathways data (CBC aligned)
  const cbcPathways = [
    {
      name: 'STEM',
      code: 'STEM',
      description: 'Science, Technology, Engineering, and Mathematics',
      color: 'bg-blue-500',
      icon: GpsFixedIcon,
      subjects: ['Mathematics', 'Physics', 'Chemistry', 'Biology', 'Computer Science'],
      careers: ['Engineer', 'Doctor', 'Scientist', 'IT Specialist', 'Data Analyst']
    },
    {
      name: 'Arts & Sports Science',
      code: 'ARTS',
      description: 'Creative arts, design, and physical education',
      color: 'bg-purple-500',
      icon: Map,
      subjects: ['Visual Arts', 'Music', 'Physical Education', 'Drama', 'Design'],
      careers: ['Artist', 'Athlete', 'Coach', 'Designer', 'Performer']
    },
    {
      name: 'Social Sciences',
      code: 'SOC',
      description: 'Understanding society, economics, and governance',
      color: 'bg-green-500',
      icon: PeopleIcon,
      subjects: ['History', 'Geography', 'Religious Studies', 'Social Studies', 'Economics'],
      careers: ['Lawyer', 'Teacher', 'Social Worker', 'Economist', 'Journalist']
    },
    {
      name: 'Applied Sciences',
      code: 'APP',
      description: 'Practical and technical skills for industry',
      color: 'bg-orange-500',
      icon: WorkIcon,
      subjects: ['Agriculture', 'Home Science', 'Woodwork', 'Metalwork', 'Electronics'],
      careers: ['Technician', 'Farmer', 'Chef', 'Mechanic', 'Electrician']
    }
  ];

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
      {/* Header */}
      <Box sx={{ flexDirection: { md: 'row' }, alignItems: { md: 'center' }, justifyContent: { md: 'space-between' } ,  display: 'flex', flexDirection: 'column' }}>
        <div>
          <Box component="h1" sx={{ fontSize: '1.875rem', fontWeight: 700, display: 'flex', alignItems: 'center', gap: 1 }}>
            <ExploreIcon sx={{ height: 32, width: 32, color: 'primary.main' }} />
            Subject Pathways
          </Box>
          <Box component="p" sx={{ color: 'text.secondary' }}>
            CBC Junior Secondary subject streaming and pathway selection
          </Box>
        </div>
        <Button asChild>
          <Link to="/jss/career-exploration">
            <WorkIcon sx={{ mr: 1, height: 16, width: 16 }} />
            Career Exploration
          </Link>
        </Button>
      </Box>

      {/* Stats */}
      <Box sx={{ gridTemplateColumns: { md: 'repeat(4, 1fr)' } ,  display: 'grid', gap: 2 }}>
        <Card>
          <CardHeader sx={{ pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Available Pathways</CardTitle>
          </CardHeader>
          <CardContent>
            <Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>{cbcPathways.length}</Box>
          </CardContent>
        </Card>
        <Card>
          <CardHeader sx={{ pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>STEM Students</CardTitle>
          </CardHeader>
          <CardContent>
            <Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'blue.600' }}>85</Box>
          </CardContent>
        </Card>
        <Card>
          <CardHeader sx={{ pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Arts Students</CardTitle>
          </CardHeader>
          <CardContent>
            <Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'purple.600' }}>62</Box>
          </CardContent>
        </Card>
        <Card>
          <CardHeader sx={{ pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Pending Selection</CardTitle>
          </CardHeader>
          <CardContent>
            <Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'yellow.600' }}>23</Box>
          </CardContent>
        </Card>
      </Box>

      {/* Pathways Overview */}
      <Card>
        <CardHeader>
          <CardTitle>CBC Pathways Overview</CardTitle>
          <CardDescription>
            Under the Competency Based Curriculum, students choose pathways aligned to their interests and abilities
          </CardDescription>
        </CardHeader>
        <CardContent>
          <Box sx={{ gridTemplateColumns: { md: 'repeat(2, 1fr)' } ,  display: 'grid', gridTemplateColumns: 'repeat(1, minmax(0, 1fr))', gap: 3 }}>
            {cbcPathways.map((pathway) => (
              <Box key={pathway.code} sx={{ border: 1, borderColor: 'divider', borderRadius: '8px', overflow: 'hidden' }}>
                <div className={`${pathway.color} p-4 text-white`}>
                  <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
                    <pathway.icon sx={{ height: 32, width: 32 }} />
                    <div>
                      <Box component="h3" sx={{ fontSize: '1.25rem', fontWeight: 700 }}>{pathway.name}</Box>
                      <Box component="p" sx={{ fontSize: '0.875rem', opacity: 0.9 }}>{pathway.description}</Box>
                    </div>
                  </Box>
                </div>
                <Box sx={{ p: 2, display: 'flex', flexDirection: 'column', gap: 2 }}>
                  <div>
                    <Box component="h4" sx={{ fontSize: '0.875rem', fontWeight: 500, color: 'text.secondary', mb: 1 }}>Core Subjects</Box>
                    <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 1 }}>
                      {pathway.subjects.map((subject) => (
                        <Badge key={subject} variant="secondary">{subject}</Badge>
                      ))}
                    </Box>
                  </div>
                  <div>
                    <Box component="h4" sx={{ fontSize: '0.875rem', fontWeight: 500, color: 'text.secondary', mb: 1 }}>Career Paths</Box>
                    <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 1 }}>
                      {pathway.careers.map((career) => (
                        <Badge key={career} variant="outline">{career}</Badge>
                      ))}
                    </Box>
                  </div>
                </Box>
              </Box>
            ))}
          </Box>
        </CardContent>
      </Card>

      {/* Selection Process */}
      <Card>
        <CardHeader>
          <CardTitle sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
            <GpsFixedIcon sx={{ height: 20, width: 20 }} />
            Pathway Selection Process
          </CardTitle>
        </CardHeader>
        <CardContent>
          <Box sx={{ flexDirection: { md: 'row' } ,  display: 'flex', flexDirection: 'column', gap: 2, alignItems: 'flex-start' }}>
            {[
              { step: 1, title: 'Self Assessment', description: 'Students complete interest and aptitude assessments' },
              { step: 2, title: 'Career Exploration', description: 'Explore career options and required qualifications' },
              { step: 3, title: 'Guidance Counseling', description: 'Meet with counselor to discuss options' },
              { step: 4, title: 'Parent Consultation', description: 'Discuss pathway choice with parents/guardians' },
              { step: 5, title: 'Final Selection', description: 'Submit pathway choice for approval' }
            ].map((step, index) => (
              <Box key={step.step} sx={{ flex: 1 }}>
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mb: 1 }}>
                  <Box sx={{ width: '32px', height: '32px', borderRadius: '9999px', bgcolor: 'primary.main', color: 'white', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '0.875rem', fontWeight: 700 }}>
                    {step.step}
                  </Box>
                  {index < 4 && <ArrowForwardIcon sx={{ height: 16, width: 16, color: 'text.secondary', display: { md: 'block' } }} />}
                </Box>
                <Box component="h4" sx={{ fontWeight: 500 }}>{step.title}</Box>
                <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>{step.description}</Box>
              </Box>
            ))}
          </Box>
        </CardContent>
      </Card>

      {/* Student Selections Table */}
      <Card>
        <CardHeader>
          <CardTitle>Recent Pathway Selections</CardTitle>
        </CardHeader>
        <CardContent>
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.5 }}>
            {[
              { student: 'John Mwangi', class: 'Grade 7A', pathway: 'STEM', status: 'approved', date: 'Jan 3, 2026' },
              { student: 'Grace Wanjiku', class: 'Grade 7B', pathway: 'Arts & Sports', status: 'pending', date: 'Jan 2, 2026' },
              { student: 'Peter Ochieng', class: 'Grade 7A', pathway: 'Social Sciences', status: 'approved', date: 'Jan 2, 2026' },
              { student: 'Faith Njeri', class: 'Grade 7C', pathway: 'Applied Sciences', status: 'pending', date: 'Jan 1, 2026' },
              { student: 'David Kamau', class: 'Grade 7B', pathway: 'STEM', status: 'approved', date: 'Dec 30, 2025' }
            ].map((selection) => (
              <Box key={`${selection.student}-${selection.date}`} sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', p: 1.5, bgcolor: 'action.hover', borderRadius: '8px' }}>
                <div>
                  <Box component="p" sx={{ fontWeight: 500 }}>{selection.student}</Box>
                  <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>{selection.class}</Box>
                </div>
                <Box sx={{ textAlign: 'center' }}>
                  <Badge variant="secondary">{selection.pathway}</Badge>
                </Box>
                <Box sx={{ textAlign: 'right' }}>
                  <Badge variant={selection.status === 'approved' ? 'default' : 'outline'}>
                    {selection.status === 'approved' && <CheckCircleIcon sx={{ mr: 0.5, height: 12, width: 12 }} />}
                    {selection.status}
                  </Badge>
                  <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary', mt: 0.5 }}>{selection.date}</Box>
                </Box>
              </Box>
            ))}
          </Box>
        </CardContent>
      </Card>
    </Box>
  );
};

export default SubjectStreaming;
