# Student Reward System

A closed virtual-points economy for college students. Students submit activities, administrators verify them,
approved activities credit points through an auditable **ledger**, and students redeem points for rewards.
Built from the project's Synopsis, Gate 0 (problem formulation), Gate 1 (requirements and rule definitions)
and Gate 2 (architecture) documents.

| Layer | Technology |
|---|---|
| Frontend | React 18, Vite, Tailwind CSS 3, React Router |
| Backend | Node.js (ESM), Express 4, JWT, bcryptjs |
| Database | PostgreSQL (the architecture document's choice) |

> **Status.** Everything in this repository was written and syntax-checked, and the business-rule engine has
> executed unit tests (34 passing). The full stack (PostgreSQL + API + UI) could **not** be run in the build
> environment (no database, no package downloads). See "Testing" for exactly what was and was not executed.

## 1. Prerequisites (Windows)

1. **Node.js 18.18 or newer** (LTS 20 or 22 recommended): https://nodejs.org
2. **PostgreSQL 14 or newer**: https://www.postgresql.org/download/windows/
   Remember the password you set for the `postgres` user. Make sure the PostgreSQL service is running.

## 2. Setup

Open **two** terminals (PowerShell or Command Prompt) in the project folder.

### Backend (terminal 1)

```powershell
cd backend
npm install
copy .env.example .env
```

Edit `backend\.env` and set the password in `DATABASE_URL`, for example
`postgresql://postgres:YOUR_PASSWORD@localhost:5432/student_reward_system`
(if the password contains symbols such as `@` or `#`, URL-encode them, e.g. `@` becomes `%40`).
Also change `JWT_SECRET` to any long random text.

Create the database, tables and demo data (one command):

```powershell
npm run db:setup
```

Start the API:

```powershell
npm run dev
```

You should see `[db] Connected to PostgreSQL.` and `API running on http://localhost:5000`.
Quick check: open http://localhost:5000/api/health

### Frontend (terminal 2)

```powershell
cd frontend
npm install
npm run dev
```

Open **http://localhost:5173**. The Vite dev server forwards `/api` to the backend on port 5000.

## 3. Demo accounts (created by `npm run db:setup`)

| Role | Email | Password |
|---|---|---|
| Administrator | admin@college.edu | Admin@123 |
| Student | sanika@college.edu | Student@123 |
| Student | sakshi@college.edu | Student@123 |
| Student | aarav@college.edu, diya@college.edu, rohan@college.edu | Student@123 |

New accounts can be created on the Register page. Administrator registration needs the code in
`ADMIN_REGISTRATION_CODE` (default `KLE-ADMIN-2026`).

Handy commands: `npm run db:reset` (wipe and re-seed), `npm run db:setup -- --no-seed` (empty database).

## 4. Suggested demo script

1. Sign in as **sanika** -> Dashboard shows 175 pts. Open **Activities** to see approved and pending submissions, then **Rewards** -> redeem a reward.
2. Try redeeming something costing more than the balance -> blocked with the BR-06 message.
3. Sign in as **admin** -> *Verify Activities* -> approve a pending item -> points appear in the student's wallet; approving again is impossible (BR-03 outcome).
4. *Review Alerts* -> Sakshi's 600-point award without evidence raised BR-09 and BR-11 warnings (the award was **not** blocked).
5. *Reward Catalogue* -> try a cost of `0` -> BR-12 message. *Activities & Rules* -> try a point value of `-1` or `2.5` -> BR-04 message.
6. *Students* -> Adjust points (with a reason); try a negative adjustment larger than the balance -> blocked.
7. *Transaction Ledger* -> every change is listed; a student's balance always equals the sum of their ledger rows.

## 5. Implemented modules

| Module | Gate 1 requirements | Where |
|---|---|---|
| Authentication, roles, access control | FR-01, FR-02, FR-03, NFR-04, NFR-10 | `backend/src/modules/auth`, `middleware/auth.js` |
| Activity management and verification | FR-04, FR-05, FR-06, FR-11 | `backend/src/modules/activities` |
| Wallet and ledger | FR-07, FR-10, FR-13, NFR-03, NFR-09 | `backend/src/modules/ledger` |
| Reward catalogue and redemption | FR-08, FR-09, FR-11 | `backend/src/modules/rewards` |
| Suspicious-activity monitoring (soft rules) | FR-12 | `backend/src/modules/anomaly` |
| Administrator dashboard, student management | Gate 0 analytics, FR-02 | `backend/src/modules/admin` |
| Validation and clear messages | FR-14, NFR-05 | `utils/validators.js`, `rules/ruleRegister.js`, UI forms |
| Business-rule engine (pure functions) | BR-01..BR-12, NR-01..NR-06 | `backend/src/rules` |

## 6. Business rules implemented (Gate 1 register)

| ID | Type | Rule | Enforced in |
|---|---|---|---|
| BR-01 | Hard | No points until the activity is approved | `ledger.service.awardPoints` + `ruleEngine.checkAwardHard` |
| BR-02 | Hard | Student and activity reference required | submit endpoint + `checkAwardHard` |
| BR-03 | Hard | One award per activity reference | row lock + `UNIQUE (activity_submission_id)` |
| BR-04 | Hard | Point value is a whole number >= 0 | point-rule validation + DB `CHECK` |
| BR-05 | Hard | Reward must be active and in stock | `checkRedemptionHard` + atomic stock decrement |
| BR-06 | Hard | Balance must cover the cost | `checkRedemptionHard` |
| BR-07 | Hard | Balance may never go negative | `assertNonNegativeBalance` (redeem and adjust) |
| BR-08 | Hard | Failed ledger write changes nothing | single DB transaction, full rollback |
| BR-09 | Soft | Warn when an award is **> 500** points | anomaly service |
| BR-10 | Soft | Warn when **> 5** awards to a student in 10 minutes | anomaly service |
| BR-11 | Soft | Warn when expected evidence is missing | submit, review and anomaly service |
| BR-12 | Hard | Reward cost must be > 0 | reward validation + DB `CHECK` |

Thresholds (500, 5, 10 minutes) live in `backend/src/config/rulesConfig.js`.

## 7. Testing

```powershell
cd backend
npm test          # rule engine: 34 unit/boundary tests, no database needed
npm run test:api  # end-to-end API tests; needs the DB set up and `npm run dev` running
```

| Check | Status |
|---|---|
| Rule engine unit + boundary tests (BR-01..BR-12, NR-01..NR-06) | **Executed - 34/34 passed** |
| Syntax check of every backend source and test file (`node --check`) | **Executed - clean** |
| Parse + bundle of all 25 frontend files (imports/exports resolve) | **Executed - clean** |
| `schema.sql` against PostgreSQL | **Not executed** (no database available) |
| API integration tests (`test:api`) incl. concurrent redemption | **Written, not executed** - run on your machine |
| Seed script, UI in a browser, `npm install` / `vite build` | **Not executed** |

Please run `npm run db:setup`, `npm run test:api` and click through the demo script before submitting; if
anything fails, the error message points to the file and line.

## 8. Design decisions worth knowing

* **Balance is derived, never stored.** `balance = SUM(points_change)` over the ledger (Gate 2 B1). The wallet row exists only to hold the lock.
* **Approval + credit are one transaction.** If the ledger write fails the submission stays PENDING (Gate 2 B2.1).
* **No double-spend.** Redemption locks the student's wallet row, re-derives the balance, checks rules, writes the negative ledger row, decrements stock atomically and stores the redemption - all in one transaction. A client-generated idempotency key makes retries safe (Gate 2 B2.2).
* **Soft rules never block.** Alerts are created after commit; if analysis fails the valid ledger entry is kept.

## 9. Known limitations

* Anomaly monitoring is rule/threshold based (BR-09..BR-11); the synopsis' "suitable anomaly-detection technique" is not an ML model.
* A rejected submission cannot be resubmitted for the same activity (the documented one-submission-per-student-per-activity constraint).
* No password reset or email verification (out of scope in the documents).
* No cancellation/refund of redemptions (the `CANCELLED` status exists in the schema but no workflow uses it).
* Pagination is implemented on the ledger; other lists load up to 200 rows.
* The `evidence_expected` flag on point rules is an assumption (see `docs/IMPLEMENTATION_NOTES.md`).

## 10. Project structure

```
student-reward-system/
  README.md
  docs/IMPLEMENTATION_NOTES.md      blueprint, document conflicts, assumptions, traceability
  backend/
    .env.example  package.json
    src/
      server.js  app.js
      config/        env.js  database.js (pool + withTransaction)  rulesConfig.js (thresholds)
      database/      schema.sql  setup.js  seed.js
      middleware/    auth.js (JWT + roles)  errorHandler.js
      rules/         ruleRegister.js (BR-01..12)  ruleEngine.js (pure rule functions)
      utils/         errors.js  validators.js  response.js
      modules/
        auth/        routes, controller, service
        activities/  routes, controller, service, repository   (activities, point rules, submissions)
        ledger/      routes, controller, service, repository   (wallet, ledger, adjustments)
        rewards/     routes, controller, reward + redemption services, repository
        anomaly/     routes, controller, service, repository   (alerts)
        admin/       dashboard, students
    tests/           rules.test.js  api.integration.test.js
  frontend/
    index.html  vite.config.js  tailwind.config.js  package.json
    src/
      main.jsx  App.jsx  index.css
      services/      api.js  hooks.js  format.js
      context/       AuthContext.jsx  ToastContext.jsx
      components/    ui.jsx  Layout.jsx  ProtectedRoute.jsx
      pages/         Login Register Dashboard Activities Wallet Rewards Profile
      pages/admin/   AdminDashboard Submissions ManageActivities ManageRewards Students Ledger Alerts
```
