-- Student Reward System - PostgreSQL schema (Gate 2: A2 Data Model, B1 derived balance, B2 transactions)
-- Safe to run more than once (IF NOT EXISTS). Use `npm run db:reset` to drop everything and start over.

CREATE TABLE IF NOT EXISTS users (
  user_id         SERIAL PRIMARY KEY,
  full_name       VARCHAR(100) NOT NULL,
  email           VARCHAR(150) NOT NULL,
  password_hash   TEXT         NOT NULL,
  role            VARCHAR(10)  NOT NULL,
  account_status  VARCHAR(10)  NOT NULL DEFAULT 'ACTIVE',
  created_at      TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
  CONSTRAINT uq_users_email UNIQUE (email),
  CONSTRAINT ck_users_role CHECK (role IN ('STUDENT', 'ADMIN')),
  CONSTRAINT ck_users_status CHECK (account_status IN ('ACTIVE', 'INACTIVE'))
);

CREATE TABLE IF NOT EXISTS student_profiles (
  student_id       SERIAL PRIMARY KEY,
  user_id          INTEGER NOT NULL,
  register_number  VARCHAR(30) NOT NULL,
  department       VARCHAR(80) NOT NULL,
  study_year       SMALLINT NOT NULL,
  CONSTRAINT fk_student_user FOREIGN KEY (user_id) REFERENCES users(user_id) ON DELETE CASCADE,
  CONSTRAINT uq_student_user UNIQUE (user_id),
  CONSTRAINT uq_student_register_number UNIQUE (register_number),
  CONSTRAINT ck_student_year CHECK (study_year BETWEEN 1 AND 6)
);

CREATE TABLE IF NOT EXISTS admin_profiles (
  admin_id     SERIAL PRIMARY KEY,
  user_id      INTEGER NOT NULL,
  designation  VARCHAR(80) NOT NULL DEFAULT 'Administrator',
  CONSTRAINT fk_admin_user FOREIGN KEY (user_id) REFERENCES users(user_id) ON DELETE CASCADE,
  CONSTRAINT uq_admin_user UNIQUE (user_id)
);

-- Point rules: how many points an approved activity of a given type earns (FR-06, FR-11).
-- evidence_expected drives soft rule BR-11 ("configured activity types").
CREATE TABLE IF NOT EXISTS point_rules (
  rule_id            SERIAL PRIMARY KEY,
  activity_type      VARCHAR(60) NOT NULL,
  points_value       INTEGER NOT NULL,
  evidence_expected  BOOLEAN NOT NULL DEFAULT FALSE,
  is_active          BOOLEAN NOT NULL DEFAULT TRUE,
  CONSTRAINT uq_point_rules_type UNIQUE (activity_type),
  CONSTRAINT ck_point_rules_value CHECK (points_value >= 0)          -- BR-04
);

CREATE TABLE IF NOT EXISTS activities (
  activity_id    SERIAL PRIMARY KEY,
  activity_name  VARCHAR(150) NOT NULL,
  activity_type  VARCHAR(60)  NOT NULL,
  activity_date  DATE NOT NULL,
  description    TEXT,
  rule_id        INTEGER NOT NULL,
  created_by     INTEGER NOT NULL,
  created_at     TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT fk_activity_rule  FOREIGN KEY (rule_id)    REFERENCES point_rules(rule_id),
  CONSTRAINT fk_activity_admin FOREIGN KEY (created_by) REFERENCES admin_profiles(admin_id)
);

CREATE TABLE IF NOT EXISTS activity_submissions (
  submission_id  SERIAL PRIMARY KEY,
  student_id     INTEGER NOT NULL,
  activity_id    INTEGER NOT NULL,
  status         VARCHAR(10) NOT NULL DEFAULT 'PENDING',
  evidence_note  TEXT,
  submitted_at   TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  verified_by    INTEGER,
  verified_at    TIMESTAMPTZ,
  review_note    TEXT,
  CONSTRAINT fk_sub_student  FOREIGN KEY (student_id)  REFERENCES student_profiles(student_id),
  CONSTRAINT fk_sub_activity FOREIGN KEY (activity_id) REFERENCES activities(activity_id),
  CONSTRAINT fk_sub_admin    FOREIGN KEY (verified_by) REFERENCES admin_profiles(admin_id),
  CONSTRAINT uq_submission_student_activity UNIQUE (student_id, activity_id),   -- one submission per student per activity
  CONSTRAINT ck_submission_status CHECK (status IN ('PENDING', 'APPROVED', 'REJECTED'))
);

CREATE TABLE IF NOT EXISTS wallets (
  wallet_id   SERIAL PRIMARY KEY,
  student_id  INTEGER NOT NULL,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT fk_wallet_student FOREIGN KEY (student_id) REFERENCES student_profiles(student_id) ON DELETE CASCADE,
  CONSTRAINT uq_wallet_student UNIQUE (student_id)                              -- one wallet per student; balance is DERIVED
);

