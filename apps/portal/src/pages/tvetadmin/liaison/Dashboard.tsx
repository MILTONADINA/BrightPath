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
import { toast } from "sonner";
import { sanitizeUrl } from "@/lib/security";
import { useAuth } from "@/contexts/AuthContext";
import { useTVETLiaisonStats, useTVETPartners, useTVETPlacements, type Partner, type Placement } from "@/hooks/useTvet";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { ErrorState } from "@/components/shared/ErrorState";
import Box from "@mui/material/Box";
import { AddPartnerDialog } from "./AddPartnerDialog";
import { formatDbDate } from "@/lib/db-calendar-date";
import { TableCell } from "@mui/material";

export default function LiaisonDashboard() {
  const tenantId = useAuth().getCurrentTenantId() ?? undefined;
  const [activeTab, setActiveTab] = useState("partners");
  const [addPartnerOpen, setAddPartnerOpen] = useState(false);
  // Use hooks instead of inline queries
  const { data: stats, isLoading, error: statsError, refetch: refetchStats } = useTVETLiaisonStats(tenantId);
  const { data: partners, isLoading: partnersLoading, error: partnersError, refetch: refetchPartners } = useTVETPartners(tenantId);
  const { data: placements, error: placementsError, refetch: refetchPlacements } = useTVETPlacements(tenantId);
  const readError = statsError || partnersError || placementsError;
  // INV-TRUTH-001: failed liaison reads are not zero KPIs or genuinely empty
  // partner/placement records.
  if (readError) return <ErrorState error={readError} title="Failed to load liaison dashboard"
    retry={() => void Promise.all([refetchStats(), refetchPartners(), refetchPlacements()])} />;
  const statCards = [
    { label: "Total Partners", value: stats?.totalPartners || 0, icon: BusinessIcon, color: "info.main" },
    { label: "Active Partners", value: stats?.activePartners || 0, icon: HandshakeIcon, color: "success.main" },
    { label: "Active Placements", value: stats?.activePlacements || 0, icon: WorkIcon, color: "secondary.main" },
    { label: "Pending Placements", value: stats?.pendingPlacements || 0, icon: PeopleIcon, color: "warning.main" },
  ];

  return (
    <Box sx={{ maxWidth: 'lg', mx: 'auto', px: 2, p: 3, display: 'flex', flexDirection: 'column', gap: 3 }}>
      {/* Header */}
      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
        <div>
          <Box component="h1" sx={{ fontSize: '1.875rem', fontWeight: 700, letterSpacing: '-0.015em' }}>Industrial Liaison Dashboard</Box>
          <Box component="p" sx={{ color: 'text.secondary' }}>Manage industry partnerships and trainee placements</Box>
        </div>
        <Box sx={{ display: 'flex', gap: 1 }}>
          <Button variant="outline" disabled title="MOU templates coming soon" aria-label="MOU Templates (coming soon)">
            <DescriptionIcon sx={{ mr: 1, height: 16, width: 16 }} />
            MOU Templates
          </Button>
          <Button onClick={() => setAddPartnerOpen(true)} aria-label="Add Partner">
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
              <stat.icon sx={{ fontSize: 16, color: stat.color }} />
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
          <TabsTrigger value="mous">MOUs &amp; Agreements</TabsTrigger>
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
                <Card key={partner.id} sx={{ transition: 'box-shadow .2s', '&:hover': { boxShadow: 3 } }}>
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
                            sx={{ fontSize: 16, color: i < partner.rating ? 'warning.main' : 'action.disabled' }}
                          />
                        ))}
                        <Box component="span" sx={{ fontSize: '0.875rem', color: 'text.secondary', ml: 0.5 }}>
                          ({partner.rating}/5)
                        </Box>
                      </Box>
                    )}

                    {/* Actions */}
                    <Box sx={{ display: 'flex', gap: 1, pt: 1 }}>
                      <Button variant="outline" size="sm" sx={{ flex: 1 }} disabled title="Partner details coming soon" aria-label="View Details (coming soon)">
                        View Details
                      </Button>
                      {partner.website && (
                        <Button variant="outline" size="sm" aria-label="Open website" onClick={() => { const u = sanitizeUrl(partner.website ?? ''); if (u) { window.open(u, '_blank', 'noopener,noreferrer'); } else { toast.error('This website link is invalid or unsafe and cannot be opened'); } }}>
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
                <Button onClick={() => setAddPartnerOpen(true)} aria-label="Add First Partner">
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
                  <Box component="table" sx={{ width: '100%' }}>
                    <thead>
                      <Box component="tr" sx={{ borderBottom: 1, borderColor: 'divider' }}>
                        <TableCell component="th" sx={{ textAlign: 'left', py: 1, px: 2 }}>Trainee</TableCell>
                        <TableCell component="th" sx={{ textAlign: 'left', py: 1, px: 2 }}>Company</TableCell>
                        <TableCell component="th" sx={{ textAlign: 'left', py: 1, px: 2 }}>Period</TableCell>
                        <TableCell component="th" sx={{ textAlign: 'left', py: 1, px: 2 }}>Status</TableCell>
                        <TableCell component="th" sx={{ textAlign: 'left', py: 1, px: 2 }}>Actions</TableCell>
                      </Box>
                    </thead>
                    <tbody>
                      {placements.map((placement: Placement) => (
                        <Box component="tr" key={placement.id} sx={{ borderBottom: 1, borderColor: 'divider', '&:hover': { bgcolor: 'action.hover' } }}>
                          <TableCell sx={{ py: 1, px: 2 }}>
                            {placement.students?.first_name} {placement.students?.last_name}
                          </TableCell>
                          <TableCell sx={{ py: 1, px: 2 }}>
                            {placement.industry_partners?.company_name || "N/A"}
                          </TableCell>
                          <TableCell sx={{ py: 1, px: 2, fontSize: '0.875rem' }}>
                            {placement.start_date && formatDbDate(placement.start_date, "PP")} -
                            {placement.end_date && formatDbDate(placement.end_date, "PP")}
                          </TableCell>
                          <TableCell sx={{ py: 1, px: 2 }}>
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
                          </TableCell>
                          <TableCell sx={{ py: 1, px: 2 }}>
                            <Button variant="ghost" size="sm" disabled title="Placement details coming soon" aria-label="View placement (coming soon)">View</Button>
                          </TableCell>
                        </Box>
                      ))}
                    </tbody>
                  </Box>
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
              <CardTitle>MOUs &amp; Partnership Agreements</CardTitle>
              <CardDescription>Manage memoranda of understanding</CardDescription>
            </CardHeader>
            <CardContent>
              <Box sx={{ textAlign: 'center', py: 4, color: 'text.secondary' }}>
                <DescriptionIcon sx={{ height: 48, width: 48, mx: 'auto', mb: 1, opacity: 0.5 }} />
                <Box component="p">MOU management coming soon</Box>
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
                <Box component="p">Feedback tracking coming soon</Box>
              </Box>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
      <AddPartnerDialog open={addPartnerOpen} onOpenChange={setAddPartnerOpen} />
    </Box>
  );
}
