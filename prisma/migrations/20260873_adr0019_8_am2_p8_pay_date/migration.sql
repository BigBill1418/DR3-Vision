-- ADR-0019.8 Am.2: 2027 period 8 is paid on Friday 2027-04-16, not Thursday 2027-04-15.
-- Payroll confirmed on 2026-12-23 that the date printed on the HR calendar was wrong.
-- Only draft rows still carrying the old date change, so a second run does nothing.
WITH upd AS (
  UPDATE "bonus_pay_periods" p
     SET "pay_date" = DATE '2027-04-16', "updated_at" = (now() AT TIME ZONE 'UTC')
    FROM "sites" si
   WHERE si."id" = p."site_id"
     AND si."code" IN ('woodland', 'eugene')
     AND p."period_year" = 2027
     AND p."period_number" = 8
     AND p."pay_date" = DATE '2027-04-15'
     AND p."state" = 'draft'
  RETURNING p."id"
)
INSERT INTO "audit_log" ("id", "actor_label", "action", "table_name", "row_id", "before", "after")
SELECT gen_random_uuid()::text, 'migration:adr-0019.8-am2', 'update', 'bonus_pay_periods', upd."id",
       jsonb_build_object('pay_date', '2027-04-15'), jsonb_build_object('pay_date', '2027-04-16')
  FROM upd;
