import { useState, useEffect, useRef } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import { backendApi } from "@/lib/api/backendApi";
import { GROUP_BASE_PRICES, STANDALONE_BASE_PRICES } from "@/lib/pricing/constants";
import Box from "@mui/material/Box";

import { IndexHero } from "./IndexHero";
import { IndexFeatures } from "./IndexFeatures";
import { IndexPricing } from "./IndexPricing";
import { IndexTestimonials } from "./IndexTestimonials";
import { IndexCTA } from "./IndexCTA";

const Index = () => {
  const { user } = useAuth();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [planTemplates, setPlanTemplates] = useState<Array<{
    id: string;
    name: string;
    version?: string;
    status?: string;
    features?: Record<string, unknown>;
    parameters?: Record<string, unknown>;
    pricing?: Record<string, unknown>;
    created_at?: string;
    updated_at?: string;
  }>>([]);
  const [groupPricing, setGroupPricing] = useState<Record<string, number>>({});
  const [pricingLoading, setPricingLoading] = useState(true);
  const [expandedPlan, setExpandedPlan] = useState<string | null>(null);
  const [scrolled, setScrolled] = useState(false);
  const featuresRef = useRef<HTMLDivElement>(null);
  const pricingRef = useRef<HTMLDivElement>(null);
  const [featuresVisible, setFeaturesVisible] = useState(false);
  const [openAccordionValue, setOpenAccordionValue] = useState<string | undefined>("");

  // Smooth scroll behavior
  useEffect(() => {
    document.documentElement.style.scrollBehavior = 'smooth';
    return () => {
      document.documentElement.style.scrollBehavior = 'auto';
    };
  }, []);

  // Handle scroll for navbar shadow
  useEffect(() => {
    const handleScroll = () => {
      setScrolled(window.scrollY > 10);
    };
    window.addEventListener('scroll', handleScroll);
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  // Intersection observer for features animation
  useEffect(() => {
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setFeaturesVisible(true);
        }
      },
      { threshold: 0.1 }
    );

    if (featuresRef.current) {
      observer.observe(featuresRef.current);
    }

    return () => observer.disconnect();
  }, []);

  // Load plan templates (rich features) and group pricing
  // Only load if user is authenticated (plan_templates requires auth)
  useEffect(() => {
    const loadData = async () => {
      try {
        // Check if user is authenticated before querying plan_templates
        // The table has RLS that requires authentication
        const { data: { user }, error: authError } = await supabase.auth.getUser();

        // If auth check fails or user is not authenticated, use fallback pricing
        if (authError || !user) {
          // User not authenticated - use fallback pricing
          // Set group pricing from centralized constants
          const pricingMap: Record<string, number> = {
            free: 0,
            bronze: GROUP_BASE_PRICES.bronze,
            silver: GROUP_BASE_PRICES.silver,
            gold: GROUP_BASE_PRICES.gold,
            platinum: GROUP_BASE_PRICES.platinum,
          };
          setGroupPricing(pricingMap);
          setPricingLoading(false);
          return;
        }

        // Only query plan templates if user is authenticated
        // Use try-catch to handle any permission errors gracefully
        try {
          const { data: templates } = await backendApi.get('/plan-templates', {
            params: { status: 'active' },
          });

          setPlanTemplates(templates || []);
        } catch (queryError: unknown) {
          // If error is permission denied or 403/401, use fallback silently
          const status = (queryError && typeof queryError === 'object' && 'response' in queryError)
            ? (queryError as { response?: { status?: number } }).response?.status
            : undefined;
          if (status === 401 || status === 403) {
            // Silently use fallback - don't log to console to avoid noise
            const pricingMap: Record<string, number> = {
              free: 0,
              bronze: GROUP_BASE_PRICES.bronze,
              silver: GROUP_BASE_PRICES.silver,
              gold: GROUP_BASE_PRICES.gold,
              platinum: GROUP_BASE_PRICES.platinum,
            };
            setGroupPricing(pricingMap);
            setPricingLoading(false);
            return;
          }
          // Silently fallback if query fails for any reason
          const pricingMap: Record<string, number> = {
            free: 0,
            bronze: GROUP_BASE_PRICES.bronze,
            silver: GROUP_BASE_PRICES.silver,
            gold: GROUP_BASE_PRICES.gold,
            platinum: GROUP_BASE_PRICES.platinum,
          };
          setGroupPricing(pricingMap);
          setPricingLoading(false);
          return;
        }

        // Set group pricing from centralized constants
        const pricingMap: Record<string, number> = {
          free: 0,
          bronze: GROUP_BASE_PRICES.bronze,
          silver: GROUP_BASE_PRICES.silver,
          gold: GROUP_BASE_PRICES.gold,
          platinum: GROUP_BASE_PRICES.platinum,
        };
        setGroupPricing(pricingMap);

      } catch {
        // Graceful fallback - use default pricing if anything fails
        // Don't log to console to avoid noise for unauthenticated users
        const pricingMap: Record<string, number> = {
          free: 0,
          bronze: GROUP_BASE_PRICES.bronze,
          silver: GROUP_BASE_PRICES.silver,
          gold: GROUP_BASE_PRICES.gold,
          platinum: GROUP_BASE_PRICES.platinum,
        };
        setGroupPricing(pricingMap);
      } finally {
        setPricingLoading(false);
      }
    };
    loadData();
  }, []);

  // Default plans for unauthenticated users
  const defaultPlans = [
    {
      id: 'free',
      name: 'Free',
      features: {
        students: 'Up to 50 students',
        staff: 'Up to 10 staff',
        attendance: 'Basic attendance tracking',
        invoices: 'Basic invoice creation',
        email: 'Email communication (500/month)',
        storage: '5GB storage',
        analytics: 'Basic analytics',
      },
      pricing: { base_monthly: 0 },
    },
    {
      id: 'basic',
      name: 'Basic',
      features: {
        students: 'Up to 500 students',
        staff: 'Up to 50 staff',
        attendance: 'Full attendance with reports',
        invoices: 'Full invoice management',
        sms: 'SMS communication (500/month)',
        payments: 'M-Pesa/Airtel/MTN integration',
        storage: '20GB storage',
        analytics: 'Attendance & finance reports',
      },
      pricing: { base_monthly: STANDALONE_BASE_PRICES.basic },
    },
    {
      id: 'pro',
      name: 'Pro',
      features: {
        students: 'Up to 2,000 students',
        staff: 'Up to 200 staff',
        attendance: 'Advanced attendance analytics',
        invoices: 'Full financial management',
        sms: 'Unlimited SMS',
        whatsapp: 'WhatsApp integration',
        payments: 'All payment methods',
        storage: '100GB storage',
        analytics: 'Advanced analytics & trends',
        reports: 'Report card generation',
        timetable: 'Timetable management',
        library: 'Library & inventory modules',
      },
      pricing: { base_monthly: STANDALONE_BASE_PRICES.pro },
    },
    {
      id: 'enterprise',
      name: 'Enterprise',
      features: {
        students: 'Unlimited students',
        staff: 'Unlimited staff',
        attendance: 'All attendance features',
        invoices: 'Full financial suite',
        sms: 'Unlimited SMS',
        whatsapp: 'WhatsApp integration',
        payments: 'All payment methods',
        storage: '500GB+ storage',
        analytics: 'Full analytics suite',
        reports: 'Custom report types',
        integrations: 'Custom integrations & APIs',
        support: '24/7 phone support',
        security: 'Advanced security features',
      },
      pricing: { base_monthly: STANDALONE_BASE_PRICES.enterprise },
    },
  ];

  // Use plan templates if available, otherwise use default plans
  const standalonePlans = planTemplates.length > 0
    ? planTemplates.filter(p => !p.name.toLowerCase().includes('custom'))
    : defaultPlans;
  const groupPlans = planTemplates.length > 0
    ? planTemplates.filter(p => !p.name.toLowerCase().includes('custom'))
    : defaultPlans;

  return (
    <Box sx={{ minHeight: '100vh', bgcolor: 'background.default' }}>
      <IndexHero
        scrolled={scrolled}
        mobileMenuOpen={mobileMenuOpen}
        setMobileMenuOpen={setMobileMenuOpen}
      />
      <IndexFeatures
        featuresRef={featuresRef}
        featuresVisible={featuresVisible}
      />
      <IndexPricing
        pricingRef={pricingRef}
        user={user}
        pricingLoading={pricingLoading}
        standalonePlans={standalonePlans}
        groupPlans={groupPlans}
        groupPricing={groupPricing}
        expandedPlan={expandedPlan}
        setExpandedPlan={setExpandedPlan}
        openAccordionValue={openAccordionValue}
        setOpenAccordionValue={setOpenAccordionValue}
      />
      <IndexTestimonials />
      <IndexCTA pricingRef={pricingRef} />
    </Box>
  );
};

export default Index;
