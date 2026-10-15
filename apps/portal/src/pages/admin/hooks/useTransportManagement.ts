import { useState } from "react";
import {
  useTransportRoutes,
  useCreateTransportRoute,
  useUpdateTransportRoute,
  useDeleteTransportRoute,
  useTransportStats,
} from "@/hooks/useTransport";
import { toast } from "sonner";

export interface RouteFormData {
  route_name: string;
  description: string;
  vehicle_registration: string;
  driver_name: string;
  driver_phone: string;
  capacity: number;
  /**
   * INV-MONEY-002: the fee is kept as the TEXT the admin typed. Coercing it to
   * a float here and back was the whole defect — CreateRouteDto.monthly_fee is
   * `@IsExactMoney` and 400s on a JSON number.
   */
  monthly_fee: string;
}

export const defaultRouteForm: RouteFormData = {
  route_name: "",
  description: "",
  vehicle_registration: "",
  driver_name: "",
  driver_phone: "",
  capacity: 40,
  monthly_fee: "3000",
};

export interface TransportRoute {
  id: string;
  route_name?: string | null;
  description?: string | null;
  vehicle_registration?: string | null;
  driver_name?: string | null;
  driver_phone?: string | null;
  capacity?: number | null;
  /** @db.Decimal(10,2) — a STRING on the wire, both directions. */
  monthly_fee?: string | null;
  is_active?: boolean | null;
  current_passengers?: number | null;
}

export function useTransportManagement() {
  const { data: routes, isLoading: routesLoading, error: routesError, refetch: refetchRoutes } = useTransportRoutes();
  const { data: stats, isLoading: statsLoading, error: statsError, refetch: refetchStats } = useTransportStats();
  const createRoute = useCreateTransportRoute();
  const updateRoute = useUpdateTransportRoute();
  const deleteRoute = useDeleteTransportRoute();

  const [selectedRoute, setSelectedRoute] = useState<string | null>(null);
  const [isAddDialogOpen, setIsAddDialogOpen] = useState(false);
  const [editingRouteId, setEditingRouteId] = useState<string | null>(null);
  const [assignStudentsRouteId, setAssignStudentsRouteId] = useState<string | null>(null);
  const [deleteConfirmRouteId, setDeleteConfirmRouteId] = useState<string | null>(null);
  const [routeForm, setRouteForm] = useState<RouteFormData>(defaultRouteForm);

  const handleOpenAddDialog = () => {
    setEditingRouteId(null);
    setRouteForm(defaultRouteForm);
    setIsAddDialogOpen(true);
  };

  const handleOpenEditDialog = (route: TransportRoute) => {
    setEditingRouteId(route.id);
    setRouteForm({
      route_name: route.route_name || "",
      description: route.description || "",
      vehicle_registration: route.vehicle_registration || "",
      driver_name: route.driver_name || "",
      driver_phone: route.driver_phone || "",
      capacity: route.capacity || 40,
      monthly_fee: route.monthly_fee ?? "3000",
    });
    setIsAddDialogOpen(true);
  };

  const handleSubmitRoute = () => {
    if (editingRouteId) {
      updateRoute.mutate(
        { id: editingRouteId, ...routeForm },
        {
          onSuccess: () => {
            setIsAddDialogOpen(false);
            setEditingRouteId(null);
            setRouteForm(defaultRouteForm);
            toast.success("Route updated successfully");
          },
        }
      );
    } else {
      createRoute.mutate(routeForm, {
        onSuccess: () => {
          setIsAddDialogOpen(false);
          setRouteForm(defaultRouteForm);
          toast.success("Route created successfully");
        },
      });
    }
  };

  const handleDeleteRoute = () => {
    if (deleteConfirmRouteId) {
      deleteRoute.mutate(deleteConfirmRouteId, {
        onSuccess: () => {
          setDeleteConfirmRouteId(null);
          toast.success("Route deleted successfully");
        },
      });
    }
  };

  const handleToggleActive = (routeId: string, currentStatus: boolean) => {
    updateRoute.mutate({ id: routeId, is_active: !currentStatus });
  };

  // INV-TRUTH-001: the wrapper must preserve both rejected reads so its sole
  // consumer cannot turn route/stats outages into an empty transport dashboard.
  const error = routesError ?? statsError;
  const refetch = () => Promise.all([refetchRoutes(), refetchStats()]);

  return {
    routes,
    isLoading: routesLoading || statsLoading,
    stats,
    error,
    refetch,
    createRoute,
    updateRoute,
    deleteRoute,
    selectedRoute,
    setSelectedRoute,
    isAddDialogOpen,
    setIsAddDialogOpen,
    editingRouteId,
    setEditingRouteId,
    assignStudentsRouteId,
    setAssignStudentsRouteId,
    deleteConfirmRouteId,
    setDeleteConfirmRouteId,
    routeForm,
    setRouteForm,
    handleOpenAddDialog,
    handleOpenEditDialog,
    handleSubmitRoute,
    handleDeleteRoute,
    handleToggleActive,
  };
}
