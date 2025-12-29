import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { PageHeader } from '@/components/shared/PageHeader';
import { K12BoardingTab } from '@/components/admin/boarding/K12BoardingTab';
import { TertiaryHostelTab } from '@/components/admin/boarding/TertiaryHostelTab';

export default function BoardingManagementPage() {
    return (
        <div className="space-y-6">
            <PageHeader
                title="Boarding & Hostel Management"
                description="Manage student accommodation for K-12 and tertiary students"
            />

            <Tabs defaultValue="k12" className="w-full">
                <TabsList className="grid w-full grid-cols-2">
                    <TabsTrigger value="k12">K-12 Boarding</TabsTrigger>
                    <TabsTrigger value="tertiary">University Hostels</TabsTrigger>
                </TabsList>

                <TabsContent value="k12" className="space-y-4">
                    <K12BoardingTab />
                </TabsContent>

                <TabsContent value="tertiary" className="space-y-4">
                    <TertiaryHostelTab />
                </TabsContent>
            </Tabs>
        </div>
    );
}
