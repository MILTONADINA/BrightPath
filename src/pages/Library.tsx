import { DashboardLayout } from "@/components/DashboardLayout";
import DescriptionIcon from "@mui/icons-material/Description";
import MenuBookIcon from "@mui/icons-material/MenuBook";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { LibraryManagementTab } from "@/components/library/LibraryManagementTab";
import { CourseMaterialsTab } from "@/components/library/CourseMaterialsTab";
import { BookIssuesTab } from "@/components/library/BookIssuesTab";
import { OverdueBooksTab } from "@/components/library/OverdueBooksTab";
import { LibraryStatisticsTab } from "@/components/library/LibraryStatisticsTab";

const Library = () => {
  return (
    <DashboardLayout>
      <div className="space-y-6">
        <div>
          <h1 className="text-3xl font-bold flex items-center gap-2">
            <MenuBookIcon className="h-8 w-8" />
            Library Management
          </h1>
          <p className="text-muted-foreground">
            Manage books, track borrowing, and monitor library operations
          </p>
        </div>

        <Tabs defaultValue="materials" className="space-y-6">
          <TabsList>
            <TabsTrigger value="materials">
              <DescriptionIcon className="mr-2 h-4 w-4" />
              Course Materials
            </TabsTrigger>
            <TabsTrigger value="books">
              <MenuBookIcon className="mr-2 h-4 w-4" />
              Books & Inventory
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
      </div>
    </DashboardLayout>
  );
};

export default Library;
