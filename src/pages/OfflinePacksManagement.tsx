import { useState } from "react";
import AddIcon from "@mui/icons-material/Add";
import DownloadIcon from "@mui/icons-material/Download";
import InventoryIcon from "@mui/icons-material/Inventory";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import {
  useOfflinePacksForPage,
  useCoursesForPacks,
  useDepartmentsForPacks,
  useCreatePackForPage,
} from "@/hooks/useOfflinePacks";

export default function OfflinePacksManagement() {
  const [open, setOpen] = useState(false);
  const [formData, setFormData] = useState({
    name: "",
    description: "",
    courseId: "",
    departmentId: "",
  });

  // Use hooks instead of direct Supabase calls
  const { data: packs } = useOfflinePacksForPage();
  const { data: courses } = useCoursesForPacks();
  const { data: departments } = useDepartmentsForPacks();
  const createPack = useCreatePackForPage(
    () => setOpen(false),
    () => setFormData({ name: "", description: "", courseId: "", departmentId: "" })
  );


  const formatBytes = (bytes: number) => {
    if (bytes === 0) return "0 Bytes";
    const k = 1024;
    const sizes = ["Bytes", "KB", "MB", "GB"];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return Math.round(bytes / Math.pow(k, i) * 100) / 100 + " " + sizes[i];
  };

  return (
    <div className="space-y-8 sm:space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-6 sm:gap-4">
        <div className="min-w-0 flex-1">
          <h1 className="text-5xl sm:text-3xl font-bold">Offline Content Packs</h1>
          <p className="text-xl sm:text-base text-muted-foreground mt-3 sm:mt-2">
            Download course materials for offline access
          </p>
        </div>
        <Dialog open={open} onOpenChange={setOpen}>
          <DialogTrigger asChild>
            <Button className="touch-manipulation min-h-[56px] sm:min-h-[44px] w-full sm:w-auto shrink-0">
              <AddIcon className="mr-3 sm:mr-2 h-6 w-6 sm:h-4 sm:w-4" />
              Create Pack
            </Button>
          </DialogTrigger>
          <DialogContent className="max-w-2xl sm:max-w-md">
            <DialogHeader>
              <DialogTitle className="text-3xl sm:text-lg">Create Offline Pack</DialogTitle>
            </DialogHeader>
            <div className="space-y-6 sm:space-y-4">
              <div className="space-y-3 sm:space-y-2">
                <Label htmlFor="name" className="text-lg sm:text-sm">Pack Name</Label>
                <Input
                  id="name"
                  value={formData.name}
                  onChange={(e) =>
                    setFormData({ ...formData, name: e.target.value })
                  }
                  placeholder="e.g., Mathematics Term 1"
                  className="min-h-[56px] sm:min-h-[44px] text-lg sm:text-base"
                />
              </div>

              <div className="space-y-3 sm:space-y-2">
                <Label htmlFor="description" className="text-lg sm:text-sm">Description</Label>
                <Textarea
                  id="description"
                  value={formData.description}
                  onChange={(e) =>
                    setFormData({ ...formData, description: e.target.value })
                  }
                  placeholder="Describe what's included in this pack"
                />
              </div>

              <div>
                <Label htmlFor="course">Course (Optional)</Label>
                <Select
                  value={formData.courseId}
                  onValueChange={(value) =>
                    setFormData({ ...formData, courseId: value })
                  }
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Select course" />
                  </SelectTrigger>
                  <SelectContent>
                    {courses?.map((course) => (
                      <SelectItem key={course.id} value={course.id}>
                        {course.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div>
                <Label htmlFor="department">Department (Optional)</Label>
                <Select
                  value={formData.departmentId}
                  onValueChange={(value) =>
                    setFormData({ ...formData, departmentId: value })
                  }
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Select department" />
                  </SelectTrigger>
                  <SelectContent>
                    {departments?.map((dept) => (
                      <SelectItem key={dept.id} value={dept.id}>
                        {dept.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <Button
                onClick={() => createPack.mutate(formData)}
                disabled={createPack.isPending || !formData.name}
              >
                Create Pack
              </Button>
            </div>
          </DialogContent>
        </Dialog>
      </div>

      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
        {packs?.map((pack) => (
          <Card key={pack.id}>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <InventoryIcon className="h-5 w-5" />
                {pack.name}
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <p className="text-sm text-muted-foreground">
                {pack.description}
              </p>

              <div className="space-y-2">
                {pack.courses && (
                  <div className="flex items-center gap-2">
                    <Badge variant="secondary">{pack.courses.name}</Badge>
                  </div>
                )}
                {pack.departments && (
                  <div className="flex items-center gap-2">
                    <Badge variant="outline">{pack.departments.name}</Badge>
                  </div>
                )}
              </div>

              <div className="text-sm text-muted-foreground">
                Size: {formatBytes(pack.size_bytes || 0)}
              </div>

              <Button className="w-full" variant="outline">
                <DownloadIcon className="mr-2 h-4 w-4" />
                Download
              </Button>
            </CardContent>
          </Card>
        ))}
      </div>

      {packs?.length === 0 && (
        <Card>
          <CardContent className="py-12 text-center">
            <InventoryIcon className="h-12 w-12 mx-auto mb-4 text-muted-foreground" />
            <h3 className="text-lg font-semibold mb-2">No offline packs yet</h3>
            <p className="text-muted-foreground mb-4">
              Create your first offline pack to enable offline access to course
              materials
            </p>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
