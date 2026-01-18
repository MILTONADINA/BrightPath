import { useState } from "react";
import AddIcon from "@mui/icons-material/Add";
import BusinessIcon from "@mui/icons-material/Business";
import DescriptionIcon from "@mui/icons-material/Description";
import HandshakeIcon from "@mui/icons-material/Handshake";
import MailIcon from "@mui/icons-material/Mail";
import OpenInNewIcon from "@mui/icons-material/OpenInNew";
import PeopleIcon from "@mui/icons-material/People";
import PhoneIcon from "@mui/icons-material/Phone";
import PlaceIcon from "@mui/icons-material/Place";
import StarIcon from "@mui/icons-material/Star";
import WorkIcon from "@mui/icons-material/Work";
import { ErrorState } from "@/components/shared/ErrorState";
import { useAuth } from "@/contexts/AuthContext";
import { useTVETLiaisonStats, useTVETPartners, useTVETPlacements, type Partner, type Placement } from "@/hooks/useTvet";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { format } from "date-fns";
import { useTranslation } from "react-i18next";

export default function LiaisonDashboard() {
  const { t } = useTranslation('pages');
  const { user, tenantId, error: authError } = useAuth();
  const [activeTab, setActiveTab] = useState("partners");

  // Use hooks instead of inline queries
  const { data: stats, isLoading, error: statsError } = useTVETLiaisonStats(tenantId);
  const { data: partners, isLoading: partnersLoading, error: partnersError } = useTVETPartners(tenantId);
  const { data: placements, error: placementsError } = useTVETPlacements(tenantId);


  const statCards = [
    { label: "Total Partners", value: stats?.totalPartners || 0, icon: BusinessIcon, color: "text-blue-600" },
    { label: "Active Partners", value: stats?.activePartners || 0, icon: HandshakeIcon, color: "text-green-600" },
    { label: "Active Placements", value: stats?.activePlacements || 0, icon: WorkIcon, color: "text-purple-600" },
    { label: "Pending Placements", value: stats?.pendingPlacements || 0, icon: PeopleIcon, color: "text-orange-600" },
  ];

  return (
    <div className="container mx-auto p-6 space-y-6">
      {/* Header */}
      <div className="flex justify-between items-start">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Industrial Liaison Dashboard</h1>
          <p className="text-muted-foreground">
            Manage industry partnerships and trainee placements
          </p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline">
            <DescriptionIcon className="mr-2 h-4 w-4" />
            MOU Templates
          </Button>
          <Button>
            <AddIcon className="mr-2 h-4 w-4" />
            Add Partner
          </Button>
        </div>
      </div>

      {/* Stats Grid */}
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        {statCards.map((stat) => (
          <Card key={stat.label}>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">{stat.label}</CardTitle>
              <stat.icon className={`h-4 w-4 ${stat.color}`} />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">
                {isLoading ? "..." : stat.value}
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Main Content */}
      <Tabs value={activeTab} onValueChange={setActiveTab}>
        <TabsList>
          <TabsTrigger value="partners">Industry Partners</TabsTrigger>
          <TabsTrigger value="placements">Placements</TabsTrigger>
          <TabsTrigger value="mous">MOUs & Agreements</TabsTrigger>
          <TabsTrigger value="feedback">Supervisor Feedback</TabsTrigger>
        </TabsList>

        <TabsContent value="partners" className="space-y-4">
          {partnersLoading ? (
            <Card>
              <CardContent className="py-8 text-center">Loading partners...</CardContent>
            </Card>
          ) : partners && partners.length > 0 ? (
            <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
              {partners.map((partner: Partner) => (
                <Card key={partner.id} className="hover:shadow-md transition-shadow">
                  <CardHeader>
                    <div className="flex justify-between items-start">
                      <div>
                        <CardTitle className="text-lg">{partner.company_name}</CardTitle>
                        <CardDescription>{partner.industry_sector}</CardDescription>
                      </div>
                      <Badge variant={partner.is_active ? "default" : "secondary"}>
                        {partner.is_active ? "Active" : "Inactive"}
                      </Badge>
                    </div>
                  </CardHeader>
                  <CardContent className="space-y-3">
                    {/* Contact Info */}
                    <div className="space-y-1 text-sm">
                      {partner.contact_person && (
                        <div className="flex items-center gap-2">
                          <PeopleIcon className="h-4 w-4 text-muted-foreground" />
                          <span>{partner.contact_person}</span>
                        </div>
                      )}
                      {partner.contact_email && (
                        <div className="flex items-center gap-2">
                          <MailIcon className="h-4 w-4 text-muted-foreground" />
                          <span className="truncate">{partner.contact_email}</span>
                        </div>
                      )}
                      {partner.contact_phone && (
                        <div className="flex items-center gap-2">
                          <PhoneIcon className="h-4 w-4 text-muted-foreground" />
                          <span>{partner.contact_phone}</span>
                        </div>
                      )}
                      {partner.city && (
                        <div className="flex items-center gap-2">
                          <PlaceIcon className="h-4 w-4 text-muted-foreground" />
                          <span>{partner.city}, {partner.country}</span>
                        </div>
                      )}
                    </div>

                    {/* Attachment Slots */}
                    <div>
                      <div className="flex justify-between text-sm mb-1">
                        <span>Attachment Slots</span>
                        <span>{partner.current_attachments}/{partner.max_attachment_slots}</span>
                      </div>
                      <Progress
                        value={(partner.current_attachments / partner.max_attachment_slots) * 100}
                        className="h-2"
                      />
                    </div>

                    {/* Rating */}
                    {partner.rating && (
                      <div className="flex items-center gap-1">
                        {[1, 2, 3, 4, 5].map((starId, i) => (
                          <StarIcon
                            key={starId}
                            className={`h-4 w-4 ${
                              i < partner.rating ? "text-yellow-500 fill-yellow-500" : "text-gray-300"
                            }`}
                          />
                        ))}
                        <span className="text-sm text-muted-foreground ml-1">
                          ({partner.rating}/5)
                        </span>
                      </div>
                    )}

                    {/* Actions */}
                    <div className="flex gap-2 pt-2">
                      <Button variant="outline" size="sm" className="flex-1">
                        View Details
                      </Button>
                      {partner.website && (
                        <Button variant="outline" size="sm">
                          <OpenInNewIcon className="h-4 w-4" />
                        </Button>
                      )}
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          ) : (
            <Card>
              <CardContent className="py-12 text-center">
                <BusinessIcon className="h-16 w-16 mx-auto mb-4 opacity-50" />
                <h3 className="text-lg font-medium mb-2">No Industry Partners</h3>
                <p className="text-muted-foreground mb-4">
                  Start building your industry network by adding partners.
                </p>
                <Button>
                  <AddIcon className="mr-2 h-4 w-4" />
                  Add First Partner
                </Button>
              </CardContent>
            </Card>
          )}
        </TabsContent>

        <TabsContent value="placements">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <WorkIcon className="h-5 w-5" />
                Trainee Placements
              </CardTitle>
              <CardDescription>Track and manage industrial attachments</CardDescription>
            </CardHeader>
            <CardContent>
              {placements && placements.length > 0 ? (
                <div className="overflow-x-auto">
                  <table className="w-full">
                    <thead>
                      <tr className="border-b">
                        <th className="text-left py-2 px-4">Trainee</th>
                        <th className="text-left py-2 px-4">Company</th>
                        <th className="text-left py-2 px-4">Period</th>
                        <th className="text-left py-2 px-4">Status</th>
                        <th className="text-left py-2 px-4">Actions</th>
                      </tr>
                    </thead>
                    <tbody>
                      {placements.map((placement: Placement) => (
                        <tr key={placement.id} className="border-b hover:bg-muted/50">
                          <td className="py-2 px-4">
                            {placement.students?.first_name} {placement.students?.last_name}
                          </td>
                          <td className="py-2 px-4">
                            {placement.industry_partners?.company_name || "N/A"}
                          </td>
                          <td className="py-2 px-4 text-sm">
                            {placement.start_date && format(new Date(placement.start_date), "PP")} -
                            {placement.end_date && format(new Date(placement.end_date), "PP")}
                          </td>
                          <td className="py-2 px-4">
                            <Badge
                              variant={
                                placement.status === "active"
                                  ? "default"
                                  : placement.status === "completed"
                                  ? "secondary"
                                  : "outline"
                              }
                            >
                              {placement.status}
                            </Badge>
                          </td>
                          <td className="py-2 px-4">
                            <Button variant="ghost" size="sm">View</Button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : (
                <div className="text-center py-8 text-muted-foreground">
                  <WorkIcon className="h-12 w-12 mx-auto mb-2 opacity-50" />
                  <p>No placements recorded yet</p>
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="mous">
          <Card>
            <CardHeader>
              <CardTitle>MOUs & Partnership Agreements</CardTitle>
              <CardDescription>Manage memoranda of understanding</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="text-center py-8 text-muted-foreground">
                <DescriptionIcon className="h-12 w-12 mx-auto mb-2 opacity-50" />
                {/* <p>MOU management coming soon</p> */}
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="feedback">
          <Card>
            <CardHeader>
              <CardTitle>Supervisor Feedback</CardTitle>
              <CardDescription>Industry supervisor evaluations and feedback</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="text-center py-8 text-muted-foreground">
                <PeopleIcon className="h-12 w-12 mx-auto mb-2 opacity-50" />
                {/* <p>Feedback tracking coming soon</p> */}
              </div>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}
