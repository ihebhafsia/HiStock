import { PERMISSIONS, ROLE_PERMISSIONS } from './permissions';

describe('default role permission matrix', () => {
  it('grants the owner every declared permission', () => {
    expect(new Set(ROLE_PERMISSIONS.OWNER)).toEqual(new Set(PERMISSIONS));
  });

  it('does not let admins manage billing or cashiers change security settings', () => {
    expect(ROLE_PERMISSIONS.ADMIN).not.toContain('subscription.manage');
    expect(ROLE_PERMISSIONS.CASHIER).toContain('sales.create');
    expect(ROLE_PERMISSIONS.CASHIER).not.toContain('organization.update');
    expect(ROLE_PERMISSIONS.CASHIER).not.toContain('members.invite');
  });

  it('keeps viewers read-only and managers out of subscription settings', () => {
    expect(ROLE_PERMISSIONS.VIEWER.every((key) => key.endsWith('.read'))).toBe(true);
    expect(ROLE_PERMISSIONS.MANAGER).not.toContain('subscription.manage');
    expect(ROLE_PERMISSIONS.MANAGER).not.toContain('members.update');
  });
});
