-- ADR-0019.8: 2027 bonus pay periods (HR 2027 calendar, 2026-11-02; Paycom), both sites.
-- INSERT only: no existing period is updated. Idempotent. Clean replay (no sites) is a no-op.
-- Fails closed if a site ends up without all 26 periods on these dates, or with overlapping windows.
DO $$
DECLARE
  bad text;
BEGIN
  CREATE TEMP TABLE _pp2027 (n int, s date, e date, p date) ON COMMIT DROP;
  INSERT INTO _pp2027 VALUES
    (1, DATE '2026-12-22', DATE '2027-01-03', DATE '2027-01-08'),
    (2, DATE '2027-01-04', DATE '2027-01-17', DATE '2027-01-22'),
    (3, DATE '2027-01-18', DATE '2027-01-31', DATE '2027-02-05'),
    (4, DATE '2027-02-01', DATE '2027-02-14', DATE '2027-02-19'),
    (5, DATE '2027-02-15', DATE '2027-02-28', DATE '2027-03-05'),
    (6, DATE '2027-03-01', DATE '2027-03-14', DATE '2027-03-19'),
    (7, DATE '2027-03-15', DATE '2027-03-28', DATE '2027-04-02'),
    (8, DATE '2027-03-29', DATE '2027-04-11', DATE '2027-04-15'),
    (9, DATE '2027-04-12', DATE '2027-04-25', DATE '2027-04-30'),
    (10, DATE '2027-04-26', DATE '2027-05-09', DATE '2027-05-14'),
    (11, DATE '2027-05-10', DATE '2027-05-23', DATE '2027-05-28'),
    (12, DATE '2027-05-24', DATE '2027-06-06', DATE '2027-06-11'),
    (13, DATE '2027-06-07', DATE '2027-06-20', DATE '2027-06-25'),
    (14, DATE '2027-06-21', DATE '2027-07-04', DATE '2027-07-09'),
    (15, DATE '2027-07-05', DATE '2027-07-18', DATE '2027-07-23'),
    (16, DATE '2027-07-19', DATE '2027-08-01', DATE '2027-08-06'),
    (17, DATE '2027-08-02', DATE '2027-08-15', DATE '2027-08-20'),
    (18, DATE '2027-08-16', DATE '2027-08-29', DATE '2027-09-03'),
    (19, DATE '2027-08-30', DATE '2027-09-12', DATE '2027-09-17'),
    (20, DATE '2027-09-13', DATE '2027-09-26', DATE '2027-10-01'),
    (21, DATE '2027-09-27', DATE '2027-10-10', DATE '2027-10-15'),
    (22, DATE '2027-10-11', DATE '2027-10-24', DATE '2027-10-29'),
    (23, DATE '2027-10-25', DATE '2027-11-07', DATE '2027-11-12'),
    (24, DATE '2027-11-08', DATE '2027-11-21', DATE '2027-11-26'),
    (25, DATE '2027-11-22', DATE '2027-12-05', DATE '2027-12-10'),
    (26, DATE '2027-12-06', DATE '2027-12-19', DATE '2027-12-24');

  WITH ins AS (
    INSERT INTO "bonus_pay_periods"
      ("id", "site_id", "period_number", "period_year", "period_start", "period_end", "pay_date", "state", "updated_at")
    SELECT gen_random_uuid()::text, si."id", c.n, 2027, c.s, c.e, c.p, 'draft', (now() AT TIME ZONE 'UTC')
      FROM "sites" si CROSS JOIN _pp2027 c
     WHERE si."code" IN ('woodland', 'eugene')
       AND NOT EXISTS (
         SELECT 1 FROM "bonus_pay_periods" x
          WHERE x."site_id" = si."id" AND x."period_start" = c.s
       )
    RETURNING "id", "site_id", "period_number", "period_start", "period_end", "pay_date"
  )
  INSERT INTO "audit_log" ("id", "actor_label", "action", "table_name", "row_id", "after")
  SELECT gen_random_uuid()::text, 'migration:adr-0019.8', 'insert', 'bonus_pay_periods', ins."id",
         jsonb_build_object('site_id', ins."site_id", 'period_year', 2027, 'period_number', ins."period_number",
                            'period_start', ins."period_start", 'period_end', ins."period_end",
                            'pay_date', ins."pay_date", 'state', 'draft')
    FROM ins;

  SELECT string_agg(si."code" || ' P' || c.n, ', ') INTO bad
    FROM "sites" si CROSS JOIN _pp2027 c
   WHERE si."code" IN ('woodland', 'eugene')
     AND NOT EXISTS (
       SELECT 1 FROM "bonus_pay_periods" x
        WHERE x."site_id" = si."id" AND x."period_year" = 2027 AND x."period_number" = c.n
          AND x."period_start" = c.s AND x."period_end" = c.e
     );
  IF bad IS NOT NULL THEN
    RAISE EXCEPTION 'ADR-0019.8: 2027 periods missing or on other dates: %', bad;
  END IF;

  SELECT string_agg(DISTINCT si."code", ', ') INTO bad
    FROM "bonus_pay_periods" a
    JOIN "bonus_pay_periods" b
      ON a."site_id" = b."site_id" AND a."id" < b."id"
     AND daterange(a."period_start", a."period_end", '[]') && daterange(b."period_start", b."period_end", '[]')
    JOIN "sites" si ON si."id" = a."site_id"
   WHERE si."code" IN ('woodland', 'eugene');
  IF bad IS NOT NULL THEN
    RAISE EXCEPTION 'ADR-0019.8: overlapping bonus pay periods at site(s): %', bad;
  END IF;
END $$;
