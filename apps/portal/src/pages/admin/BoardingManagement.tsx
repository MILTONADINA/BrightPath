import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { PageHeader } from '@/components/shared/PageHeader';
import { K12BoardingTab } from '@/components/admin/boarding/K12BoardingTab';
import { TertiaryHostelTab } from '@/components/admin/boarding/TertiaryHostelTab';
import Box from "@mui/material/Box";

export default function BoardingManagementPage() {
    return (
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
            <PageHeader
                title="Boarding & Hostel Management"
                description="Manage student accommodation for K-12 and tertiary students"
            />

            <Tabs defaultValue="k12" sx={{ width: '100%' }}>
                <TabsList sx={{ display: 'grid', width: '100%', gridTemplateColumns: 'repeat(2, 1fr)' }}>
                    <TabsTrigger value="k12">K-12 Boarding</TabsTrigger>
                    <TabsTrigger value="tertiary">University Hostels</TabsTrigger>
                </TabsList>

                <TabsContent value="k12" sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
                    <K12BoardingTab />
                </TabsContent>

                <TabsContent value="tertiary" sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
                    <TertiaryHostelTab />
                </TabsContent>
            </Tabs>
        </Box>
    );
}
