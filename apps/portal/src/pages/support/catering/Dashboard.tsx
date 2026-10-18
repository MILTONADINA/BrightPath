import { useState } from "react";
import AddIcon from "@mui/icons-material/Add";
import AssignmentIcon from "@mui/icons-material/Assignment";
import AttachMoneyIcon from "@mui/icons-material/AttachMoney";
import CalendarTodayIcon from "@mui/icons-material/CalendarToday";
import PeopleIcon from "@mui/icons-material/People";
import RestaurantIcon from "@mui/icons-material/Restaurant";
import ShoppingBasketIcon from "@mui/icons-material/ShoppingBasket";
import WarningIcon from "@mui/icons-material/Warning";

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { MenuPlanDialog } from "./MenuPlanDialog";
import { getDietaryEmoji } from "./dietary-emoji";
import { formatDbDate } from "@/lib/db-calendar-date";
import {
  useCateringStats,
  useMealPlans,
  useKitchenInventory,
  useDietaryRequirements,
  useCreateMealPlan,
  MealPlan,
  KitchenInventory,
  DietaryRequirement,
  CreateMealPlanInput,
} from "@/hooks/useCatering";
import { mealPlanRenderKey } from "@/lib/api/catering";
import Box from "@mui/material/Box";
import { alpha } from "@mui/material/styles";
import { ErrorState } from "@/components/shared/ErrorState";

