import { useState, useEffect, useCallback } from "react";
import CircularProgress from "@mui/material/CircularProgress";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { getUser as getCurrentUser } from "@/lib/auth/authService";
import {
  loadCountryPresets as apiLoadCountryPresets,
  getCountryPresetDetails,
  initializeOrganization,
} from "@/lib/api/org-basics";
import { useToast } from "@/hooks/useToast";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import type { OnboardingStepProps } from "@/types/onboarding";
import { TIMEZONES } from "@/lib/constants/timezones";
import { LOCALES } from "@/lib/constants/locales";
import { Box } from "@mui/material";
import { prodConsole } from "@/lib/production-logger";

const orgBasicsSchema = z.object({
  // Basic info
  orgName: z
    .string()
    .min(2, "Organization name must be at least 2 characters")
    .max(100),
  slug: z
    .string()
    .min(3, "Slug must be at least 3 characters")
    .regex(/^[a-z0-9-]+$/, "Slug can only contain lowercase letters, numbers, and hyphens"),
  countryPresetId: z.string().min(1, "Please select a country"),
  currency: z.string().min(3, "Please select a currency"),
  timezone: z.string().min(1, "Please select a timezone"),
  locale: z.string().min(1, "Please select a language"),

  // Contact details
  address: z.string().optional(),
  city: z.string().optional(),
  postalCode: z.string().optional(),
  phone: z
    .string()
    .optional()
    .refine(
      (val) => !val || /^\+?[1-9]\d{1,14}$/.test(val.replace(/[\s\-()]/g, "")),
      "Please enter a valid phone number (E.164 format recommended, e.g. +254722123456)"
    ),
  email: z
    .string()
    .email("Please enter a valid email address")
    .optional()
    .or(z.literal("")),
  website: z
    .string()
    .url("Please enter a valid URL (e.g. https://example.com)")
    .optional()
    .or(z.literal("")),

  // School characteristics
  curriculum: z.string().optional(),
  boardingType: z.enum(["day", "boarding", "mixed"]).optional(),
  gender: z.enum(["co-ed", "boys", "girls"]).optional(),
  capacity: z
    .number()
    .int("Capacity must be a whole number")
    .positive("Capacity must be greater than 0")
    .max(50000, "Capacity seems unusually high, please verify")
    .optional()
    .or(z.literal(0).transform(() => undefined)),

  // Optional additional fields
  principalName: z.string().optional(),
  establishedYear: z
    .number()
    .int("Year must be a whole number")
    .min(1800, "Year seems too old")
    .max(new Date().getFullYear(), "Year cannot be in the future")
    .optional()
    .or(z.literal(0).transform(() => undefined)),
});

type OrgBasicsForm = z.infer<typeof orgBasicsSchema>;

interface CountryPreset {
  id: string;
  name: string;
}

