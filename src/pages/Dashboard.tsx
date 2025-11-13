import { PageHeader } from "@/components/shared/PageHeader";

export default function DashboardPage() {
  return (
    <div>
      <PageHeader
        title="Dashboard"
        description="Welcome to your SchoolHub dashboard."
      />
      <div className="p-4">
        <p>Your dashboard content will be displayed here.</p>
      </div>
    </div>
  );
}
