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
import Box from "@mui/material/Box";
import {
  useOfflinePacksForPage,
  useCoursesForPacks,
  useDepartmentsForPacks,
  useCreatePackForPage,
  useOfflinePacks,
} from "@/hooks/useOfflinePacks";
import { ErrorState } from "@/components/shared/ErrorState";

export default function OfflinePacksManagement() {
  const [open, setOpen] = useState(false);
  const [formData, setFormData] = useState({
    name: "",
    description: "",
    courseId: "",
    departmentId: "",
  });

  // Use hooks instead of direct Supabase calls
  const packsRead = useOfflinePacksForPage();
  const coursesRead = useCoursesForPacks();
  const departmentsRead = useDepartmentsForPacks();
  const { data: packs } = packsRead;
  const { data: courses } = coursesRead;
  const { data: departments } = departmentsRead;
  const createPack = useCreatePackForPage(
    () => setOpen(false),
    () => setFormData({ name: "", description: "", courseId: "", departmentId: "" })
  );
  const { downloadPack, isDownloading } = useOfflinePacks();

  const handleDownload = (packId: string) => {
    downloadPack({
      packId,
      deviceInfo: {
        userAgent: typeof navigator !== "undefined" ? navigator.userAgent : "",
        platform: typeof navigator !== "undefined" ? navigator.platform : "",
      },
    });
  };


  const formatBytes = (bytes: number) => {
    if (bytes === 0) return "0 Bytes";
    const k = 1024;
    const sizes = ["Bytes", "KB", "MB", "GB"];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return Math.round(bytes / Math.pow(k, i) * 100) / 100 + " " + sizes[i];
  };

  const readError = packsRead.error || coursesRead.error || departmentsRead.error;
  // INV-TRUTH-001: failed pack/reference reads are not an empty pack library or
  // genuinely empty course/department selectors.
  if (readError) return <ErrorState error={readError} title="Failed to load offline packs"
    retry={() => void Promise.all([packsRead.refetch(), coursesRead.refetch(), departmentsRead.refetch()])} />;

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: { xs: 4, sm: 3 } }}>
      <Box sx={{ display: 'flex', flexDirection: { xs: 'column', sm: 'row' }, alignItems: { sm: 'center' }, justifyContent: { sm: 'space-between' }, gap: { xs: 3, sm: 2 } }}>
        <Box sx={{ minWidth: 0, flex: 1 }}>
          <Box component="h1" sx={{ fontSize: { xs: '3rem', sm: '1.875rem' }, fontWeight: 700 }}>Offline Content Packs</Box>
          <Box component="p" sx={{ fontSize: { xs: '1.25rem', sm: '1rem' }, color: 'text.secondary', mt: { xs: 1.5, sm: 1 } }}>
            Download course materials for offline access
          </Box>
        </Box>
        <Dialog open={open} onOpenChange={setOpen}>
          <DialogTrigger asChild>
            <Button sx={{ minHeight: { sm: '44px' }, width: { sm: 'auto' }, flexShrink: 0 }}>
              <AddIcon sx={{ mr: { sm: 1 }, height: { sm: 16 }, width: { sm: 16 } }} />
              Create Pack
            </Button>
          </DialogTrigger>
          <DialogContent sx={{ maxWidth: { sm: 'md' } }}>
            <DialogHeader>
              <DialogTitle sx={{ fontSize: { sm: '1.125rem' } }}>Create Offline Pack</DialogTitle>
            </DialogHeader>
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: { xs: 3, sm: 2 } }}>
              <Box sx={{ display: 'flex', flexDirection: 'column', gap: { xs: 1.5, sm: 1 } }}>
                <Label htmlFor="name" sx={{ fontSize: { sm: '0.875rem' } }}>Pack Name</Label>
                <Input
                  id="name"
                  value={formData.name}
                  onChange={(e) =>
                    setFormData({ ...formData, name: e.target.value })
                  }
                  placeholder="e.g., Mathematics Term 1"
                  sx={{ minHeight: { sm: '44px' }, fontSize: { sm: '1rem' } }}
                />
              </Box>

              <Box sx={{ display: 'flex', flexDirection: 'column', gap: { xs: 1.5, sm: 1 } }}>
                <Label htmlFor="description" sx={{ fontSize: { sm: '0.875rem' } }}>Description</Label>
                <Textarea
                  id="description"
                  value={formData.description}
                  onChange={(e) =>
                    setFormData({ ...formData, description: e.target.value })
                  }
                  placeholder="Describe what's included in this pack"
                />
              </Box>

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
            </Box>
          </DialogContent>
        </Dialog>
      </Box>

      <Box sx={{ display: 'grid', gap: 2, gridTemplateColumns: { md: 'repeat(2, 1fr)', lg: 'repeat(3, 1fr)' } }}>
        {packs?.map((pack) => (
          <Card key={pack.id}>
            <CardHeader>
              <CardTitle sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                <InventoryIcon sx={{ height: 20, width: 20 }} />
                {pack.name}
              </CardTitle>
            </CardHeader>
            <CardContent sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
              <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>
                {pack.description}
              </Box>

              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                {pack.courses && (
                  <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                    <Badge variant="secondary">{pack.courses.name}</Badge>
                  </Box>
                )}
                {pack.departments && (
                  <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                    <Badge variant="outline">{pack.departments.name}</Badge>
                  </Box>
                )}
              </Box>

              <Box sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>
                Size: {formatBytes(pack.size_bytes || 0)}
              </Box>

              <Button
                sx={{ width: '100%' }}
                variant="outline"
                onClick={() => handleDownload(pack.id)}
                disabled={isDownloading}
              >
                <DownloadIcon sx={{ mr: 1, height: 16, width: 16 }} />
                Download
              </Button>
            </CardContent>
          </Card>
        ))}
      </Box>

      {packs?.length === 0 && (
        <Card>
          <CardContent sx={{ py: 6, textAlign: 'center' }}>
            <InventoryIcon sx={{ height: 48, width: 48, mx: 'auto', mb: 2, color: 'text.secondary' }} />
            <Box component="h3" sx={{ fontSize: '1.125rem', fontWeight: 600, mb: 1 }}>No offline packs yet</Box>
            <Box component="p" sx={{ color: 'text.secondary', mb: 2 }}>
              Create your first offline pack to enable offline access to course
              materials
            </Box>
          </CardContent>
        </Card>
      )}
    </Box>
  );
}
