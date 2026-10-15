-- Phase 1 creates only durable database prerequisites. Domain tables arrive
-- with their owning phase after invariants and tenant policies are tested.
CREATE EXTENSION IF NOT EXISTS "citext";
