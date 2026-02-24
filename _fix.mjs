import fs from 'fs';
const f = 'src/components/hod/AddDelegationDialog.tsx';
let c = fs.readFileSync(f, 'utf8');

// Fix staff query
c = c.replace(
  /\/\/ Fetch department staff[\s\S]*?enabled: !!departmentId && open,\s*\}\);/,
  `// Fetch department staff (excluding HOD)
  const { data: departmentStaff } = useQuery({
    queryKey: ["department-staff-delegation", departmentId],
    queryFn: () => {
      if (!departmentId) return [];
      return fetchDepartmentStaffForDelegation(departmentId);
    },
    enabled: !!departmentId && open,
  });`
);

// Fix create mutation
c = c.replace(
  /const createDelegationMutation = useMutation\(\{\s*mutationFn: async \(\) => \{[\s\S]*?if \(error\) throw error;\s*\},/,
  `const createDelegationMutation = useMutation({
    mutationFn: async () => {
      if (!selectedStaff || !selectedPermission) {
        throw new Error("Please select staff and permission");
      }

      await createDelegationSimple({
        departmentId,
        delegateId: selectedStaff,
        permission: selectedPermission,
        expiresAt: expiresAt ? expiresAt.toISOString() : null,
        notes: notes || null,
      });
    },`
);

// Fix type annotation
c = c.replace(/staff: unknown/g, 'staff');

fs.writeFileSync(f, c, 'utf8');
console.log('done');
