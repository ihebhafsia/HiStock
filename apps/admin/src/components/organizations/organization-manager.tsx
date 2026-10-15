'use client';

import { FormEvent, useEffect, useState } from 'react';

type Organization = Readonly<{
  id: string;
  name: string;
  slug: string;
  role: string;
  country: string;
  currency: string;
  timezone: string;
  email?: string | null;
  phone?: string | null;
  address?: string | null;
  permissions?: string[];
}>;
type Member = Readonly<{
  id: string;
  status: string;
  user: { id: string; fullName: string; email: string };
  role: { id: string; name: string };
}>;
type Role = Readonly<{
  id: string;
  name: string;
  description: string;
  permissions: { permission: { key: string } }[];
}>;
type Invitation = Readonly<{
  id: string;
  email: string;
  status: string;
  expiresAt: string;
  role: { name: string };
}>;
type AuditEvent = Readonly<{
  id: string;
  action: string;
  entityType: string;
  entityId: string;
  createdAt: string;
  actor: { fullName: string } | null;
}>;
type Page<T> = Readonly<{ items: T[]; total: number; limit: number; offset: number }>;
type Section = 'overview' | 'settings' | 'team' | 'invitations' | 'roles' | 'activity';

function csrfToken(): string | undefined {
  const pair = document.cookie.split('; ').find((value) => value.startsWith('histock_csrf='));
  return pair ? decodeURIComponent(pair.slice('histock_csrf='.length)) : undefined;
}

async function api<T>(path: string, init: RequestInit = {}): Promise<T> {
  const method = (init.method ?? 'GET').toUpperCase();
  const csrf = csrfToken();
  const response = await fetch(`/api/v1/${path}`, {
    ...init,
    cache: 'no-store',
    credentials: 'same-origin',
    headers: {
      'content-type': 'application/json',
      ...(method !== 'GET' && csrf ? { 'x-csrf-token': csrf } : {}),
      ...(method !== 'GET' ? { 'Idempotency-Key': `admin-${crypto.randomUUID()}` } : {}),
      ...init.headers,
    },
  });
  if (response.status === 401) {
    throw new Error('Your session expired. Sign in again.');
  }
  const body = (await response.json()) as T & { error?: { message?: string } };
  if (!response.ok) throw new Error(body.error?.message ?? 'The request could not be completed.');
  return body;
}

const fieldClass =
  'focus-ring min-h-11 w-full rounded-xl border border-slate-300 bg-white px-3 text-sm text-ink-950';
const buttonClass =
  'focus-ring min-h-11 rounded-xl bg-emerald-700 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-800 disabled:opacity-50';

