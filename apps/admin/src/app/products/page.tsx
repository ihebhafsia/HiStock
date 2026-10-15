import { AdminShell } from '@/components/admin-shell';
import { CatalogManager } from '@/components/catalog/catalog-manager';
import { requireAdminUser } from '@/lib/server-auth';

export default async function ProductsPage() {
  const user = await requireAdminUser('/products');
  return (
    <AdminShell user={user} activeHref="/products">
      <CatalogManager />
    </AdminShell>
  );
}
