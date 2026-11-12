import { RefObject } from "react";
import { useNavigate } from "react-router-dom";
import CircularProgress from "@mui/material/CircularProgress";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { CustomPlanBuilder } from "@/components/pricing/CustomPlanBuilder";
import { STANDALONE_BASE_PRICES } from "@/lib/pricing/constants";
import { PLAN_CATALOG_CURRENCY } from '@/lib/platform-billing';
import { formatCurrency } from '@/lib/utils';
import { compareExactMoney } from '@/lib/exact-money';
import Box from "@mui/material/Box";
import CheckCircleIcon from "@mui/icons-material/CheckCircle";
import ExpandMoreIcon from "@mui/icons-material/ExpandMore";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/components/ui/collapsible";

const CheckCircle2 = CheckCircleIcon;
const ChevronDown = ExpandMoreIcon;

interface PlanTemplate {
  id: string;
  name: string;
  version?: string;
  status?: string;
  features?: Record<string, unknown>;
  parameters?: Record<string, unknown>;
  pricing?: Record<string, unknown>;
  created_at?: string;
  updated_at?: string;
}

interface IndexPricingProps {
  pricingRef: RefObject<HTMLDivElement>;
  user: unknown;
  pricingLoading: boolean;
  standalonePlans: PlanTemplate[];
  groupPlans: PlanTemplate[];
  groupPricing: Readonly<Record<string, string>>;
  expandedPlan: string | null;
  setExpandedPlan: (plan: string | null) => void;
  openAccordionValue: string | undefined;
  setOpenAccordionValue: (value: string | undefined) => void;
}

const getFeatureDisplay = (featureKey: string, featureValue: unknown) => {
  if (typeof featureValue === 'string') {
    return featureKey.replace(/_/g, ' ').replace(/\b\w/g, (l: string) => l.toUpperCase());
  }
  return featureKey.replace(/_/g, ' ').replace(/\b\w/g, (l: string) => l.toUpperCase());
};

