WITH ranked AS (
    SELECT
        id,
        row_number() OVER (PARTITION BY problem_id ORDER BY ordinal) AS position,
        count(*) OVER (PARTITION BY problem_id) AS case_count
    FROM problem_test_cases
)
UPDATE problem_test_cases AS test_case
SET points =
    100 / ranked.case_count
    + CASE
        WHEN ranked.position <= 100 % ranked.case_count THEN 1
        ELSE 0
      END
FROM ranked
WHERE test_case.id = ranked.id;
