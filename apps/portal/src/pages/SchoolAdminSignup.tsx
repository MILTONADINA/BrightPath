import ApartmentIcon from "@mui/icons-material/Apartment";
import BusinessIcon from "@mui/icons-material/Business";
import SchoolIcon from "@mui/icons-material/School";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";
import { CleanupTestUsers } from "@/components/admin/CleanupTestUsers";
import { FcGoogle } from "react-icons/fc";
import { FaMicrosoft, FaFacebook, FaXTwitter } from "react-icons/fa6";
import Box from "@mui/material/Box";
import { useSchoolAdminSignup } from "./hooks/useSchoolAdminSignup";
import { SchoolAdminSignupPersonalInfo } from "./SchoolAdminSignupPersonalInfo";
import { SchoolAdminSignupSchoolInfo } from "./SchoolAdminSignupSchoolInfo";
import { SchoolAdminSignupConfirmation } from "./SchoolAdminSignupConfirmation";

function SchoolAdminSignup() {
  const {
    setupType,
    setSetupType,
    formData,
    setFormData,
    isLoading,
    errors,
    handleSocialSignup,
    handleSignup,
    navigate,
  } = useSchoolAdminSignup();

  return (
    <Box sx={{ p: { sm: 3, xs: 2 }, display: 'flex', minHeight: '100vh', alignItems: 'center', justifyContent: 'center' }}>
      <Box sx={{ top: { sm: 16 }, right: { sm: 16 } ,  position: 'absolute', top: 1, right: 1 }}>
        {import.meta.env.DEV && <CleanupTestUsers />}
      </Box>
      <Card sx={{ width: '100%', maxWidth: 'md', boxShadow: 3 }}>
        <CardHeader sx={{ display: { sm: 'flex' }, flexDirection: { sm: 'column' }, gap: { sm: 1.5 }, textAlign: 'center', px: { sm: 3 }, pt: { sm: 4 } }}>
          <Box sx={{ mb: { sm: 2 } ,  display: 'flex', justifyContent: 'center', mb: 1.5 }}>
            <SchoolIcon sx={{ height: { sm: 48 }, width: { sm: 48 }, color: 'primary.main' }} />
          </Box>
          <CardTitle sx={{ fontSize: { sm: '1.5rem' }, fontWeight: 700 }}>
            Setup Your School
          </CardTitle>
          <CardDescription sx={{ fontSize: { sm: '1rem' } }}>
            Create your school administrator account to get started
          </CardDescription>
        </CardHeader>
        <CardContent sx={{ px: { sm: 3 }, pb: { sm: 4 } }}>
          {!setupType ? (
            <Box sx={{ display: { sm: 'flex' }, flexDirection: { sm: 'column' }, gap: { sm: 2.5 } ,  display: 'flex', flexDirection: 'column', gap: 2 }}>
              <Box component="p" sx={{ fontSize: { sm: '1rem' }, color: 'text.secondary', textAlign: 'center', mb: { sm: 3 } }}>
                Choose how you want to set up your account
              </Box>

              <Box sx={{ gap: { sm: 2 } ,  display: 'grid', gap: 1.5 }}>
                <Card
                  onClick={() => setSetupType("standalone")}
                >
                  <CardContent sx={{ p: { sm: 3 } }}>
                    <Box sx={{ gap: { sm: 2 }, display: 'flex', alignItems: 'flex-start', gap: 1.5 }}>
                      <Box sx={{ p: { sm: 1.5, xs: 1 }, borderRadius: '8px', flexShrink: 0, bgcolor: 'primary.light' }}>
                        <ApartmentIcon sx={{ height: { sm: 24 }, width: { sm: 24 }, color: 'primary.main' }} />
                      </Box>
                      <Box sx={{ flex: 1, minWidth: 0 }}>
                        <Box component="h3" sx={{ fontWeight: 600, fontSize: { sm: '1.125rem' }, mb: { sm: 1 } }}>
                          Standalone School
                        </Box>
                        <Box component="p" sx={{ fontSize: { sm: '0.875rem' }, color: 'text.secondary' }}>
                          Perfect for individual schools. Set up and manage a
                          single school with full administrative control.
                        </Box>
                      </Box>
                    </Box>
                  </CardContent>
                </Card>

                <Card
                  onClick={() => setSetupType("group")}
                >
                  <CardContent sx={{ p: { sm: 3 } }}>
                    <Box sx={{ gap: { sm: 2 }, display: 'flex', alignItems: 'flex-start', gap: 1.5 }}>
                      <Box sx={{ p: { sm: 1.5, xs: 1 }, borderRadius: '8px', flexShrink: 0, bgcolor: 'primary.light' }}>
                        <BusinessIcon sx={{ height: { sm: 24 }, width: { sm: 24 }, color: 'primary.main' }} />
                      </Box>
                      <Box sx={{ flex: 1, minWidth: 0 }}>
                        <Box component="h3" sx={{ fontWeight: 600, fontSize: { sm: '1.125rem' }, mb: { sm: 1 } }}>
                          Group of Schools
                        </Box>
                        <Box component="p" sx={{ fontSize: { sm: '0.875rem' }, color: 'text.secondary' }}>
                          Ideal for managing multiple schools under one
                          organization with centralized oversight and reporting.
                        </Box>
                      </Box>
                    </Box>
                  </CardContent>
                </Card>
              </Box>

              <Box sx={{ mt: { sm: 3 } ,  mt: 2, textAlign: 'center' }}>
                <Button
                  type="button"
                  variant="link"
                  sx={{ fontSize: { sm: '1rem' }, minHeight: '44px' }}
                  onClick={() => navigate("/auth")}
                >
                  Already have an account? Sign in
                </Button>
              </Box>
            </Box>
          ) : (
            <>
              <Box sx={{ flexDirection: { sm: 'row' }, alignItems: { sm: 'center' } ,  mb: 2, display: 'flex', flexDirection: 'column', alignItems: 'flex-start', justifyContent: 'space-between', gap: 1 }}>
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() => setSetupType(null)}
                  sx={{ minHeight: '44px' }}
                >
                  ← Change Setup Type
                </Button>
                <Box component="span" sx={{ fontSize: { sm: '0.875rem' }, color: 'text.secondary' }}>
                  {setupType === "standalone"
                    ? "Standalone School"
                    : "Group of Schools"}
                </Box>
              </Box>

              <Box sx={{ display: { sm: 'flex' }, flexDirection: { sm: 'column' }, gap: { sm: 2 } ,  display: 'flex', flexDirection: 'column', gap: 1.5 }}>
                <Box sx={{ gap: { sm: 1.5 } ,  display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 1 }}>
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => handleSocialSignup("google")}
                    sx={{ width: '100%', height: { sm: 48 }, fontSize: { sm: '1rem' } }}
                  >
                    <FcGoogle sx={{ mr: { sm: 1 }, height: { sm: 20 }, width: { sm: 20 } }} />
                    <Box component="span" sx={{ display: { sm: 'inline' } }}>Google</Box>
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => handleSocialSignup("azure")}
                    sx={{ width: '100%', height: { sm: 48 }, fontSize: { sm: '1rem' } }}
                  >
                    <FaMicrosoft className="text-[#00A4EF]" sx={{ mr: { sm: 1 }, height: 16, width: 16 }} />
                    <Box component="span" sx={{ display: { sm: 'inline' } }}>Microsoft</Box>
                  </Button>
                </Box>

                <Box sx={{ gap: { sm: 1.5 } ,  display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 1 }}>
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => handleSocialSignup("facebook")}
                    sx={{ width: '100%', height: { sm: 48 } }}
                    aria-label="Sign up with Facebook"
                  >
                    <FaFacebook
                      className="text-[#1877F2]" sx={{ height: { sm: 20 }, width: { sm: 20 } }}
                      aria-hidden="true"
                    />
                    <span className="sr-only">Facebook</span>
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => handleSocialSignup("twitter")}
                    aria-label="Sign up with Twitter"
                    sx={{ width: '100%', height: { sm: 48 } }}
                  >
                    <FaXTwitter
                      sx={{ height: { sm: 20 }, width: { sm: 20 } }}
                      aria-hidden="true"
                    />
                    <span className="sr-only">Twitter</span>
                  </Button>
                </Box>

                <Box sx={{ position: 'relative' }}>
                  <Box sx={{ position: 'absolute', inset: 0, display: 'flex', alignItems: 'center' }}>
                    <Separator sx={{ width: '100%' }} />
                  </Box>
                  <Box sx={{ position: 'relative', display: 'flex', justifyContent: 'center', fontSize: '0.75rem', textTransform: 'uppercase' }}>
                    <Box component="span" sx={{ bgcolor: 'background.default', px: 1, color: 'text.secondary' }}>
                      Or continue with email
                    </Box>
                  </Box>
                </Box>
              </Box>

              <Box component="form" onSubmit={handleSignup} sx={{ display: 'flex', flexDirection: 'column', gap: 2, mt: 2 }} noValidate>
                <SchoolAdminSignupPersonalInfo
                  formData={formData}
                  setFormData={setFormData}
                  errors={errors}
                />

                {setupType === "standalone" && (
                  <SchoolAdminSignupSchoolInfo
                    formData={formData}
                    setFormData={setFormData}
                    errors={errors}
                  />
                )}

                <SchoolAdminSignupConfirmation
                  isLoading={isLoading}
                  navigate={navigate}
                />
              </Box>
            </>
          )}
        </CardContent>
      </Card>
    </Box>
  );
}

export default SchoolAdminSignup;