export function OrganizationManager({ userId }: { userId: string }) {
  const [organizations, setOrganizations] = useState<Organization[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [organization, setOrganization] = useState<Organization | null>(null);
  const [members, setMembers] = useState<Page<Member> | null>(null);
  const [roles, setRoles] = useState<Role[]>([]);
  const [invitations, setInvitations] = useState<Page<Invitation> | null>(null);
  const [activity, setActivity] = useState<Page<AuditEvent> | null>(null);
  const [section, setSection] = useState<Section>('overview');
  const [loading, setLoading] = useState(true);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const can = (permission: string) => organization?.permissions?.includes(permission) ?? false;

  async function refreshList(preferredId?: string) {
    const data = await api<{ items: Organization[] }>('organizations');
    setOrganizations(data.items);
    setSelectedId(preferredId ?? selectedId ?? data.items[0]?.id ?? null);
  }

  useEffect(() => {
    let active = true;
    void api<{ items: Organization[] }>('organizations')
      .then((data) => {
        if (active) {
          setOrganizations(data.items);
          setSelectedId(data.items[0]?.id ?? null);
          setLoading(false);
        }
      })
      .catch((cause: unknown) => {
        if (active) {
          setError(cause instanceof Error ? cause.message : 'Unable to load organizations.');
          setLoading(false);
        }
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!selectedId) return;
    let active = true;
    void api<Organization>(`organizations/${selectedId}`)
      .then(async (org) => {
        const [memberPage, rolePage, invitationPage, activityPage] = await Promise.all([
          org.permissions?.includes('members.read')
            ? api<Page<Member>>(`organizations/${selectedId}/members`)
            : Promise.resolve(null),
          org.permissions?.includes('roles.read')
            ? api<{ items: Role[] }>(`organizations/${selectedId}/roles`)
            : Promise.resolve(null),
          org.permissions?.includes('members.read')
            ? api<Page<Invitation>>(`organizations/${selectedId}/invitations`)
            : Promise.resolve(null),
          org.permissions?.includes('audit.read')
            ? api<Page<AuditEvent>>(`organizations/${selectedId}/audit-logs`)
            : Promise.resolve(null),
        ]);
        if (active) {
          setError(null);
          setOrganization(org);
          setMembers(memberPage);
          setRoles(rolePage?.items ?? []);
          setInvitations(invitationPage);
          setActivity(activityPage);
          setLoading(false);
        }
      })
      .catch((cause: unknown) => {
        if (active) {
          setError(cause instanceof Error ? cause.message : 'Unable to load workspace.');
          setLoading(false);
        }
      });
    return () => {
      active = false;
    };
  }, [selectedId]);

  async function mutate(action: () => Promise<unknown>, success: string) {
    if (pending) return;
    setPending(true);
    setError(null);
    setNotice(null);
    try {
      await action();
      setNotice(success);
      if (selectedId) {
        const org = await api<Organization>(`organizations/${selectedId}`);
        setOrganization(org);
        const [memberPage, rolePage, invitationPage, activityPage] = await Promise.all([
          org.permissions?.includes('members.read')
            ? api<Page<Member>>(`organizations/${selectedId}/members`)
            : Promise.resolve(null),
          org.permissions?.includes('roles.read')
            ? api<{ items: Role[] }>(`organizations/${selectedId}/roles`)
            : Promise.resolve(null),
          org.permissions?.includes('members.read')
            ? api<Page<Invitation>>(`organizations/${selectedId}/invitations`)
            : Promise.resolve(null),
          org.permissions?.includes('audit.read')
            ? api<Page<AuditEvent>>(`organizations/${selectedId}/audit-logs`)
            : Promise.resolve(null),
        ]);
        setMembers(memberPage);
        setRoles(rolePage?.items ?? []);
        setInvitations(invitationPage);
        setActivity(activityPage);
      }
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Request failed.');
    } finally {
      setPending(false);
    }
  }

  async function create(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    await mutate(async () => {
      const created = await api<Organization>('organizations', {
        method: 'POST',
        body: JSON.stringify({
          name: form.get('name'),
          slug: form.get('slug'),
          businessType: form.get('businessType'),
          country: form.get('country'),
          currency: form.get('currency'),
        }),
      });
      await refreshList(created.id);
      setSection('overview');
    }, 'Organization created.');
  }

  const sections: { key: Section; label: string; permission?: string }[] = [
    { key: 'overview', label: 'Overview' },
    { key: 'settings', label: 'Settings' },
    { key: 'team', label: 'Team', permission: 'members.read' },
    { key: 'invitations', label: 'Invitations', permission: 'members.read' },
    { key: 'roles', label: 'Roles', permission: 'roles.read' },
    { key: 'activity', label: 'Activity', permission: 'audit.read' },
  ];

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-bold uppercase tracking-widest text-emerald-700">
            Tenant workspace
          </p>
          <h1 className="mt-2 text-3xl font-bold text-ink-950">Organizations</h1>
          <p className="mt-2 text-sm text-ink-500">
            Manage business details and your team. Every action is checked by the API.
          </p>
        </div>
        <button
          className={buttonClass}
          onClick={() => {
            setError(null);
            setSelectedId(null);
            setSection('overview');
          }}
          type="button"
        >
          Create organization
        </button>
      </header>
      {error && (
        <p
          className="rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800"
          role="alert"
        >
          {error}
        </p>
      )}
      {notice && (
        <p
          className="rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-800"
          role="status"
        >
          {notice}
        </p>
      )}
      {loading || (selectedId !== null && organization?.id !== selectedId && !error) ? (
        <p className="p-6 text-sm text-ink-500" role="status">
          Loading organization…
        </p>
      ) : selectedId === null ? (
        <form
          className="surface grid max-w-2xl gap-4 rounded-3xl p-6 sm:grid-cols-2"
          onSubmit={create}
        >
          <h2 className="text-xl font-bold sm:col-span-2">Create a business</h2>
          <label className="text-sm font-semibold">
            Business name
            <input className={fieldClass} minLength={2} maxLength={160} name="name" required />
          </label>
          <label className="text-sm font-semibold">
            Slug
            <input
              className={fieldClass}
              pattern="[a-z0-9]+(-[a-z0-9]+)*"
              maxLength={160}
              name="slug"
              required
            />
          </label>
          <label className="text-sm font-semibold">
            Business type
            <input className={fieldClass} maxLength={80} name="businessType" />
          </label>
          <label className="text-sm font-semibold">
            Country
            <input
              className={fieldClass}
              defaultValue="TN"
              pattern="[A-Z]{2}"
              name="country"
              required
            />
          </label>
          <label className="text-sm font-semibold">
            Currency
            <input
              className={fieldClass}
              defaultValue="TND"
              pattern="[A-Z]{3}"
              name="currency"
              required
            />
          </label>
          <button className={`${buttonClass} sm:col-span-2`} disabled={pending} type="submit">
            Create organization
          </button>
          {organizations.length > 0 && (
            <button
              className="text-sm text-emerald-700 sm:col-span-2"
              onClick={() => setSelectedId(organizations[0].id)}
              type="button"
            >
              Back to organizations
            </button>
          )}
        </form>
      ) : organization && organization.id === selectedId ? (
        <>
          <label className="block max-w-sm text-sm font-semibold text-ink-700">
            Active organization
            <select
              className={`${fieldClass} mt-2`}
              onChange={(event) => {
                setError(null);
                setSelectedId(event.target.value);
                setSection('overview');
                setNotice(null);
              }}
              value={selectedId}
            >
              {organizations.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.name} · {item.role}
                </option>
              ))}
            </select>
          </label>
          <nav aria-label="Organization sections" className="flex flex-wrap gap-2">
            {sections
              .filter((item) => !item.permission || can(item.permission))
              .map((item) => (
                <button
                  aria-current={section === item.key ? 'page' : undefined}
                  className={`focus-ring rounded-xl px-4 py-2 text-sm font-semibold ${section === item.key ? 'bg-emerald-700 text-white' : 'bg-white text-ink-700'}`}
                  key={item.key}
                  onClick={() => setSection(item.key)}
                  type="button"
                >
                  {item.label}
                </button>
              ))}
          </nav>
          {section === 'overview' && (
            <div className="surface rounded-3xl p-6">
              <h2 className="text-2xl font-bold">{organization.name}</h2>
              <p className="mt-2 text-sm text-ink-500">
                {organization.role} · {organization.country} · {organization.currency}
              </p>
              <p className="mt-4 text-sm">Only active members can access this workspace.</p>
            </div>
          )}
          {section === 'settings' && (
            <form
              className="surface grid gap-4 rounded-3xl p-6 sm:grid-cols-2"
              key={organization.id}
              onSubmit={(event) => {
                event.preventDefault();
                const form = new FormData(event.currentTarget);
                void mutate(
                  () =>
                    api(`organizations/${selectedId}`, {
                      method: 'PATCH',
                      body: JSON.stringify({
                        name: form.get('name'),
                        email: form.get('email') || null,
                        phone: form.get('phone') || null,
                        address: form.get('address') || null,
                        country: form.get('country'),
                        currency: form.get('currency'),
                        timezone: form.get('timezone'),
                      }),
                    }),
                  'Settings saved.',
                );
              }}
            >
              <h2 className="text-xl font-bold sm:col-span-2">Business settings</h2>
              <label className="text-sm font-semibold">
                Name
                <input
                  className={fieldClass}
                  defaultValue={organization.name}
                  disabled={!can('organization.update')}
                  maxLength={160}
                  minLength={2}
                  name="name"
                  required
                />
              </label>
              <label className="text-sm font-semibold">
                Email
                <input
                  className={fieldClass}
                  defaultValue={organization.email ?? ''}
                  disabled={!can('organization.update')}
                  name="email"
                  type="email"
                />
              </label>
              <label className="text-sm font-semibold">
                Phone
                <input
                  className={fieldClass}
                  defaultValue={organization.phone ?? ''}
                  disabled={!can('organization.update')}
                  maxLength={40}
                  name="phone"
                />
              </label>
              <label className="text-sm font-semibold">
                Country code
                <input
                  className={fieldClass}
                  defaultValue={organization.country}
                  disabled={!can('organization.update')}
                  maxLength={2}
                  minLength={2}
                  name="country"
                  pattern="[A-Z]{2}"
                  required
                />
              </label>
              <label className="text-sm font-semibold">
                Currency code
                <input
                  className={fieldClass}
                  defaultValue={organization.currency}
                  disabled={!can('organization.update')}
                  maxLength={3}
                  minLength={3}
                  name="currency"
                  pattern="[A-Z]{3}"
                  required
                />
              </label>
              <label className="text-sm font-semibold">
                Timezone
                <input
                  className={fieldClass}
                  defaultValue={organization.timezone}
                  disabled={!can('organization.update')}
                  maxLength={80}
                  name="timezone"
                  required
                />
              </label>
              <label className="text-sm font-semibold sm:col-span-2">
                Address
                <input
                  className={fieldClass}
                  defaultValue={organization.address ?? ''}
                  disabled={!can('organization.update')}
                  maxLength={500}
                  name="address"
                />
              </label>
              {can('organization.update') && (
                <button className={`${buttonClass} sm:col-span-2`} disabled={pending} type="submit">
                  Save settings
                </button>
              )}
              {!can('organization.update') && (
                <p className="text-sm text-amber-700 sm:col-span-2">
                  Your role can view but cannot edit settings.
                </p>
              )}
            </form>
          )}
          {section === 'team' && members && (
            <div className="surface rounded-3xl p-6">
              <h2 className="text-xl font-bold">Team members</h2>
              <div className="mt-4 space-y-3">
                {members.items.map((member) => (
                  <div
                    className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 p-4"
                    key={member.id}
                  >
                    <div>
                      <p className="font-semibold">{member.user.fullName}</p>
                      <p className="text-sm text-ink-500">
                        {member.user.email} · {member.role.name} · {member.status}
                      </p>
                    </div>
                    {can('members.update') && member.user.id !== userId && (
                      <div className="flex flex-wrap gap-2">
                        <select
                          aria-label={`Role for ${member.user.fullName}`}
                          className={fieldClass}
                          defaultValue={member.role.id}
                          disabled={pending || member.role.name === 'OWNER'}
                          onChange={(event) => {
                            void mutate(
                              () =>
                                api(`organizations/${selectedId}/members/${member.id}`, {
                                  method: 'PATCH',
                                  body: JSON.stringify({ roleId: event.target.value }),
                                }),
                              'Role updated.',
                            );
                          }}
                        >
                          <option value={member.role.id}>{member.role.name}</option>
                          {roles
                            .filter(
                              (role) =>
                                role.name !== 'OWNER' &&
                                role.id !== member.role.id &&
                                (organization.role === 'OWNER' || role.name !== 'ADMIN'),
                            )
                            .map((role) => (
                              <option key={role.id} value={role.id}>
                                {role.name}
                              </option>
                            ))}
                        </select>
                        <button
                          className="text-sm text-amber-700"
                          disabled={pending || member.role.name === 'OWNER'}
                          onClick={() =>
                            void mutate(
                              () =>
                                api(`organizations/${selectedId}/members/${member.id}`, {
                                  method: 'PATCH',
                                  body: JSON.stringify({
                                    status: member.status === 'ACTIVE' ? 'SUSPENDED' : 'ACTIVE',
                                  }),
                                }),
                              'Member status updated.',
                            )
                          }
                          type="button"
                        >
                          {member.status === 'ACTIVE' ? 'Suspend' : 'Restore'}
                        </button>
                        {can('members.remove') && (
                          <button
                            className="text-sm text-rose-700"
                            disabled={pending || member.role.name === 'OWNER'}
                            onClick={() => {
                              if (confirm(`Remove ${member.user.fullName} from this organization?`))
                                void mutate(
                                  () =>
                                    api(`organizations/${selectedId}/members/${member.id}`, {
                                      method: 'DELETE',
                                    }),
                                  'Member removed.',
                                );
                            }}
                            type="button"
                          >
                            Remove
                          </button>
                        )}
                      </div>
                    )}
                  </div>
                ))}
              </div>
              {members.items.length === 0 && (
                <p className="mt-4 text-sm text-ink-500">No members found.</p>
              )}
            </div>
          )}
          {section === 'invitations' && invitations && (
            <div className="surface space-y-6 rounded-3xl p-6">
              <h2 className="text-xl font-bold">Invitations</h2>
              {can('members.invite') && (
                <form
                  className="grid gap-3 sm:grid-cols-[1fr_1fr_auto]"
                  onSubmit={(event) => {
                    event.preventDefault();
                    const form = new FormData(event.currentTarget);
                    void mutate(
                      () =>
                        api(`organizations/${selectedId}/invitations`, {
                          method: 'POST',
                          body: JSON.stringify({
                            email: form.get('email'),
                            roleId: form.get('roleId'),
                          }),
                        }),
                      'Invitation queued.',
                    );
                  }}
                >
                  <label className="text-sm font-semibold">
                    Employee email
                    <input className={fieldClass} name="email" required type="email" />
                  </label>
                  <label className="text-sm font-semibold">
                    Role
                    <select className={fieldClass} name="roleId" required>
                      {roles
                        .filter(
                          (role) =>
                            role.name !== 'OWNER' &&
                            (organization.role === 'OWNER' || role.name !== 'ADMIN'),
                        )
                        .map((role) => (
                          <option key={role.id} value={role.id}>
                            {role.name}
                          </option>
                        ))}
                    </select>
                  </label>
                  <button className={`${buttonClass} self-end`} disabled={pending} type="submit">
                    Send invite
                  </button>
                </form>
              )}
              <div className="space-y-2">
                {invitations.items.map((invitation) => (
                  <div
                    className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 p-3"
                    key={invitation.id}
                  >
                    <span className="text-sm">
                      {invitation.email} · {invitation.role.name} · {invitation.status}
                    </span>
                    {invitation.status === 'PENDING' && can('members.invite') && (
                      <div className="flex gap-3">
                        <button
                          className="text-sm text-emerald-700"
                          disabled={pending}
                          onClick={() =>
                            void mutate(
                              () =>
                                api(
                                  `organizations/${selectedId}/invitations/${invitation.id}/resend`,
                                  { method: 'POST' },
                                ),
                              'Invitation resent.',
                            )
                          }
                          type="button"
                        >
                          Resend
                        </button>
                        <button
                          className="text-sm text-rose-700"
                          disabled={pending}
                          onClick={() =>
                            void mutate(
                              () =>
                                api(`organizations/${selectedId}/invitations/${invitation.id}`, {
                                  method: 'DELETE',
                                }),
                              'Invitation revoked.',
                            )
                          }
                          type="button"
                        >
                          Revoke
                        </button>
                      </div>
                    )}
                  </div>
                ))}
                {invitations.items.length === 0 && (
                  <p className="text-sm text-ink-500">No invitations yet.</p>
                )}
              </div>
            </div>
          )}
          {section === 'roles' && (
            <div className="grid gap-4 md:grid-cols-2">
              {roles.map((role) => (
                <div className="surface rounded-3xl p-5" key={role.id}>
                  <h2 className="text-lg font-bold">{role.name}</h2>
                  <p className="mt-1 text-sm text-ink-500">{role.description}</p>
                  <ul className="mt-3 space-y-1 text-xs text-ink-700">
                    {role.permissions.map(({ permission }) => (
                      <li key={permission.key}>{permission.key}</li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
          )}
          {section === 'activity' && activity && (
            <div className="surface rounded-3xl p-6">
              <h2 className="text-xl font-bold">Activity</h2>
              <ol className="mt-4 divide-y divide-slate-200">
                {activity.items.map((event) => (
                  <li className="py-3 text-sm" key={event.id}>
                    <span className="font-semibold">{event.action}</span> · {event.entityType} ·{' '}
                    {event.actor?.fullName ?? 'System'}
                    <time className="block text-xs text-ink-500" dateTime={event.createdAt}>
                      {new Date(event.createdAt).toLocaleString()}
                    </time>
                  </li>
                ))}
              </ol>
              {activity.items.length === 0 && (
                <p className="text-sm text-ink-500">No activity yet.</p>
              )}
            </div>
          )}
        </>
      ) : (
        <p className="text-sm text-ink-500">Select an organization to continue.</p>
      )}
    </div>
  );
}
