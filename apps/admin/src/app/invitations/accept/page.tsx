import { AdminShell } from '@/components/admin-shell';
import { AcceptInvitation } from '@/components/organizations/accept-invitation';
import { requireAdminUser } from '@/lib/server-auth';

export default async function AcceptInvitationPage({
  searchParams,
}: {
  searchParams: Promise<{ token?: string }>;
}) {
  const { token } = await searchParams;
  const returnTo = `/invitations/accept${token ? `?token=${encodeURIComponent(token)}` : ''}`;
  const user = await requireAdminUser(returnTo);
  return (
    <AdminShell user={user} activeHref="/organizations">
      <AcceptInvitation initialToken={token ?? ''} />
    </AdminShell>
  );
}