export const IndexPricing = ({
  pricingRef,
  user,
  pricingLoading,
  standalonePlans,
  groupPlans,
  groupPricing,
  expandedPlan,
  setExpandedPlan,
  openAccordionValue,
  setOpenAccordionValue,
}: IndexPricingProps) => {
  const navigate = useNavigate();

  return (
    <Box component="section" ref={pricingRef} sx={{ borderBottom: 1, borderColor: 'divider', py: { lg: 16 } }}>
      <Box sx={{ maxWidth: 'lg', mx: 'auto', px: { xs: 2, sm: 3 } }}>
        <Box sx={{ mb: { xs: 6, md: 8 }, maxWidth: '48rem', mx: 'auto', textAlign: 'center' }}>
          <Box component="h2" sx={{ mb: { sm: 2 }, fontSize: { md: '2.25rem', lg: '3rem' }, fontWeight: 700, letterSpacing: '-0.025em' }}>
            Pricing
          </Box>
          <Box component="p" sx={{ fontSize: { md: '1.25rem' }, color: 'text.secondary', px: 2 }}>
            {user
              ? "Affordable, competitive pricing that scales with your school"
              : "Simple, transparent pricing that scales with your school"}
          </Box>
        </Box>

        <Box sx={{ maxWidth: '72rem', mx: 'auto' }}>
          {pricingLoading ? (
            <Box sx={{ display: 'flex', justifyContent: 'center', py: 6 }}>
              <CircularProgress size={32} />
            </Box>
          ) : (
            <Accordion
              type="single"
              collapsible
              sx={{ width: '100%', display: 'flex', flexDirection: 'column', gap: 2 }}
              value={openAccordionValue}
              onValueChange={(value) => setOpenAccordionValue(Array.isArray(value) ? value[0] : value)}
            >
              {/* Standalone Plans */}
              <AccordionItem value="standalone" sx={{ border: 1, borderColor: 'divider', borderRadius: 2, bgcolor: 'background.paper' }}>
                <AccordionTrigger sx={{ px: 3 }} aria-label="Standalone School Plans - Perfect for individual schools">
                  <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', width: '100%', pr: 2 }}>
                    <Box sx={{ textAlign: 'left' }}>
                      <Box component="h3" sx={{ fontSize: '1.25rem', fontWeight: 600 }}>Standalone School Plans</Box>
                      <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary', mt: 0.5 }}>
                        Perfect for individual schools
                      </Box>
                    </Box>
                  </Box>
                </AccordionTrigger>
                <AccordionContent sx={{ px: 3, pb: 3 }}>
                  <Box sx={{ display: 'grid', gap: 2, mt: 2, gridTemplateColumns: { lg: 'repeat(3, 1fr)' } }}>
                    {standalonePlans.map((plan, _idx) => {
                      const standalonePrices: Readonly<Partial<Record<string, string>>> = STANDALONE_BASE_PRICES;
                      const standalonePrice = standalonePrices[plan.name.toLowerCase()] ?? "0.00";
                      const hasStandalonePrice = compareExactMoney(standalonePrice, "0.00") === 1;
                      return (
                        <Card key={plan.id} sx={{ p: 3, height: '400px', display: 'flex', flexDirection: 'column', transition: 'all 150ms', '&:hover': { boxShadow: 3 } }}>
                          <Box sx={{  flexShrink: 0 ,  mb: 1.5  }}>
                            <Box component="h4" sx={{ fontSize: '1.125rem', fontWeight: 600, mb: 1 }}>{plan.name}</Box>
                            <Box sx={{ display: 'flex', alignItems: 'baseline', gap: 0.5 }}>
                              <Box component="span" sx={{ fontSize: '1.875rem', fontWeight: 700 }}>
                                {hasStandalonePrice ? formatCurrency(standalonePrice, PLAN_CATALOG_CURRENCY) : "Free"}
                              </Box>
                              {hasStandalonePrice && (
                                <Box component="span" sx={{ color: 'text.secondary', fontSize: '0.875rem' }}>/month</Box>
                              )}
                            </Box>
                          </Box>
                          <Box sx={{ flex: 1, overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: 1, pr: 1, minHeight: 0 }}>
                            {Object.entries(plan.features || {}).slice(0, 4).map(([key, value]) => (
                              <Box key={key} sx={{ display: 'flex', alignItems: 'flex-start', gap: 1 }}>
                                <CheckCircle2 sx={{ height: 16, width: 16, flexShrink: 0, mt: 0.25, color: 'success.main' }} />
                                <Box component="span" sx={{ fontSize: '0.875rem' }}>{getFeatureDisplay(key, value)}</Box>
                              </Box>
                            ))}
                            {Object.keys(plan.features || {}).length > 4 && (
                              <Collapsible
                                open={expandedPlan === `standalone-${plan.id}`}
                                onOpenChange={(open) => setExpandedPlan(open ? `standalone-${plan.id}` : null)}
                              >
                                <CollapsibleContent sx={{ display: 'flex', flexDirection: 'column', gap: 1, mt: 1 }}>
                                  {Object.entries(plan.features || {}).slice(4).map(([key, value]) => (
                                    <Box key={key} sx={{ display: 'flex', alignItems: 'flex-start', gap: 1 }}>
                                      <CheckCircle2 sx={{ height: 16, width: 16, flexShrink: 0, mt: 0.25, color: 'success.main' }} />
                                      <Box component="span" sx={{ fontSize: '0.875rem' }}>{getFeatureDisplay(key, value)}</Box>
                                    </Box>
                                  ))}
                                </CollapsibleContent>
                                <CollapsibleTrigger sx={{ display: 'flex', alignItems: 'center', gap: 0.5, fontSize: '0.75rem', color: 'primary.main', width: '100%', mt: 1, '&:hover': { textDecoration: 'underline' } }}>
                                  {expandedPlan === `standalone-${plan.id}` ? (
                                    <>
                                      <ChevronDown sx={{ height: 12, width: 12, transform: 'rotate(180deg)' }} />
                                      Show less
                                    </>
                                  ) : (
                                    <>
                                      <ChevronDown sx={{ height: 12, width: 12 }} />
                                      +{Object.keys(plan.features || {}).length - 4} more
                                    </>
                                  )}
                                </CollapsibleTrigger>
                              </Collapsible>
                            )}
                          </Box>
                          <Button
                            sx={{ width: '100%', mt: 1.5, flexShrink: 0 }}
                            onClick={() => { void navigate("/school-admin/signup"); /* void: router navigation does not reject unhandled */ }}
                          >
                            {hasStandalonePrice ? "Get Started" : "Start Free"}
                          </Button>
                        </Card>
                      );
                    })}
                  </Box>
                </AccordionContent>
              </AccordionItem>

              {/* Group/Organization Plans */}
              <AccordionItem value="group" sx={{ border: 1, borderColor: 'divider', borderRadius: 2, bgcolor: 'background.paper' }}>
                <AccordionTrigger sx={{ px: 3 }} aria-label="Group & Network Plans - For school groups, networks, and multi-tenant organizations">
                  <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', width: '100%', pr: 2 }}>
                    <Box sx={{ textAlign: 'left' }}>
                      <Box component="h3" sx={{ fontSize: '1.25rem', fontWeight: 600 }}>Group &amp; Network Plans</Box>
                      <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary', mt: 0.5 }}>
                        For school groups, networks, and multi-tenant organizations
                      </Box>
                    </Box>
                  </Box>
                </AccordionTrigger>
                <AccordionContent sx={{ px: 3, pb: 3 }}>
                  <Box sx={{ mb: 1.5, px: 1, py: 1, borderRadius: '6px', fontSize: '0.875rem', color: 'text.secondary', bgcolor: 'action.hover' }}>
                    <strong>Group pricing shown.</strong> Volume discounts available for multiple schools. Contact sales for custom quotes.
                  </Box>
                  <Box sx={{ display: 'grid', gap: 2, mt: 2, gridTemplateColumns: { lg: 'repeat(3, 1fr)' } }}>
                    {groupPlans.map((plan, _idx) => {
                      const planKey = plan.name.toLowerCase();
                      const groupPrice = groupPricing[planKey] ?? "0.00";
                      const hasGroupPrice = compareExactMoney(groupPrice, "0.00") === 1;
                      return (
                        <Card key={`group-${plan.id}`} sx={{ p: 3, height: '400px', display: 'flex', flexDirection: 'column', transition: 'all 150ms', '&:hover': { boxShadow: 3 } }}>
                          <Box sx={{  flexShrink: 0 ,  mb: 1.5  }}>
                            <Box component="h4" sx={{ fontSize: '1.125rem', fontWeight: 600, mb: 1 }}>{plan.name}</Box>
                            <Box sx={{ display: 'flex', alignItems: 'baseline', gap: 0.5 }}>
                              <Box component="span" sx={{ fontSize: '1.875rem', fontWeight: 700 }}>
                                {hasGroupPrice ? formatCurrency(groupPrice, PLAN_CATALOG_CURRENCY) : "Contact Sales"}
                              </Box>
                              {hasGroupPrice && (
                                <Box component="span" sx={{ color: 'text.secondary', fontSize: '0.875rem' }}>/month</Box>
                              )}
                            </Box>
                          </Box>
                          <Box sx={{ flex: 1, overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: 1, pr: 1, minHeight: 0 }}>
                            {Object.entries(plan.features || {}).slice(0, 4).map(([key, value]) => (
                              <Box key={key} sx={{ display: 'flex', alignItems: 'flex-start', gap: 1 }}>
                                <CheckCircle2 sx={{ height: 16, width: 16, flexShrink: 0, mt: 0.25, color: 'success.main' }} />
                                <Box component="span" sx={{ fontSize: '0.875rem' }}>{getFeatureDisplay(key, value)}</Box>
                              </Box>
                            ))}
                            {Object.keys(plan.features || {}).length > 4 && (
                              <Collapsible
                                open={expandedPlan === `group-${plan.id}`}
                                onOpenChange={(open) => setExpandedPlan(open ? `group-${plan.id}` : null)}
                              >
                                <CollapsibleContent sx={{ display: 'flex', flexDirection: 'column', gap: 1, mt: 1 }}>
                                  {Object.entries(plan.features || {}).slice(4).map(([key, value]) => (
                                    <Box key={key} sx={{ display: 'flex', alignItems: 'flex-start', gap: 1 }}>
                                      <CheckCircle2 sx={{ height: 16, width: 16, flexShrink: 0, mt: 0.25, color: 'success.main' }} />
                                      <Box component="span" sx={{ fontSize: '0.875rem' }}>{getFeatureDisplay(key, value)}</Box>
                                    </Box>
                                  ))}
                                </CollapsibleContent>
                                <CollapsibleTrigger sx={{ display: 'flex', alignItems: 'center', gap: 0.5, fontSize: '0.75rem', color: 'primary.main', width: '100%', mt: 1, '&:hover': { textDecoration: 'underline' } }}>
                                  {expandedPlan === `group-${plan.id}` ? (
                                    <>
                                      <ChevronDown sx={{ height: 12, width: 12, transform: 'rotate(180deg)' }} />
                                      Show less
                                    </>
                                  ) : (
                                    <>
                                      <ChevronDown sx={{ height: 12, width: 12 }} />
                                      +{Object.keys(plan.features || {}).length - 4} more
                                    </>
                                  )}
                                </CollapsibleTrigger>
                              </Collapsible>
                            )}
                          </Box>
                          <Button
                            sx={{ width: '100%', mt: 1.5, flexShrink: 0 }}
                            onClick={() => { void navigate("/school-admin/signup"); /* void: router navigation does not reject unhandled */ }}
                          >
                            {hasGroupPrice ? "Get Started" : "Contact Sales"}
                          </Button>
                        </Card>
                      );
                    })}
                  </Box>
                </AccordionContent>
              </AccordionItem>

              {/* Custom Plans */}
              <AccordionItem value="custom" sx={{ border: 1, borderColor: 'divider', borderRadius: 2, bgcolor: 'background.paper' }}>
                <AccordionTrigger sx={{ px: 3 }} aria-label="Enterprise & Custom Plans - Build your own plan with the features you need">
                  <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', width: '100%', pr: 2 }}>
                    <Box sx={{ textAlign: 'left' }}>
                      <Box component="h3" sx={{ fontSize: '1.25rem', fontWeight: 600 }}>Enterprise &amp; Custom Plans</Box>
                      <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary', mt: 0.5 }}>
                        Build your own plan with the features you need
                      </Box>
                    </Box>
                  </Box>
                </AccordionTrigger>
                <AccordionContent sx={{ px: 3, pb: 3 }}>
                  <CustomPlanBuilder />
                </AccordionContent>
              </AccordionItem>
            </Accordion>
          )}
        </Box>
      </Box>
    </Box>
  );
};
