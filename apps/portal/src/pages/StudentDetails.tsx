import { useParams, useNavigate } from "react-router-dom";
import ArrowBackIcon from "@mui/icons-material/ArrowBack";
import CreditCardIcon from "@mui/icons-material/CreditCard";
import DescriptionIcon from "@mui/icons-material/Description";
import PersonIcon from "@mui/icons-material/Person";
import SchoolIcon from "@mui/icons-material/School";
import { DashboardLayout } from "@/components/DashboardLayout";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import Box from "@mui/material/Box";

export default function StudentDetails() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();

  return (
    <DashboardLayout>
      <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 2 }}>
          <Button variant="ghost" size="icon" onClick={() => navigate(-1)} aria-label="Back">
            <ArrowBackIcon sx={{ height: 16, width: 16 }} />
          </Button>
          <div>
            <Box component="h1" sx={{ fontSize: '1.875rem', fontWeight: 700 }}>Student Details</Box>
            <Box component="p" sx={{ color: 'text.secondary' }}>ID: {id}</Box>
          </div>
        </Box>

        <Tabs defaultValue="overview" sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
          <TabsList>
            <TabsTrigger value="overview">
              <PersonIcon sx={{ mr: 1, height: 16, width: 16 }} />
              Overview
            </TabsTrigger>
            <TabsTrigger value="academics">
              <SchoolIcon sx={{ mr: 1, height: 16, width: 16 }} />
              Academics
            </TabsTrigger>
            <TabsTrigger value="finance">
              <CreditCardIcon sx={{ mr: 1, height: 16, width: 16 }} />
              Finance
            </TabsTrigger>
            <TabsTrigger value="documents">
              <DescriptionIcon sx={{ mr: 1, height: 16, width: 16 }} />
              Documents
            </TabsTrigger>
          </TabsList>

          <TabsContent value="overview">
            <Card>
              <CardHeader>
                <CardTitle>Personal Information</CardTitle>
                <CardDescription>Student bio-data and contact details</CardDescription>
              </CardHeader>
              <CardContent>
                <Box sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>
                  Student profile details will appear here.
                </Box>
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="academics">
             <Card>
              <CardHeader>
                <CardTitle>Academic Records</CardTitle>
              </CardHeader>
              <CardContent>
                <p>Grades and attendance records.</p>
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="finance">
             <Card>
              <CardHeader>
                <CardTitle>Financial History</CardTitle>
              </CardHeader>
              <CardContent>
                 <p>Invoices and payments.</p>
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>
      </Box>
    </DashboardLayout>
  );
}
