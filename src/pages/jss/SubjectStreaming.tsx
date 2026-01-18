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
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center md:justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight flex items-center gap-2">
            <ExploreIcon className="h-8 w-8 text-blue-500" />
            Subject Pathways
          </h1>
          <p className="text-muted-foreground">
            CBC Junior Secondary subject streaming and pathway selection
          </p>
        </div>
        <Button asChild>
          <Link to="/jss/career-exploration">
            <WorkIcon className="mr-2 h-4 w-4" />
            Career Exploration
          </Link>
        </Button>
      </div>

      {/* Stats */}
      <div className="grid gap-4 md:grid-cols-4">
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium">Available Pathways</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{cbcPathways.length}</div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium">STEM Students</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-blue-600">85</div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium">Arts Students</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-purple-600">62</div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium">Pending Selection</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-yellow-600">23</div>
          </CardContent>
        </Card>
      </div>

      {/* Pathways Overview */}
      <Card>
        <CardHeader>
          <CardTitle>CBC Pathways Overview</CardTitle>
          <CardDescription>
            Under the Competency Based Curriculum, students choose pathways aligned to their interests and abilities
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {cbcPathways.map((pathway) => (
              <div key={pathway.code} className="border rounded-lg overflow-hidden">
                <div className={`${pathway.color} p-4 text-white`}>
                  <div className="flex items-center gap-3">
                    <pathway.icon className="h-8 w-8" />
                    <div>
                      <h3 className="text-xl font-bold">{pathway.name}</h3>
                      <p className="text-sm opacity-90">{pathway.description}</p>
                    </div>
                  </div>
                </div>
                <div className="p-4 space-y-4">
                  <div>
                    <h4 className="text-sm font-medium text-muted-foreground mb-2">Core Subjects</h4>
                    <div className="flex flex-wrap gap-2">
                      {pathway.subjects.map((subject) => (
                        <Badge key={subject} variant="secondary">{subject}</Badge>
                      ))}
                    </div>
                  </div>
                  <div>
                    <h4 className="text-sm font-medium text-muted-foreground mb-2">Career Paths</h4>
                    <div className="flex flex-wrap gap-2">
                      {pathway.careers.map((career) => (
                        <Badge key={career} variant="outline">{career}</Badge>
                      ))}
                    </div>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>

      {/* Selection Process */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <GpsFixedIcon className="h-5 w-5" />
            Pathway Selection Process
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="flex flex-col md:flex-row gap-4 items-start">
            {[
              { step: 1, title: 'Self Assessment', description: 'Students complete interest and aptitude assessments' },
              { step: 2, title: 'Career Exploration', description: 'Explore career options and required qualifications' },
              { step: 3, title: 'Guidance Counseling', description: 'Meet with counselor to discuss options' },
              { step: 4, title: 'Parent Consultation', description: 'Discuss pathway choice with parents/guardians' },
              { step: 5, title: 'Final Selection', description: 'Submit pathway choice for approval' }
            ].map((step, index) => (
              <div key={step.step} className="flex-1">
                <div className="flex items-center gap-2 mb-2">
                  <div className="w-8 h-8 rounded-full bg-primary text-white flex items-center justify-center text-sm font-bold">
                    {step.step}
                  </div>
                  {index < 4 && <ArrowForwardIcon className="h-4 w-4 text-muted-foreground hidden md:block" />}
                </div>
                <h4 className="font-medium">{step.title}</h4>
                <p className="text-sm text-muted-foreground">{step.description}</p>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>

      {/* Student Selections Table */}
      <Card>
        <CardHeader>
          <CardTitle>Recent Pathway Selections</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="space-y-3">
            {[
              { student: 'John Mwangi', class: 'Grade 7A', pathway: 'STEM', status: 'approved', date: 'Jan 3, 2026' },
              { student: 'Grace Wanjiku', class: 'Grade 7B', pathway: 'Arts & Sports', status: 'pending', date: 'Jan 2, 2026' },
              { student: 'Peter Ochieng', class: 'Grade 7A', pathway: 'Social Sciences', status: 'approved', date: 'Jan 2, 2026' },
              { student: 'Faith Njeri', class: 'Grade 7C', pathway: 'Applied Sciences', status: 'pending', date: 'Jan 1, 2026' },
              { student: 'David Kamau', class: 'Grade 7B', pathway: 'STEM', status: 'approved', date: 'Dec 30, 2025' }
            ].map((selection) => (
              <div key={`${selection.student}-${selection.date}`} className="flex items-center justify-between p-3 bg-muted rounded-lg">
                <div>
                  <p className="font-medium">{selection.student}</p>
                  <p className="text-sm text-muted-foreground">{selection.class}</p>
                </div>
                <div className="text-center">
                  <Badge variant="secondary">{selection.pathway}</Badge>
                </div>
                <div className="text-right">
                  <Badge variant={selection.status === 'approved' ? 'default' : 'outline'}>
                    {selection.status === 'approved' && <CheckCircleIcon className="mr-1 h-3 w-3" />}
                    {selection.status}
                  </Badge>
                  <p className="text-xs text-muted-foreground mt-1">{selection.date}</p>
                </div>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>
    </div>
  );
};

export default SubjectStreaming;
