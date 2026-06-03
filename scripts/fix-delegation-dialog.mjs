import fs from 'fs';

const filePath = 'src/components/hod/AddDelegationDialog.tsx';
let content = fs.readFileSync(filePath, 'utf8');

// Replace the staff fetch query
const oldQuery = /\/\/ Fetch department staff.*?enabled: !!departmentId && open,\s*\}\);/s;
const newQuery = `// Fetch department staff (excluding HOD)
  const { data: departmentStaff } = useQuery({
    queryKey: ["department-staff-delegation", departmentId],
    queryFn: () => {
      if (!departmentId) return [];
      return fetchDepartmentStaffForDelegation(departmentId);
    },
    enabled: !!departmentId && open,
  });`;
content = content.replace(oldQuery, newQuery);

// Replace the create delegation mutation body
const oldMutation = /const createDelegationMutation = useMutation\(\{\s*mutationFn: async \(\) => \{[\s\S]*?if \(error\) throw error;\s*\},/;
const newMutation = `const createDelegationMutation = useMutation({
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
    },`;
content = content.replace(oldMutation, newMutation);

// Remove type annotation on staff in map
content = content.replace(/departmentStaff\?\.map\(\(staff: unknown\)/g, 'departmentStaff?.map((staff)');

fs.writeFileSync(filePath, content, 'utf8');
console.log('AddDelegationDialog.tsx refactored successfully');
