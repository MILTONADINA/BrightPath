import { DashboardLayout } from "@/components/DashboardLayout";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { LibraryManagementTab } from "@/components/library/LibraryManagementTab";
import { BookOpen } from "lucide-react";

const Library = () => {
  return (
    <DashboardLayout>
      <div className="space-y-6">
        <div>
          <h1 className="text-3xl font-bold flex items-center gap-2">
            <BookOpen className="h-8 w-8" />
            Library Management
          </h1>
          <p className="text-muted-foreground">
            Manage books, track borrowing, and monitor library operations
          </p>
        </div>

        <Tabs defaultValue="books" className="space-y-6">
          <TabsList>
            <TabsTrigger value="books">Books & Inventory</TabsTrigger>
            <TabsTrigger value="issues">Book Issues</TabsTrigger>
            <TabsTrigger value="overdue">Overdue Books</TabsTrigger>
            <TabsTrigger value="statistics">Statistics</TabsTrigger>
          </TabsList>

          <TabsContent value="books">
            <LibraryManagementTab />
          </TabsContent>

          <TabsContent value="issues">
            <div className="text-center py-12">
              <p className="text-muted-foreground">Book issues management coming soon</p>
            </div>
          </TabsContent>

          <TabsContent value="overdue">
            <div className="text-center py-12">
              <p className="text-muted-foreground">Overdue books tracking coming soon</p>
            </div>
          </TabsContent>

          <TabsContent value="statistics">
            <div className="text-center py-12">
              <p className="text-muted-foreground">Library statistics coming soon</p>
            </div>
          </TabsContent>
        </Tabs>
      </div>
    </DashboardLayout>
  );
};

export default Library;