CREATE TABLE IF NOT EXISTS rewards (
  reward_id           SERIAL PRIMARY KEY,
  reward_name         VARCHAR(120) NOT NULL,
  description         TEXT,
  required_points     INTEGER NOT NULL,
  available_quantity  INTEGER NOT NULL DEFAULT 0,
  reward_status       VARCHAR(10) NOT NULL DEFAULT 'ACTIVE',
  created_at          TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT uq_reward_name UNIQUE (reward_name),
  CONSTRAINT ck_reward_points CHECK (required_points > 0),                     -- BR-12
  CONSTRAINT ck_reward_quantity CHECK (available_quantity >= 0),
  CONSTRAINT ck_reward_status CHECK (reward_status IN ('ACTIVE', 'INACTIVE'))
);

-- The ledger: the single source of truth for every point change (NFR-03, NFR-09).
CREATE TABLE IF NOT EXISTS transactions (
  transaction_id          BIGSERIAL PRIMARY KEY,
  student_id              INTEGER NOT NULL,
  wallet_id               INTEGER NOT NULL,
  transaction_type        VARCHAR(10) NOT NULL,
  points_change           INTEGER NOT NULL,
  description             TEXT,
  activity_submission_id  INTEGER,
  created_by              INTEGER,
  transaction_date        TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT fk_txn_student    FOREIGN KEY (student_id) REFERENCES student_profiles(student_id),
  CONSTRAINT fk_txn_wallet     FOREIGN KEY (wallet_id)  REFERENCES wallets(wallet_id),
  CONSTRAINT fk_txn_submission FOREIGN KEY (activity_submission_id) REFERENCES activity_submissions(submission_id),
  CONSTRAINT fk_txn_admin      FOREIGN KEY (created_by) REFERENCES admin_profiles(admin_id),
  CONSTRAINT uq_txn_submission UNIQUE (activity_submission_id),                -- BR-03: one award per activity reference
  CONSTRAINT ck_txn_type CHECK (transaction_type IN ('EARN', 'REDEEM', 'ADJUST')),
  CONSTRAINT ck_txn_sign CHECK (
    (transaction_type = 'EARN'   AND points_change > 0) OR
    (transaction_type = 'REDEEM' AND points_change < 0) OR
    (transaction_type = 'ADJUST' AND points_change <> 0)
  ),
  CONSTRAINT ck_txn_earn_ref CHECK (transaction_type <> 'EARN' OR activity_submission_id IS NOT NULL)
);

CREATE TABLE IF NOT EXISTS redemptions (
  redemption_id   SERIAL PRIMARY KEY,
  student_id      INTEGER NOT NULL,
  reward_id       INTEGER NOT NULL,
  transaction_id  BIGINT  NOT NULL,
  points_used     INTEGER NOT NULL,
  status          VARCHAR(12) NOT NULL DEFAULT 'COMPLETED',
  request_key     VARCHAR(64) NOT NULL,                                        -- idempotency key (Gate 2, B2.2)
  redeemed_at     TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT fk_red_student FOREIGN KEY (student_id)     REFERENCES student_profiles(student_id),
  CONSTRAINT fk_red_reward  FOREIGN KEY (reward_id)      REFERENCES rewards(reward_id),
  CONSTRAINT fk_red_txn     FOREIGN KEY (transaction_id) REFERENCES transactions(transaction_id),
  CONSTRAINT uq_red_txn UNIQUE (transaction_id),
  CONSTRAINT uq_red_request UNIQUE (student_id, request_key),
  CONSTRAINT ck_red_points CHECK (points_used > 0),
  CONSTRAINT ck_red_status CHECK (status IN ('COMPLETED', 'CANCELLED'))
);

CREATE TABLE IF NOT EXISTS suspicious_alerts (
  alert_id        SERIAL PRIMARY KEY,
  transaction_id  BIGINT NOT NULL,
  rule_id         VARCHAR(10) NOT NULL,
  alert_type      VARCHAR(30) NOT NULL,
  message         TEXT NOT NULL,
  alert_status    VARCHAR(10) NOT NULL DEFAULT 'OPEN',
  created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  reviewed_by     INTEGER,
  reviewed_at     TIMESTAMPTZ,
  review_note     TEXT,
  CONSTRAINT fk_alert_txn   FOREIGN KEY (transaction_id) REFERENCES transactions(transaction_id),
  CONSTRAINT fk_alert_admin FOREIGN KEY (reviewed_by)    REFERENCES admin_profiles(admin_id),
  CONSTRAINT uq_alert_txn_rule UNIQUE (transaction_id, rule_id),
  CONSTRAINT ck_alert_status CHECK (alert_status IN ('OPEN', 'REVIEWED', 'DISMISSED'))
);

-- Indexes (Gate 2 A4.3: balance aggregation needs an index on the filter column)
CREATE INDEX IF NOT EXISTS idx_txn_student_date  ON transactions (student_id, transaction_date DESC);
CREATE INDEX IF NOT EXISTS idx_txn_wallet        ON transactions (wallet_id);
CREATE INDEX IF NOT EXISTS idx_sub_student       ON activity_submissions (student_id);
CREATE INDEX IF NOT EXISTS idx_sub_status        ON activity_submissions (status);
CREATE INDEX IF NOT EXISTS idx_red_student       ON redemptions (student_id);
CREATE INDEX IF NOT EXISTS idx_alert_status      ON suspicious_alerts (alert_status);
