import { DashboardLayout } from "@/components/DashboardLayout";
import DescriptionIcon from "@mui/icons-material/Description";
import MenuBookIcon from "@mui/icons-material/MenuBook";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { LibraryManagementTab } from "@/components/library/LibraryManagementTab";
import { CourseMaterialsTab } from "@/components/library/CourseMaterialsTab";
import { BookIssuesTab } from "@/components/library/BookIssuesTab";
import { OverdueBooksTab } from "@/components/library/OverdueBooksTab";
import { LibraryStatisticsTab } from "@/components/library/LibraryStatisticsTab";
import Box from "@mui/material/Box";

const Library = () => {
  return (
    <DashboardLayout>
      <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
        <div>
          <Box component="h1" sx={{ fontSize: '1.875rem', fontWeight: 700, display: 'flex', alignItems: 'center', gap: 1 }}>
            <MenuBookIcon sx={{ height: 32, width: 32 }} />
            Library Management
          </Box>
          <Box component="p" sx={{ color: 'text.secondary' }}>
            Manage books, track borrowing, and monitor library operations
          </Box>
        </div>

        <Tabs defaultValue="materials" sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
          <TabsList>
            <TabsTrigger value="materials">
              <DescriptionIcon sx={{ mr: 1, height: 16, width: 16 }} />
              Course Materials
            </TabsTrigger>
            <TabsTrigger value="books">
              <MenuBookIcon sx={{ mr: 1, height: 16, width: 16 }} />
              Books &amp; Inventory
            </TabsTrigger>
            <TabsTrigger value="issues">Book Issues</TabsTrigger>
            <TabsTrigger value="overdue">Overdue Books</TabsTrigger>
            <TabsTrigger value="statistics">Statistics</TabsTrigger>
          </TabsList>

          <TabsContent value="materials">
            <CourseMaterialsTab />
          </TabsContent>

          <TabsContent value="books">
            <LibraryManagementTab />
          </TabsContent>

          <TabsContent value="issues">
            <BookIssuesTab />
          </TabsContent>

          <TabsContent value="overdue">
            <OverdueBooksTab />
          </TabsContent>

          <TabsContent value="statistics">
            <LibraryStatisticsTab />
          </TabsContent>
        </Tabs>
      </Box>
    </DashboardLayout>
  );
};

export default Library;
