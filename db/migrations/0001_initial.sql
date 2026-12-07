-- Initial schema. Applied once by `npm run db:migrate`.
-- Never edit a migration that has been applied; add a new file instead.

CREATE TABLE players (
  id                 bigint      GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  name               text        NOT NULL,
  secret_key_hash    text        NOT NULL UNIQUE,
  recovery_code_hash text        NOT NULL UNIQUE,
  created_at         timestamptz NOT NULL DEFAULT now(),
  last_active_at     timestamptz NOT NULL DEFAULT now(),
  -- 1 to 6 letters, numbers and spaces, with no space at either end
  CONSTRAINT players_name_format CHECK (name ~ '^[A-Za-z0-9 ]{1,6}$' AND name = btrim(name))
);

-- `John` and `JOHN` are the same name
CREATE UNIQUE INDEX players_name_unique ON players (lower(name));

CREATE TABLE records (
  id               bigint      GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  -- RESTRICT: a player with a record cannot be removed
  player_id        bigint      NOT NULL REFERENCES players (id) ON DELETE RESTRICT,
  course           text        NOT NULL,
  direction        text        NOT NULL,
  time_of_day      text        NOT NULL,
  car              text        NOT NULL,
  section_times_ms integer[]   NOT NULL,
  total_ms         integer     NOT NULL,
  -- clock time, not transaction start, so it follows the order of locked submissions
  set_at           timestamptz NOT NULL DEFAULT clock_timestamp(),
  CONSTRAINT records_one_per_player UNIQUE (player_id, course, direction),
  CONSTRAINT records_course CHECK (course IN ('lake-haruna', 'haruna', 'asagiri', 'hazaka')),
  CONSTRAINT records_direction CHECK (direction IN ('forward', 'reverse')),
  CONSTRAINT records_time_of_day CHECK (time_of_day IN ('day', 'night')),
  CONSTRAINT records_car CHECK (car IN ('86', 'rc7', 'rd7', '32bn', 'gc')),
  CONSTRAINT records_section_count CHECK (
    array_ndims(section_times_ms) = 1
    AND array_lower(section_times_ms, 1) = 1
    AND cardinality(section_times_ms) = CASE course WHEN 'lake-haruna' THEN 2 ELSE 3 END
  ),
  CONSTRAINT records_sections_positive CHECK (
    array_position(section_times_ms, NULL) IS NULL AND 0 < ALL (section_times_ms)
  ),
  CONSTRAINT records_total_is_sum CHECK (
    total_ms = section_times_ms[1] + section_times_ms[2] + COALESCE(section_times_ms[3], 0)
  )
);

-- Ranking: fastest total first, then the earlier record; id settles an exact tie
CREATE INDEX records_ranking ON records (course, direction, total_ms, set_at, id);

CREATE TABLE run_tokens (
  token          uuid        PRIMARY KEY DEFAULT gen_random_uuid(),
  player_id      bigint      NOT NULL REFERENCES players (id) ON DELETE CASCADE,
  course         text        NOT NULL,
  direction      text        NOT NULL,
  track_revision integer     NOT NULL,
  issued_at      timestamptz NOT NULL DEFAULT clock_timestamp(),
  used_at        timestamptz,
  CONSTRAINT run_tokens_course CHECK (course IN ('lake-haruna', 'haruna', 'asagiri', 'hazaka')),
  CONSTRAINT run_tokens_direction CHECK (direction IN ('forward', 'reverse')),
  CONSTRAINT run_tokens_revision CHECK (track_revision > 0)
);

CREATE INDEX run_tokens_player ON run_tokens (player_id);
CREATE INDEX run_tokens_issued ON run_tokens (issued_at);

-- Fixed-window counters, shared by all server instances
CREATE TABLE rate_limits (
  action       text        NOT NULL,
  -- who is being limited; hash IP addresses before storing them
  subject      text        NOT NULL,
  window_start timestamptz NOT NULL,
  hits         integer     NOT NULL DEFAULT 1,
  PRIMARY KEY (action, subject, window_start),
  CONSTRAINT rate_limits_hits CHECK (hits > 0)
);

CREATE INDEX rate_limits_window ON rate_limits (window_start);

-- Supabase serves tables over its own web API. Row level security with no policies
-- closes that route. The game's server connects as the table owner and is not affected.
ALTER TABLE players ENABLE ROW LEVEL SECURITY;
ALTER TABLE records ENABLE ROW LEVEL SECURITY;
ALTER TABLE run_tokens ENABLE ROW LEVEL SECURITY;
ALTER TABLE rate_limits ENABLE ROW LEVEL SECURITY;
