// Rule-Checked Records Register (Gate 1). IDs, types and messages are copied from the document.
// HARD = block the action. SOFT = warn only (recorded for administrator review).
export const RULES = Object.freeze({
  'BR-01': { type: 'HARD', message: 'Points cannot be awarded until the activity is approved.' },
  'BR-02': { type: 'HARD', message: 'Select a student and provide the activity details.' },
  'BR-03': { type: 'HARD', message: 'Points have already been awarded for this activity.' },
  'BR-04': { type: 'HARD', message: 'Enter a valid whole-number point value of zero or more.' },
  'BR-05': { type: 'HARD', message: 'This reward is currently unavailable.' },
  'BR-06': { type: 'HARD', message: 'You do not have enough points to redeem this reward.' },
  'BR-07': { type: 'HARD', message: 'Redemption blocked because the balance is insufficient.' },
  'BR-08': { type: 'HARD', message: 'Transaction failed. No points were changed; please retry.' },
  'BR-09': { type: 'SOFT', message: 'Warning: this award exceeds 500 points and should be reviewed.' },
  'BR-10': { type: 'SOFT', message: 'Warning: several awards were recorded in a short period. Please review.' },
  'BR-11': { type: 'SOFT', message: 'Warning: consider adding supporting evidence before approval.' },
  'BR-12': { type: 'HARD', message: 'Enter a reward cost greater than zero.' }
});

export const ALERT_TYPES = Object.freeze({
  'BR-09': 'LARGE_AWARD',
  'BR-10': 'RAPID_AWARDS',
  'BR-11': 'MISSING_EVIDENCE'
});
