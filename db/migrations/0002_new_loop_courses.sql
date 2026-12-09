-- Adds the loop courses Peak Drome and Peninsula, each one lap (one section).
-- A section count of 1 needs the total check to treat missing sections as zero.

ALTER TABLE records DROP CONSTRAINT records_course;
ALTER TABLE records ADD CONSTRAINT records_course CHECK (
  course IN ('lake-haruna', 'haruna', 'asagiri', 'hazaka', 'peak-drome', 'peninsula')
);

ALTER TABLE records DROP CONSTRAINT records_section_count;
ALTER TABLE records ADD CONSTRAINT records_section_count CHECK (
  array_ndims(section_times_ms) = 1
  AND array_lower(section_times_ms, 1) = 1
  AND cardinality(section_times_ms) = CASE course
    WHEN 'lake-haruna' THEN 2
    WHEN 'peak-drome' THEN 1
    WHEN 'peninsula' THEN 1
    ELSE 3
  END
);

ALTER TABLE records DROP CONSTRAINT records_total_is_sum;
ALTER TABLE records ADD CONSTRAINT records_total_is_sum CHECK (
  total_ms = section_times_ms[1]
    + COALESCE(section_times_ms[2], 0)
    + COALESCE(section_times_ms[3], 0)
);

ALTER TABLE run_tokens DROP CONSTRAINT run_tokens_course;
ALTER TABLE run_tokens ADD CONSTRAINT run_tokens_course CHECK (
  course IN ('lake-haruna', 'haruna', 'asagiri', 'hazaka', 'peak-drome', 'peninsula')
);
