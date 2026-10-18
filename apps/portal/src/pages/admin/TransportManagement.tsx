import { Button } from "@/components/ui/button";
import AddIcon from "@mui/icons-material/Add";
import Box from "@mui/material/Box";
import { ErrorState } from "@/components/shared/ErrorState";
import { useTransportManagement } from "./hooks/useTransportManagement";
import { TransportRoutesList } from "./TransportRoutesList";
import { RouteFormDialog, DeleteRouteDialog } from "./TransportVehicleTab";
import { AssignStudentsDialog, RouteStopsDialog } from "./TransportDriverTab";

export default function TransportManagement() {
  const {
    routes,
    isLoading,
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
  } = useTransportManagement();

  // INV-TRUTH-001: failed route/stat reads must precede the zero KPI cards,
  // empty route list, and route-creation controls that depend on those facts.
  if (error) return <ErrorState error={error} retry={() => void refetch()} />;

  return (
    <Box sx={{ maxWidth: 'lg', mx: 'auto', px: 2, py: 3, display: 'flex', flexDirection: 'column', gap: 3 }}>
      <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        <div>
          <Box component="h1" sx={{ fontSize: '1.875rem', fontWeight: 700 }}>Transport Management</Box>
          <Box component="p" sx={{ color: 'text.secondary' }}>
            Manage school bus routes, stops, and student assignments
          </Box>
        </div>
        <Button onClick={handleOpenAddDialog}>
          <AddIcon sx={{ height: 16, width: 16, mr: 1 }} />
          Add Route
        </Button>
      </Box>

      <TransportRoutesList
        routes={routes}
        isLoading={isLoading}
        stats={stats}
        onViewStops={setSelectedRoute}
        onAssignStudents={setAssignStudentsRouteId}
        onEditRoute={handleOpenEditDialog}
        onDeleteRoute={setDeleteConfirmRouteId}
        onToggleActive={handleToggleActive}
      />

      {/* Route Stops Dialog */}
      {selectedRoute && (
        <RouteStopsDialog
          routeId={selectedRoute}
          onClose={() => setSelectedRoute(null)}
        />
      )}

      {/* Add/Edit Route Dialog */}
      <RouteFormDialog
        isOpen={isAddDialogOpen}
        onOpenChange={setIsAddDialogOpen}
        editingRouteId={editingRouteId}
        routeForm={routeForm}
        setRouteForm={setRouteForm}
        onSubmit={handleSubmitRoute}
        onCancel={() => {
          setIsAddDialogOpen(false);
          setEditingRouteId(null);
        }}
        isSubmitting={createRoute.isPending || updateRoute.isPending}
        currency={stats?.currency ?? undefined}
      />

      {/* Assign Students Dialog */}
      {assignStudentsRouteId && (
        <AssignStudentsDialog
          routeId={assignStudentsRouteId}
          routeName={routes?.find((r) => r.id === assignStudentsRouteId)?.route_name || ""}
          onClose={() => setAssignStudentsRouteId(null)}
        />
      )}

      {/* Delete Confirmation Dialog */}
      <DeleteRouteDialog
        open={!!deleteConfirmRouteId}
        onOpenChange={() => setDeleteConfirmRouteId(null)}
        onConfirm={handleDeleteRoute}
        isPending={deleteRoute.isPending}
      />
    </Box>
  );
}
