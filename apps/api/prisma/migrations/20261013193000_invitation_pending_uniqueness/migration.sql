-- CITEXT makes email matching case-insensitive. Expired pending rows are moved to
-- EXPIRED before a new invitation is created, so concurrent sends cannot create
-- multiple usable tokens for the same organization and mailbox.
CREATE UNIQUE INDEX "organization_invitations_one_pending_email"
  ON "organization_invitations" ("organizationId", "email")
  WHERE "status" = 'PENDING';
