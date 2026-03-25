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
import Box from "@mui/material/Box";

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
    <Box sx={{ maxWidth: 'lg', mx: 'auto', px: 2, p: 3, display: 'flex', flexDirection: 'column', gap: 3 }}>
      {/* Header */}
      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
        <div>
          <Box component="h1" className="tracking-tight" sx={{ fontSize: '1.875rem', fontWeight: 700 }}>Industrial Liaison Dashboard</Box>
          <Box component="p" sx={{ color: 'text.secondary' }}>
            Manage industry partnerships and trainee placements
          </Box>
        </div>
        <Box sx={{ display: 'flex', gap: 1 }}>
          <Button variant="outline">
            <DescriptionIcon sx={{ mr: 1, height: 16, width: 16 }} />
            MOU Templates
          </Button>
          <Button>
            <AddIcon sx={{ mr: 1, height: 16, width: 16 }} />
            Add Partner
          </Button>
        </Box>
      </Box>

      {/* Stats Grid */}
      <Box sx={{ gridTemplateColumns: { lg: 'repeat(4, 1fr)' } ,  display: 'grid', gap: 2 }}>
        {statCards.map((stat) => (
          <Card key={stat.label}>
            <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
              <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>{stat.label}</CardTitle>
              <stat.icon className={`h-4 w-4 ${stat.color}`} />
            </CardHeader>
            <CardContent>
              <Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>
                {isLoading ? "..." : stat.value}
              </Box>
            </CardContent>
          </Card>
        ))}
      </Box>

      {/* Main Content */}
      <Tabs value={activeTab} onValueChange={setActiveTab}>
        <TabsList>
          <TabsTrigger value="partners">Industry Partners</TabsTrigger>
          <TabsTrigger value="placements">Placements</TabsTrigger>
          <TabsTrigger value="mous">MOUs & Agreements</TabsTrigger>
          <TabsTrigger value="feedback">Supervisor Feedback</TabsTrigger>
        </TabsList>

        <TabsContent value="partners" sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
          {partnersLoading ? (
            <Card>
              <CardContent sx={{ py: 4, textAlign: 'center' }}>Loading partners...</CardContent>
            </Card>
          ) : partners && partners.length > 0 ? (
            <Box sx={{ gridTemplateColumns: { lg: 'repeat(3, 1fr)' } ,  display: 'grid', gap: 2 }}>
              {partners.map((partner: Partner) => (
                <Card key={partner.id} className="hover:shadow-md transition-shadow">
                  <CardHeader>
                    <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                      <div>
                        <CardTitle sx={{ fontSize: '1.125rem' }}>{partner.company_name}</CardTitle>
                        <CardDescription>{partner.industry_sector}</CardDescription>
                      </div>
                      <Badge variant={partner.is_active ? "default" : "secondary"}>
                        {partner.is_active ? "Active" : "Inactive"}
                      </Badge>
                    </Box>
                  </CardHeader>
                  <CardContent sx={{ display: 'flex', flexDirection: 'column', gap: 1.5 }}>
                    {/* Contact Info */}
                    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 0.5, fontSize: '0.875rem' }}>
                      {partner.contact_person && (
                        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                          <PeopleIcon sx={{ height: 16, width: 16, color: 'text.secondary' }} />
                          <span>{partner.contact_person}</span>
                        </Box>
                      )}
                      {partner.contact_email && (
                        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                          <MailIcon sx={{ height: 16, width: 16, color: 'text.secondary' }} />
                          <Box component="span" sx={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{partner.contact_email}</Box>
                        </Box>
                      )}
                      {partner.contact_phone && (
                        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                          <PhoneIcon sx={{ height: 16, width: 16, color: 'text.secondary' }} />
                          <span>{partner.contact_phone}</span>
                        </Box>
                      )}
                      {partner.city && (
                        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                          <PlaceIcon sx={{ height: 16, width: 16, color: 'text.secondary' }} />
                          <span>{partner.city}, {partner.country}</span>
                        </Box>
                      )}
                    </Box>

                    {/* Attachment Slots */}
                    <div>
                      <Box sx={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.875rem', mb: 0.5 }}>
                        <span>Attachment Slots</span>
                        <span>{partner.current_attachments}/{partner.max_attachment_slots}</span>
                      </Box>
                      <Progress
                        value={(partner.current_attachments / partner.max_attachment_slots) * 100}
                        sx={{ height: 8 }}
                      />
                    </div>

                    {/* Rating */}
                    {partner.rating && (
                      <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
                        {[1, 2, 3, 4, 5].map((starId, i) => (
                          <StarIcon
                            key={starId}
                            className={`h-4 w-4 ${
                              i < partner.rating ? "text-yellow-500 fill-yellow-500" : "text-gray-300"
                            }`}
                          />
                        ))}
                        <Box component="span" sx={{ fontSize: '0.875rem', color: 'text.secondary', ml: 0.5 }}>
                          ({partner.rating}/5)
                        </Box>
                      </Box>
                    )}

                    {/* Actions */}
                    <Box sx={{ display: 'flex', gap: 1, pt: 1 }}>
                      <Button variant="outline" size="sm" sx={{ flex: 1 }}>
                        View Details
                      </Button>
                      {partner.website && (
                        <Button variant="outline" size="sm">
                          <OpenInNewIcon sx={{ height: 16, width: 16 }} />
                        </Button>
                      )}
                    </Box>
                  </CardContent>
                </Card>
              ))}
            </Box>
          ) : (
            <Card>
              <CardContent sx={{ py: 6, textAlign: 'center' }}>
                <BusinessIcon sx={{ height: 64, width: 64, mx: 'auto', mb: 2, opacity: 0.5 }} />
                <Box component="h3" sx={{ fontSize: '1.125rem', fontWeight: 500, mb: 1 }}>No Industry Partners</Box>
                <Box component="p" sx={{ color: 'text.secondary', mb: 2 }}>
                  Start building your industry network by adding partners.
                </Box>
                <Button>
                  <AddIcon sx={{ mr: 1, height: 16, width: 16 }} />
                  Add First Partner
                </Button>
              </CardContent>
            </Card>
          )}
        </TabsContent>

        <TabsContent value="placements">
          <Card>
            <CardHeader>
              <CardTitle sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                <WorkIcon sx={{ height: 20, width: 20 }} />
                Trainee Placements
              </CardTitle>
              <CardDescription>Track and manage industrial attachments</CardDescription>
            </CardHeader>
            <CardContent>
              {placements && placements.length > 0 ? (
                <Box sx={{ overflowX: 'auto' }}>
                  <table sx={{ width: '100%' }}>
                    <thead>
                      <tr sx={{ borderBottom: 1, borderColor: 'divider' }}>
                        <th sx={{ textAlign: 'left', py: 1, px: 2 }}>Trainee</th>
                        <th sx={{ textAlign: 'left', py: 1, px: 2 }}>Company</th>
                        <th sx={{ textAlign: 'left', py: 1, px: 2 }}>Period</th>
                        <th sx={{ textAlign: 'left', py: 1, px: 2 }}>Status</th>
                        <th sx={{ textAlign: 'left', py: 1, px: 2 }}>Actions</th>
                      </tr>
                    </thead>
                    <tbody>
                      {placements.map((placement: Placement) => (
                        <tr key={placement.id} className="hover:bg-muted/50" sx={{ borderBottom: 1, borderColor: 'divider' }}>
                          <td sx={{ py: 1, px: 2 }}>
                            {placement.students?.first_name} {placement.students?.last_name}
                          </td>
                          <td sx={{ py: 1, px: 2 }}>
                            {placement.industry_partners?.company_name || "N/A"}
                          </td>
                          <td sx={{ py: 1, px: 2, fontSize: '0.875rem' }}>
                            {placement.start_date && format(new Date(placement.start_date), "PP")} -
                            {placement.end_date && format(new Date(placement.end_date), "PP")}
                          </td>
                          <td sx={{ py: 1, px: 2 }}>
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
                          <td sx={{ py: 1, px: 2 }}>
                            <Button variant="ghost" size="sm">View</Button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </Box>
              ) : (
                <Box sx={{ textAlign: 'center', py: 4, color: 'text.secondary' }}>
                  <WorkIcon sx={{ height: 48, width: 48, mx: 'auto', mb: 1, opacity: 0.5 }} />
                  <p>No placements recorded yet</p>
                </Box>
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
              <Box sx={{ textAlign: 'center', py: 4, color: 'text.secondary' }}>
                <DescriptionIcon sx={{ height: 48, width: 48, mx: 'auto', mb: 1, opacity: 0.5 }} />
                {/* <p>MOU management coming soon</p> */}
              </Box>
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
              <Box sx={{ textAlign: 'center', py: 4, color: 'text.secondary' }}>
                <PeopleIcon sx={{ height: 48, width: 48, mx: 'auto', mb: 1, opacity: 0.5 }} />
                {/* <p>Feedback tracking coming soon</p> */}
              </Box>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </Box>
  );
}