export function OrgBasicsStep({ _onNext }: OnboardingStepProps) {
  const [countryPresets, setCountryPresets] = useState<CountryPreset[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const { toast } = useToast();

  const {
    register,
    handleSubmit,
    setValue,
    watch,
    formState: { errors },
  } = useForm<OrgBasicsForm>({
    resolver: zodResolver(orgBasicsSchema),
    defaultValues: {
      countryPresetId: "",
      locale: "en-US",
      timezone: Intl.DateTimeFormat().resolvedOptions().timeZone,
    },
    mode: "onTouched", // Validate on blur for touched fields, always validate on submit
  });

  // Handler for when form validation fails - MUST be synchronous for react-hook-form
  const onInvalid = (formErrors: typeof errors) => {
    // Log all validation errors (synchronous version)
    const errorMessages = Object.entries(formErrors).reduce((acc, [key, value]) => {
      acc[key] = (value as { message?: string })?.message || 'Unknown error';
      return acc;
    }, {} as Record<string, string>);
    
    // Use console.warn directly for immediate feedback (prodConsole requires async import)
    prodConsole.warn("[OrgBasicsStep] Form validation failed:", errorMessages);
    
    // Get first error message for toast
    const firstError = Object.values(formErrors)[0];
    let errorMessage = "Please fill in all required fields correctly.";
    
    if (firstError && "message" in firstError) {
      errorMessage = (firstError as { message: string }).message || errorMessage;
    }
    
    // List which fields have errors
    const fieldNames = Object.keys(formErrors).join(", ");

    toast({
      title: "Validation Error",
      description: `${errorMessage} (Fields: ${fieldNames})`,
      variant: "destructive",
    });
  };

  const selectedCountry = watch("countryPresetId") ?? "";

  const loadData = useCallback(async () => {
    try {
      // Use API call instead of direct Supabase
      const presets = await apiLoadCountryPresets();
      setCountryPresets(presets);
    } catch (error) {
      const { prodConsole } = await import("@/lib/production-logger");
      prodConsole.error("Failed to load country presets:", error);
      toast({
        title: "Error",
        description: "Failed to load country presets",
        variant: "destructive",
      });
    } finally {
      setIsLoading(false);
    }
  }, [toast]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  // Auto-load timezone and locale when country is selected
  useEffect(() => {
    if (!selectedCountry) return;

    const loadCountryDetails = async () => {
      try {
        const countryPreset = await getCountryPresetDetails(selectedCountry);

        if (!countryPreset) {
          const { prodConsole } = await import("@/lib/production-logger");
          prodConsole.warn("Country preset not found for ID:", selectedCountry);
          return;
        }

        // Auto-set timezone if available
        if (countryPreset.timezone) {
          setValue("timezone", countryPreset.timezone, {
            shouldValidate: false,
          });
        }

        // Auto-set currency if available
        if (countryPreset.currency) {
          setValue("currency", countryPreset.currency, {
            shouldValidate: false,
          });
        }
      } catch (error) {
        const { prodConsole } = await import("@/lib/production-logger");
        prodConsole.error("Error loading country details:", error);
      }
    };

    loadCountryDetails();
  }, [selectedCountry, setValue]);

  // Auto-generate slug from org name
  useEffect(() => {
    const subscription = watch((value, { name }) => {
      if (name === "orgName" && value.orgName) {
        // Simple slug generation: lowercase, replace non-alphanumeric with hyphen
        const slug = value.orgName
          .toLowerCase()
          .trim()
          .replace(/[^a-z0-9]+/g, "-")
          .replace(/^-+|-+$/g, ""); // Remove leading/trailing hyphens
        setValue("slug", slug, { shouldValidate: false }); // Don't validate while typing
      }
    });
    return () => subscription.unsubscribe();
  }, [watch, setValue]);

  const onSubmit = async (data: OrgBasicsForm) => {
    const { prodConsole } = await import("@/lib/production-logger");
    prodConsole.info("onSubmit called with data:", data);
    setIsSaving(true);
    try {
      const user = await getCurrentUser();
      if (!user) {
        toast({
          title: "Authentication Required",
          description: "Please log in to save organization details.",
          variant: "destructive",
        });
        setIsSaving(false);
        return;
      }

      // Determine if this is a group/network signup
      interface UserMetadata {
        setup_type?: string;
        full_name?: string;
        [key: string]: unknown;
      }
      const setupType = (user.user_metadata as UserMetadata)?.setup_type;
      const isGroupSignup = setupType === "group";

      const payload = {
        setupType: isGroupSignup ? 'group' : 'standalone' as 'group' | 'standalone',
        orgName: data.orgName,
        slug: data.slug,
        countryPresetId: data.countryPresetId,
        currency: data.currency,
        timezone: data.timezone,
        locale: data.locale,
        address: data.address,
        city: data.city,
        postalCode: data.postalCode,
        phone: data.phone,
        email: data.email,
        website: data.website,
        principalName: data.principalName,
        establishedYear: data.establishedYear,
        curriculum: data.curriculum,
        boardingType: data.boardingType,
        gender: data.gender,
        capacity: data.capacity,
      };

       // @ts-expect-error - setupType mismatch string literal 'group' vs 'standalone' | 'group' if inference fails
      await initializeOrganization({
        ...payload,
        setupType: isGroupSignup ? 'group' : 'standalone'
      });

      toast({
        title: "Success",
        description: "Organization basics saved successfully",
      });

      // Refresh to load new tenant context
      window.location.reload();
      
    } catch (error) {
      prodConsole.error("Failed to save org basics:", error);
      const errorMessage = error instanceof Error ? error.message : "Failed to save organization basics";
      toast({
        title: "Error",
        description: errorMessage,
        variant: "destructive",
      });
    } finally {
      setIsSaving(false);
    }
  };

  if (isLoading) {
    return (
      <Card sx={{ maxWidth: '2xl', mx: 'auto' }}>
        <CardContent sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', py: 6 }}>
          <CircularProgress sx={{ height: 32, width: 32, animation: 'spin 1s linear infinite', color: 'primary.main' }} />
        </CardContent>
      </Card>
    );
  }

  return (
    <Card sx={{ maxWidth: '2xl', mx: 'auto' }}>
      <CardHeader>
        <CardTitle>Organization Basics</CardTitle>
        <CardDescription>
          Set up your organization's fundamental information
        </CardDescription>
      </CardHeader>
      <CardContent>
        <Box component="form" onSubmit={handleSubmit(onSubmit, onInvalid)} sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
            <Label htmlFor="orgName">Organization Name *</Label>
            <Input
              id="orgName"
              {...register("orgName")}
              placeholder="e.g., Springfield High School"
              aria-invalid={!!errors.orgName}
              aria-describedby={errors.orgName ? "orgName-error" : undefined}
            />
            {errors.orgName && (
              <Box component="p" id="orgName-error" sx={{ fontSize: '0.875rem', color: 'error.main' }}>
                {errors.orgName.message}
              </Box>
            )}
          </Box>

          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
            <Label htmlFor="slug">School URL (Slug) *</Label>
            <Box sx={{ display: 'flex', alignItems: 'center' }}>
              <Box component="span" sx={{ fontSize: '0.875rem', color: 'text.secondary', mr: 0.5 }}>brightpath.africa/</Box>
              <Input
                id="slug"
                {...register("slug")}
                placeholder="school-name"
                sx={{ fontFamily: 'monospace', fontSize: '0.875rem' }}
                aria-invalid={!!errors.slug}
              />
            </Box>
            {errors.slug && (
              <Box component="p" sx={{ fontSize: '0.875rem', color: 'error.main' }}>{errors.slug.message}</Box>
            )}
            <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary' }}>
              This will be your unique address on BrightPath
            </Box>
          </Box>

          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
            <Label htmlFor="countryPresetId">Country *</Label>
            <Select
              value={selectedCountry || ""}
              onValueChange={(value: string) => {
                setValue("countryPresetId", value);
              }}
              disabled={isLoading || countryPresets.length === 0}
            >
              <SelectTrigger
                id="countryPresetId"
                aria-invalid={!!errors.countryPresetId}
              >
                <SelectValue
                  placeholder={
                    isLoading ? "Loading countries..." : "Select your country"
                  }
                />
              </SelectTrigger>
              <SelectContent>
                {countryPresets.length === 0 ? (
                  <Box sx={{ px: 1, py: 0.75, fontSize: '0.875rem', color: 'text.secondary' }}>
                    No countries available
                  </Box>
                ) : (
                  countryPresets.map((preset) => (
                    <SelectItem key={preset.id} value={preset.id}>
                      {preset.name}
                    </SelectItem>
                  ))
                )}
              </SelectContent>
            </Select>
            {errors.countryPresetId && (
              <Box component="p" sx={{ fontSize: '0.875rem', color: 'error.main' }}>
                {errors.countryPresetId.message}
              </Box>
            )}
            <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>
              Sets currency, education system, and format defaults
            </Box>
          </Box>

          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
            <Label htmlFor="currency">Currency *</Label>
            <Select
              value={watch("currency") || ""}
              onValueChange={(value) => setValue("currency", value)}
            >
              <SelectTrigger id="currency">
                <SelectValue placeholder="Select currency" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="KES">KES - Kenyan Shilling</SelectItem>
                <SelectItem value="UGX">UGX - Ugandan Shilling</SelectItem>
                <SelectItem value="TZS">TZS - Tanzanian Shilling</SelectItem>
                <SelectItem value="RWF">RWF - Rwandan Franc</SelectItem>
                <SelectItem value="NGN">NGN - Nigerian Naira</SelectItem>
                <SelectItem value="ZAR">ZAR - South African Rand</SelectItem>
                <SelectItem value="EGP">EGP - Egyptian Pound</SelectItem>
                <SelectItem value="GHS">GHS - Ghanaian Cedi</SelectItem>
              </SelectContent>
            </Select>
            {errors.currency && (
              <Box component="p" sx={{ fontSize: '0.875rem', color: 'error.main' }}>{errors.currency.message}</Box>
            )}
          </Box>

          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
            <Label htmlFor="timezone">Timezone *</Label>
            <Select
              value={watch("timezone") ?? undefined}
              onValueChange={(value: string) => {
                setValue("timezone", value);
              }}
            >
              <SelectTrigger id="timezone">
                <SelectValue placeholder="Select timezone" />
              </SelectTrigger>
              <SelectContent>
                {TIMEZONES.map((tz) => (
                  <SelectItem key={tz.value} value={tz.value}>
                    {tz.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>
              Auto-detected from your device
            </Box>
          </Box>

          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
            <Label htmlFor="locale">Language / Locale *</Label>
            <Select
              value={watch("locale") ?? undefined}
              onValueChange={(value: string) => {
                setValue("locale", value);
              }}
            >
              <SelectTrigger id="locale">
                <SelectValue placeholder="Select language" />
              </SelectTrigger>
              <SelectContent>
                {LOCALES.map((locale) => (
                  <SelectItem key={locale.value} value={locale.value}>
                    {locale.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </Box>

          {/* Contact Details Section */}
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2, pt: 2, borderTop: 1, borderColor: 'divider' }}>
            <Box component="h3" sx={{ fontSize: '1.125rem', fontWeight: 600 }}>Contact Information</Box>

            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
              <Label htmlFor="address">Physical Address</Label>
              {/* TODO: focus-visible:ring-* / placeholder:text-muted-foreground require CSS pseudo-selectors — add to global styles or use a MUI TextField */}
              <Box
                component="textarea"
                id="address"
                {...register("address")}
                sx={{ display: 'flex', minHeight: '80px', width: '100%', borderRadius: 1, border: '1px solid', borderColor: 'divider', bgcolor: 'background.default', px: 1.5, py: 1, fontSize: '0.875rem', fontFamily: 'inherit', resize: 'vertical', '&:focus': { outline: 'none', borderColor: 'primary.main', boxShadow: '0 0 0 2px rgba(0,0,0,0.1)' }, '&:disabled': { cursor: 'not-allowed', opacity: 0.5 } }}
                placeholder="e.g., 123 Uhuru Highway, Westlands"
                rows={3}
              />
              {errors.address && (
                <Box component="p" sx={{ fontSize: '0.875rem', color: 'error.main' }}>{errors.address.message}</Box>
              )}
            </Box>

            <Box sx={{ display: 'grid', gridTemplateColumns: { md: 'repeat(2, 1fr)' }, gap: 2 }}>
              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                <Label htmlFor="city">City / Town</Label>
                <Input
                  id="city"
                  {...register("city")}
                  placeholder="e.g., Nairobi"
                />
                {errors.city && (
                  <Box component="p" sx={{ fontSize: '0.875rem', color: 'error.main' }}>{errors.city.message}</Box>
                )}
              </Box>

              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                <Label htmlFor="postalCode">Postal Code</Label>
                <Input
                  id="postalCode"
                  {...register("postalCode")}
                  placeholder="e.g., 00100"
                />
                {errors.postalCode && (
                  <Box component="p" sx={{ fontSize: '0.875rem', color: 'error.main' }}>{errors.postalCode.message}</Box>
                )}
              </Box>
            </Box>

            <Box sx={{ display: 'grid', gridTemplateColumns: { md: 'repeat(2, 1fr)' }, gap: 2 }}>
              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                <Label htmlFor="phone">Phone Number</Label>
                <Input
                  id="phone"
                  {...register("phone")}
                  type="tel"
                  placeholder="+254722123456"
                />
                {errors.phone && (
                  <Box component="p" sx={{ fontSize: '0.875rem', color: 'error.main' }}>{errors.phone.message}</Box>
                )}
                <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary' }}>
                  Include country code (e.g., +254 for Kenya)
                </Box>
              </Box>

              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                <Label htmlFor="email">School Email</Label>
                <Input
                  id="email"
                  {...register("email")}
                  type="email"
                  placeholder="info@school.edu"
                />
                {errors.email && (
                  <Box component="p" sx={{ fontSize: '0.875rem', color: 'error.main' }}>{errors.email.message}</Box>
                )}
              </Box>
            </Box>

            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
              <Label htmlFor="website">Website</Label>
              <Input
                id="website"
                {...register("website")}
                type="url"
                placeholder="https://www.school.edu"
              />
              {errors.website && (
                <Box component="p" sx={{ fontSize: '0.875rem', color: 'error.main' }}>{errors.website.message}</Box>
              )}
            </Box>
          </Box>

          {/* School Characteristics Section */}
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2, pt: 2, borderTop: 1, borderColor: 'divider' }}>
            <Box component="h3" sx={{ fontSize: '1.125rem', fontWeight: 600 }}>School Characteristics</Box>

            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
              <Label htmlFor="curriculum">Curriculum</Label>
              <Select
                value={watch("curriculum") ?? ""}
                onValueChange={(value: string) => {
                  setValue("curriculum", value);
                }}
              >
                <SelectTrigger id="curriculum">
                  <SelectValue placeholder="Select curriculum (optional)" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="kcse">KCSE (Kenya Certificate of Secondary Education)</SelectItem>
                  <SelectItem value="kcpe">KCPE (Kenya Certificate of Primary Education)</SelectItem>
                  <SelectItem value="cbc">CBC (Competency-Based Curriculum)</SelectItem>
                  <SelectItem value="igcse">IGCSE (International General Certificate)</SelectItem>
                  <SelectItem value="ib">IB (International Baccalaureate)</SelectItem>
                  <SelectItem value="cambridge">Cambridge International</SelectItem>
                  <SelectItem value="american">American Curriculum</SelectItem>
                  <SelectItem value="british">British Curriculum</SelectItem>
                  <SelectItem value="french">French Baccalaureate</SelectItem>
                  <SelectItem value="waec">WAEC (West African Examinations Council)</SelectItem>
                  <SelectItem value="neco">NECO (National Examinations Council)</SelectItem>
                  <SelectItem value="zimsec">ZIMSEC (Zimbabwe School Examinations Council)</SelectItem>
                  <SelectItem value="other">Other / Mixed</SelectItem>
                </SelectContent>
              </Select>
              {errors.curriculum && (
                <Box component="p" sx={{ fontSize: '0.875rem', color: 'error.main' }}>{errors.curriculum.message}</Box>
              )}
            </Box>

            <Box sx={{ display: 'grid', gridTemplateColumns: { md: 'repeat(2, 1fr)' }, gap: 2 }}>
              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                <Label htmlFor="boardingType">Boarding Type</Label>
                <Select
                  value={watch("boardingType") ?? ""}
                  onValueChange={(value: "day" | "boarding" | "mixed") => {
                    setValue("boardingType", value);
                  }}
                >
                  <SelectTrigger id="boardingType">
                    <SelectValue placeholder="Select type (optional)" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="day">Day School Only</SelectItem>
                    <SelectItem value="boarding">Boarding School Only</SelectItem>
                    <SelectItem value="mixed">Day & Boarding</SelectItem>
                  </SelectContent>
                </Select>
                {errors.boardingType && (
                  <Box component="p" sx={{ fontSize: '0.875rem', color: 'error.main' }}>{errors.boardingType.message}</Box>
                )}
              </Box>

              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                <Label htmlFor="gender">Gender</Label>
                <Select
                  value={watch("gender") ?? ""}
                  onValueChange={(value: "co-ed" | "boys" | "girls") => {
                    setValue("gender", value);
                  }}
                >
                  <SelectTrigger id="gender">
                    <SelectValue placeholder="Select gender (optional)" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="co-ed">Co-Educational (Mixed)</SelectItem>
                    <SelectItem value="boys">Boys Only</SelectItem>
                    <SelectItem value="girls">Girls Only</SelectItem>
                  </SelectContent>
                </Select>
                {errors.gender && (
                  <Box component="p" sx={{ fontSize: '0.875rem', color: 'error.main' }}>{errors.gender.message}</Box>
                )}
              </Box>
            </Box>

            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
              <Label htmlFor="capacity">Student Capacity</Label>
              <Input
                id="capacity"
                {...register("capacity", {
                  setValueAs: (v) => (v === "" || v === null ? undefined : Number(v)),
                })}
                type="number"
                min="0"
                max="50000"
                placeholder="e.g., 1500"
              />
              {errors.capacity && (
                <Box component="p" sx={{ fontSize: '0.875rem', color: 'error.main' }}>{errors.capacity.message}</Box>
              )}
              <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary' }}>
                Maximum number of students the school can accommodate
              </Box>
            </Box>
          </Box>

          {/* Additional Information Section */}
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2, pt: 2, borderTop: 1, borderColor: 'divider' }}>
            <Box component="h3" sx={{ fontSize: '1.125rem', fontWeight: 600 }}>Additional Information</Box>

            <Box sx={{ display: 'grid', gridTemplateColumns: { md: 'repeat(2, 1fr)' }, gap: 2 }}>
              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                <Label htmlFor="principalName">Principal / Head Teacher Name</Label>
                <Input
                  id="principalName"
                  {...register("principalName")}
                  placeholder="e.g., Dr. Jane Smith"
                />
                {errors.principalName && (
                  <Box component="p" sx={{ fontSize: '0.875rem', color: 'error.main' }}>{errors.principalName.message}</Box>
                )}
              </Box>

              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                <Label htmlFor="establishedYear">Year Established</Label>
                <Input
                  id="establishedYear"
                  {...register("establishedYear", {
                    setValueAs: (v) => (v === "" || v === null ? undefined : Number(v)),
                  })}
                  type="number"
                  min="1800"
                  max={new Date().getFullYear()}
                  placeholder="e.g., 1985"
                />
                {errors.establishedYear && (
                  <Box component="p" sx={{ fontSize: '0.875rem', color: 'error.main' }}>{errors.establishedYear.message}</Box>
                )}
              </Box>
            </Box>
          </Box>

          <Box sx={{ display: 'flex', gap: 1, justifyContent: 'flex-end', pt: 2, borderTop: 1, borderColor: 'divider' }}>
            <Button type="submit" disabled={isSaving}>
              {isSaving && <CircularProgress sx={{ mr: 1, height: 16, width: 16, animation: 'spin 1s linear infinite' }} />}
              Continue
            </Button>
          </Box>
        </Box>
      </CardContent>
    </Card>
  );
}
