// Numeric thresholds from the Gate 1 Rule-Checked Records Register (B3).
// They are proposed prototype settings, so they live in ONE place and are easy to change.
export const RULE_CONFIG = Object.freeze({
  REVIEW_THRESHOLD: 500,          // BR-09 / NR-01: warn when an award is GREATER than this
  REPEAT_AWARD_LIMIT: 5,          // BR-10 / NR-02: warn when awards in the window are MORE than this
  REPEAT_AWARD_WINDOW_MINUTES: 10 // BR-10 / NR-02: length of the window
});

// Technical guard only (keeps values inside PostgreSQL INTEGER). Not a business rule.
export const MAX_POINTS = 1_000_000;
