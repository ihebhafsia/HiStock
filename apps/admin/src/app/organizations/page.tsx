import { AdminShell } from '@/components/admin-shell';
import { OrganizationManager } from '@/components/organizations/organization-manager';
import { requireAdminUser } from '@/lib/server-auth';

export default async function OrganizationsPage() {
  const user = await requireAdminUser('/organizations');
  return (
    <AdminShell user={user} activeHref="/organizations">
      <OrganizationManager userId={user.id} />
    </AdminShell>
  );
}