export default function CateringDashboard() {
  const [activeTab, setActiveTab] = useState("menu");
  const [isMenuDialogOpen, setIsMenuDialogOpen] = useState(false);
  const [newMenu, setNewMenu] = useState<CreateMealPlanInput>({
    date: "",
    meal_type: "lunch",
    main_course: "",
    sides: "",
    dessert: "",
  });
  const { data: stats, isLoading: statsLoading, error: statsError, refetch: refetchStats } = useCateringStats();
  const { data: mealPlans, isLoading: mealsLoading, error: mealsError, refetch: refetchMeals } = useMealPlans(14);
  const { data: inventory, error: inventoryError, refetch: refetchInventory } = useKitchenInventory();
  const { data: dietary, isLoading: dietaryLoading, error: dietaryError, refetch: refetchDietary } = useDietaryRequirements();

  const createMenuMutation = useCreateMealPlan();
  // INV-TRUTH-001: rejected catering reads are not zero meals/stock and do not
  // prove that menus, inventory, or dietary requirements are absent.
  const readError = statsError || mealsError || inventoryError || dietaryError;
  if (readError) return <ErrorState error={readError} retry={() => void Promise.all([refetchStats(), refetchMeals(), refetchInventory(), refetchDietary()])} />;

  const handleCreateMenu = () => {
    createMenuMutation.mutate(newMenu, {
      onSuccess: () => {
        setIsMenuDialogOpen(false);
        setNewMenu({ date: "", meal_type: "lunch", main_course: "", sides: "", dessert: "" });
      },
    });
  };

  const getMealIcon = (mealType: string) => {
    switch (mealType) {
      case "breakfast": return "🌅";
      case "lunch": return "☀️";
      case "dinner": return "🌙";
      case "snack": return "🍪";
      default: return "🍽️";
    }
  };

  const statCards = [
    { label: "Daily Meals", value: stats?.dailyMeals || 0, icon: PeopleIcon, color: "info.main" },
    { label: "Scheduled This Week", value: stats?.scheduledMeals || 0, icon: CalendarTodayIcon, color: "success.main" },
    { label: "Low Stock Items", value: stats?.lowStock || 0, icon: WarningIcon, color: "warning.main" },
    { label: "Pending Orders", value: stats?.pendingOrders || 0, icon: ShoppingBasketIcon, color: "secondary.main" },
  ];

  return (
    <Box sx={{ maxWidth: 'lg', mx: 'auto', px: 2, p: 3, display: 'flex', flexDirection: 'column', gap: 3 }}>
      {/* Header */}
      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
        <div>
          <Box component="h1" sx={{ fontSize: '1.875rem', fontWeight: 700 }}>Catering Dashboard</Box>
          <Box component="p" sx={{ color: 'text.secondary' }}>Menu planning, kitchen operations, and meal service</Box>
        </div>
        <Box sx={{ display: 'flex', gap: 1 }}>
          <Button variant="outline" disabled title="Catering reports coming soon" aria-label="Reports (coming soon)">
            <AssignmentIcon sx={{ mr: 1, height: 16, width: 16 }} />
            Reports
          </Button>
          <Button onClick={() => setIsMenuDialogOpen(true)}>
            <AddIcon sx={{ mr: 1, height: 16, width: 16 }} />
            Plan Menu
          </Button>
        </Box>
      </Box>

      {/* Low Stock Alert */}
      {stats?.lowStock && stats.lowStock > 0 && (
        <Card sx={{ bgcolor: 'warning.light', border: 1, borderColor: 'warning.light' }}>
          <CardHeader sx={{ pb: 1 }}>
            <CardTitle sx={{ display: 'flex', alignItems: 'center', gap: 1, color: 'warning.main' }}>
              <WarningIcon sx={{ height: 20, width: 20 }} />
              {stats.lowStock} Ingredient{stats.lowStock > 1 ? "s" : ""} Running Low
            </CardTitle>
          </CardHeader>
          <CardContent>
            <Button size="sm" variant="outline" sx={{ bgcolor: 'background.paper' }} onClick={() => setActiveTab("inventory")}>
              View Inventory
            </Button>
          </CardContent>
        </Card>
      )}

      {/* Stats Grid */}
      <Box sx={{ gridTemplateColumns: { lg: 'repeat(4, 1fr)' } ,  display: 'grid', gap: 2 }}>
        {statCards.map((stat) => (
          <Card key={stat.label}>
            <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
              <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>{stat.label}</CardTitle>
              <stat.icon sx={{ fontSize: 16, color: stat.color }} />
            </CardHeader>
            <CardContent>
              <Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>{statsLoading ? "..." : stat.value}</Box>
            </CardContent>
          </Card>
        ))}
      </Box>

      {/* Main Content */}
      <Tabs value={activeTab} onValueChange={setActiveTab}>
        <TabsList>
          <TabsTrigger value="menu">Menu Schedule</TabsTrigger>
          <TabsTrigger value="inventory">Inventory</TabsTrigger>
          <TabsTrigger value="orders">Orders</TabsTrigger>
          <TabsTrigger value="dietary">Dietary</TabsTrigger>
        </TabsList>

        <TabsContent value="menu" sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
          <Card>
            <CardHeader>
              <CardTitle sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                <RestaurantIcon sx={{ height: 20, width: 20 }} />
                Weekly Menu Schedule
              </CardTitle>
              <CardDescription>Planned meals for upcoming days</CardDescription>
            </CardHeader>
            <CardContent>
              {mealsLoading ? (
                <p>Loading menu...</p>
              ) : mealPlans && mealPlans.length > 0 ? (
                <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.5 }}>
                  {mealPlans.map((meal: MealPlan) => (
                    <Box key={mealPlanRenderKey(meal)} sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', p: 2, border: 1, borderColor: 'divider', borderRadius: '8px' }}>
                      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
                        <Box component="span" sx={{ fontSize: '1.5rem' }}>{getMealIcon(meal.meal_type)}</Box>
                        <div>
                          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                            <Box component="h4" sx={{ fontWeight: 500 }}>{formatDbDate(meal.date, "EEEE, MMM d")}</Box>
                            <Badge variant="outline" sx={{ textTransform: 'capitalize' }}>{meal.meal_type}</Badge>
                          </Box>
                          <Box component="p" sx={{ fontSize: '0.875rem', fontWeight: 500 }}>{meal.main_course}</Box>
                          <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>
                            {meal.sides} {meal.dessert && `• ${meal.dessert}`}
                          </Box>
                        </div>
                      </Box>
                      <Button size="sm" variant="outline" disabled title="Menu editing coming soon" aria-label="Edit menu (coming soon)">Edit</Button>
                    </Box>
                  ))}
                </Box>
              ) : (
                <Box sx={{ textAlign: 'center', py: 4, color: 'text.secondary' }}>
                  <RestaurantIcon sx={{ height: 48, width: 48, mx: 'auto', mb: 1, opacity: 0.5 }} />
                  <p>No menu scheduled</p>
                  <Button sx={{ mt: 1 }} onClick={() => setIsMenuDialogOpen(true)}>
                    Plan First Menu
                  </Button>
                </Box>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="inventory">
          <Card>
            <CardHeader>
              <CardTitle sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                <ShoppingBasketIcon sx={{ height: 20, width: 20 }} />
                Kitchen Inventory
              </CardTitle>
              <CardDescription>Track ingredients and supplies</CardDescription>
            </CardHeader>
            <CardContent>
              {inventory && inventory.length > 0 ? (
                <Box sx={{ gridTemplateColumns: { md: 'repeat(2, 1fr)' } ,  display: 'grid', gap: 1.5 }}>
                  {inventory.map((item: KitchenInventory) => {
                    const isLow = item.quantity < 10;
                    return (
                      <Box
                        key={item.id}
                        sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', p: 1.5, border: 1, borderRadius: '8px', borderColor: isLow ? 'warning.light' : 'divider', bgcolor: isLow ? (t) => alpha(t.palette.warning.main, 0.08) : 'transparent' }}
                      >
                        <div>
                          <Box component="p" sx={{ fontWeight: 500 }}>{item.name}</Box>
                          <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>{item.category}</Box>
                        </div>
                        <Box sx={{ textAlign: 'right' }}>
                          <Box component="p" sx={{ fontWeight: 700, color: isLow ? 'warning.main' : 'text.primary' }}>
                            {item.quantity} {item.unit}
                          </Box>
                          {isLow && <Badge variant="destructive" sx={{ fontSize: '0.75rem' }}>Low</Badge>}
                        </Box>
                      </Box>
                    );
                  })}
                </Box>
              ) : (
                <Box sx={{ textAlign: 'center', py: 4, color: 'text.secondary' }}>
                  <ShoppingBasketIcon sx={{ height: 48, width: 48, mx: 'auto', mb: 1, opacity: 0.5 }} />
                  <p>No inventory items</p>
                </Box>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="orders">
          <Card>
            <CardHeader>
              <CardTitle sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                <AttachMoneyIcon sx={{ height: 20, width: 20 }} />
                Supply Orders
              </CardTitle>
              <CardDescription>Track food and supply purchases</CardDescription>
            </CardHeader>
            <CardContent>
              <Box sx={{ gridTemplateColumns: { md: 'repeat(3, 1fr)' } ,  display: 'grid', gap: 2 }}>
                <Button variant="outline" disabled title="Supply ordering coming soon" aria-label="New Order (coming soon)" sx={{ height: 80, flexDirection: 'column' }}>
                  <AddIcon sx={{ height: 24, width: 24, mb: 1 }} />
                  New Order
                </Button>
                <Button variant="outline" disabled title="Order history coming soon" aria-label="Order History (coming soon)" sx={{ height: 80, flexDirection: 'column' }}>
                  <AssignmentIcon sx={{ height: 24, width: 24, mb: 1 }} />
                  Order History
                </Button>
                <Button variant="outline" disabled title="Vendor management coming soon" aria-label="Vendors (coming soon)" sx={{ height: 80, flexDirection: 'column' }}>
                  <PeopleIcon sx={{ height: 24, width: 24, mb: 1 }} />
                  Vendors
                </Button>
              </Box>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="dietary">
          <Card>
            <CardHeader>
              <CardTitle>Dietary Requirements</CardTitle>
              <CardDescription>Special dietary needs recorded in student medical records</CardDescription>
            </CardHeader>
            <CardContent>
              {dietaryLoading ? (
                <p>Loading dietary requirements...</p>
              ) : dietary && dietary.length > 0 ? (
                <Box sx={{ gridTemplateColumns: { lg: 'repeat(4, 1fr)' } ,  display: 'grid', gap: 2 }}>
                  {dietary.map((diet: DietaryRequirement) => (
                    <Box key={diet.type} sx={{ border: 1, borderColor: 'divider', borderRadius: '8px', p: 2, textAlign: 'center' }}>
                      <Box component="span" sx={{ fontSize: '1.875rem' }}>{getDietaryEmoji(diet.type)}</Box>
                      <Box component="p" sx={{ fontWeight: 500, mt: 1 }}>{diet.type}</Box>
                      <Box component="p" sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'primary.main' }}>{diet.count}</Box>
                      <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary' }}>{diet.count === 1 ? "student" : "students"}</Box>
                    </Box>
                  ))}
                </Box>
              ) : (
                <Box sx={{ textAlign: 'center', py: 4, color: 'text.secondary' }}>
                  <p>No dietary requirements recorded</p>
                </Box>
              )}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      {/* Create Menu Dialog */}
      <MenuPlanDialog
        open={isMenuDialogOpen}
        onOpenChange={setIsMenuDialogOpen}
        newMenu={newMenu}
        setNewMenu={setNewMenu}
        onSubmit={handleCreateMenu}
        isPending={createMenuMutation.isPending}
      />
    </Box>
  );
}
