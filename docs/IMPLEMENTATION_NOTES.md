# Implementation notes

## Source documents used
The upload contained four files. They map to the four documents named in the brief as follows:

| Brief | Uploaded file | Used for |
|---|---|---|
| Project Synopsis | `Mini_Project_Synopsis.docx` | Concept, scope, objectives |
| Problem Formulation | `Student_Reward_System_Gate_0_Evidence.docx` | Problem, scope, use of data analytics |
| Requirements and Rule Definition | `Student_Reward_System_Gate_1_Evidence.docx` | FR/NFR list, BR-01..BR-12, NR-01..NR-06, messages |
| Architecture Design | `StudentRewardSystem_gate02.docx` | Stack, data model, interfaces, transactions |

## Conflicts found and how they were resolved
1. **Database.** The synopsis names MongoDB in one section and PostgreSQL in others. Gate 2 explicitly chooses
   PostgreSQL (relational constraints, atomic transactions). **Resolution: PostgreSQL only.**
2. **Technology list.** The synopsis lists Next.js, FastAPI and Socket.IO alongside React/Express. Gate 2 fixes
   React + Express + PostgreSQL and the requirements need no server-side rendering, second backend or live push.
   **Resolution: React (Vite) + Express; the three extra technologies were not added** (rule: no unnecessary complexity).
3. **Anomaly detection.** The synopsis says a "suitable technique may be incorporated"; Gate 1 defines it concretely as
   soft rules BR-09..BR-11. **Resolution: threshold-based monitor implementing exactly those rules**, no ML service.

## Assumptions (details the documents leave open)
| # | Assumption | Reason |
|---|---|---|
| A1 | Point rules carry an `evidence_expected` flag | BR-11 says "configured activity types" but not where configured |
| A2 | `activity_submissions` has `evidence_note` and review fields | FR-04 requires supporting details; Gate 2 table lacks the column |
| A3 | Administrator accounts need a registration code (`ADMIN_REGISTRATION_CODE`) | Scope lists administrator registration; open admin sign-up would break FR-02 |
| A4 | A zero-point rule can be approved but creates no ledger row | NR-05 allows 0; ledger rows with 0 points would violate "each change is one entry" |
| A5 | Admin adjustments that would make the balance negative are blocked (reported as BR-07) | BR-07/NFR-03: balance never negative |
| A6 | `activities.activity_type` is copied from its point rule and kept in sync | Gate 2 lists both fields |
| A7 | Upper bound of 1,000,000 on point/cost values | Technical guard against integer overflow, not a business rule |
| A8 | Seed script (JS) replaces `seed.sql` | Passwords must be bcrypt-hashed; the seed also exercises the real services |
| A9 | Thresholds 500 / 5 awards / 10 minutes are used exactly as the Gate 1 "proposed prototype settings" | Gate 1 labels them prototype values; kept in one config file |
| A10 | Inclusive/exclusive boundaries: BR-09 warns on `> 500`, BR-10 on `> 5` awards in the 10 min ending at the new award, BR-06 allows `balance >= cost` | Follows NR-01, NR-02 and NR-04 wording |

## Requirement traceability (summary)
FR-01..FR-03 auth module and Login/Register/Profile pages - FR-04/05/06 activities module, Activities and
Verify pages - FR-07 wallet endpoints, Wallet page - FR-08/09 rewards module, Rewards page - FR-10 ledger
`adjustPoints`, Students page - FR-11 activity/rule/reward management pages - FR-12 anomaly module, Alerts page -
FR-13 ledger history, Ledger page - FR-14 validators + rule messages shown in every form.
NFR-03 ledger-only writes in one transaction - NFR-04 `requireRole` middleware and frontend route guards -
NFR-09 every transaction has id, timestamp, student, type, points - NFR-10 bcrypt hashing, JWT, parameterised SQL.
