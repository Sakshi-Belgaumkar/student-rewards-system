// Demo data. Users, rules, activities and rewards are inserted directly; submissions, approvals,
// redemptions and adjustments go through the real SERVICE layer so every ledger row is created by
// the same rule-checked code paths the application uses.
import bcrypt from 'bcryptjs';
import { pathToFileURL } from 'node:url';
import { pool, withTransaction } from '../config/database.js';
import * as activities from '../modules/activities/activity.service.js';
import * as ledger from '../modules/ledger/ledger.service.js';
import { redeemReward } from '../modules/rewards/redemption.service.js';

export const DEMO_ADMIN = { email: 'admin@college.edu', password: 'Admin@123' };
export const DEMO_STUDENT_PASSWORD = 'Student@123';

const STUDENTS = [
  { name: 'Sanika Jog', email: 'sanika@college.edu', reg: '01FE24BCA137', year: 2 },
  { name: 'Sakshi Belgaumkar', email: 'sakshi@college.edu', reg: '01FE24BCA155', year: 2 },
  { name: 'Aarav Patil', email: 'aarav@college.edu', reg: '01FE24BCA101', year: 2 },
  { name: 'Diya Naik', email: 'diya@college.edu', reg: '01FE24BCA112', year: 1 },
  { name: 'Rohan Desai', email: 'rohan@college.edu', reg: '01FE24BCA120', year: 3 }
];

const RULES = [
  ['Volunteering', 50, true],
  ['Competition Participation', 100, true],
  ['Cultural Programme', 40, false],
  ['Technical Event', 75, false],
  ['Workshop Attendance', 20, false],
  ['National Level Achievement', 600, true]
];

const ACTIVITIES = [
  ['Blood Donation Camp', 'Volunteering', '2026-08-14', 'Volunteer support at the annual blood donation camp.'],
  ['Smart India Hackathon - College Round', 'Competition Participation', '2026-09-05', 'Internal round of the Smart India Hackathon.'],
  ['Annual Cultural Fest - Dance Performance', 'Cultural Programme', '2026-09-20', 'Performance in the annual cultural fest.'],
  ['Web Development Workshop', 'Workshop Attendance', '2026-10-03', 'Full-day hands-on workshop.'],
  ['Tech Symposium - Paper Presentation', 'Technical Event', '2026-10-10', 'Presented a paper at the department symposium.'],
  ['National Level Hackathon - Winner', 'National Level Achievement', '2026-10-25', 'Winning team at a national level hackathon.'],
  ['Tree Plantation Drive', 'Volunteering', '2026-11-02', 'Campus tree plantation drive.'],
  ['Inter-college Quiz', 'Competition Participation', '2026-11-08', 'Represented the college in the inter-college quiz.']
];

const REWARDS = [
  ['Canteen Coupon', 'Free snack at the college canteen.', 50, 25, 'ACTIVE'],
  ['Stationery Kit', 'Notebook, pens and highlighters.', 80, 15, 'ACTIVE'],
  ['Library Fine Waiver', 'Waives one library late-return fine.', 100, 10, 'ACTIVE'],
  ['Event Pass - Cultural Night', 'Front-row pass to the cultural night.', 120, 0, 'ACTIVE'],
  ['College T-Shirt', 'Official college merchandise T-shirt.', 150, 8, 'ACTIVE'],
  ['Framed Certificate of Appreciation', 'Signed certificate presented by the Head of Department.', 200, 5, 'ACTIVE'],
  ['Campus Cafe Voucher (retired)', 'No longer offered.', 60, 10, 'INACTIVE']
];

export async function runSeed() {
  const { rows } = await pool.query('SELECT COUNT(*)::int AS n FROM users');
  if (rows[0].n > 0) {
    console.log('[seed] Skipped: the database already contains users. Run "npm run db:reset" to start fresh.');
    return false;
  }

  const adminHash = await bcrypt.hash(DEMO_ADMIN.password, 10);
  const studentHash = await bcrypt.hash(DEMO_STUDENT_PASSWORD, 10);

  const ids = await withTransaction(async (c) => {
    const au = await c.query(
      `INSERT INTO users (full_name, email, password_hash, role) VALUES ($1,$2,$3,'ADMIN') RETURNING user_id`,
      ['Prof. Rashmi Hiremath', DEMO_ADMIN.email, adminHash]
    );
    const ap = await c.query(
      `INSERT INTO admin_profiles (user_id, designation) VALUES ($1,'Student Coordinator') RETURNING admin_id`,
      [au.rows[0].user_id]
    );
    const studentIds = [];
    for (const s of STUDENTS) {
      const u = await c.query(
        `INSERT INTO users (full_name, email, password_hash, role) VALUES ($1,$2,$3,'STUDENT') RETURNING user_id`,
        [s.name, s.email, studentHash]
      );
      const sp = await c.query(
        `INSERT INTO student_profiles (user_id, register_number, department, study_year)
         VALUES ($1,$2,'Bachelor in Computer Application',$3) RETURNING student_id`,
        [u.rows[0].user_id, s.reg, s.year]
      );
      await c.query('INSERT INTO wallets (student_id) VALUES ($1)', [sp.rows[0].student_id]);
      studentIds.push(sp.rows[0].student_id);
    }
    const ruleIds = {};
    for (const [type, pts, evidence] of RULES) {
      const r = await c.query(
        `INSERT INTO point_rules (activity_type, points_value, evidence_expected) VALUES ($1,$2,$3) RETURNING rule_id`,
        [type, pts, evidence]
      );
      ruleIds[type] = r.rows[0].rule_id;
    }
    const activityIds = [];
    for (const [name, type, date, desc] of ACTIVITIES) {
      const a = await c.query(
        `INSERT INTO activities (activity_name, activity_type, activity_date, description, rule_id, created_by)
         VALUES ($1,$2,$3,$4,$5,$6) RETURNING activity_id`,
        [name, type, date, desc, ruleIds[type], ap.rows[0].admin_id]
      );
      activityIds.push(a.rows[0].activity_id);
    }
    const rewardIds = [];
    for (const [name, desc, cost, qty, status] of REWARDS) {
      const r = await c.query(
        `INSERT INTO rewards (reward_name, description, required_points, available_quantity, reward_status)
         VALUES ($1,$2,$3,$4,$5) RETURNING reward_id`,
        [name, desc, cost, qty, status]
      );
      rewardIds.push(r.rows[0].reward_id);
    }
    return { adminId: ap.rows[0].admin_id, studentIds, activityIds, rewardIds };
  });

  const { adminId, studentIds: S, activityIds: A, rewardIds: R } = ids;

  // [student index, activity index, evidence note, decision (null = leave pending), review note]
  const plan = [
    [0, 0, 'Certificate issued by the Red Cross volunteer coordinator.', 'APPROVE', 'Verified with camp coordinator.'],
    [0, 4, 'Slides: drive.example/sanika-symposium', 'APPROVE', 'Verified with department.'],
    [0, 1, 'Participation certificate attached in the team folder.', 'APPROVE', null],
    [0, 7, 'Quiz team sheet signed by the faculty coordinator.', null, null],
    [1, 2, 'Photos from the performance and the event programme.', 'APPROVE', null],
    [1, 3, null, 'APPROVE', null],
    [1, 5, null, 'APPROVE', 'Winner list confirmed by organisers.'],       // 600 pts, no evidence -> BR-09 + BR-11 alerts
    [1, 6, 'Plantation drive attendance sheet.', null, null],
    [2, 0, 'Volunteer ID card photo.', 'APPROVE', null],
    [2, 3, null, null, null],
    [3, 1, 'Entry confirmation email.', 'REJECT', 'Participation could not be verified.'],
    [3, 4, 'Programme schedule listing my session.', null, null],
    [4, 2, 'Group performance video link.', 'APPROVE', null],
    [4, 6, 'Attendance sheet scan.', null, null]
  ];
  for (const [si, ai, evidence, decision, note] of plan) {
    const { submission } = await activities.submitActivity(S[si], { activity_id: A[ai], evidence_note: evidence });
    if (decision) await activities.reviewSubmission(adminId, submission.submission_id, { decision, note });
  }

  await ledger.adjustPoints(adminId, { student_id: S[4], points_change: 10, description: 'Bonus for helping at the registration desk' });
  await redeemReward({ studentId: S[0], rewardId: R[0], requestKey: 'seed-sanika-canteen-01' });
  await redeemReward({ studentId: S[1], rewardId: R[4], requestKey: 'seed-sakshi-tshirt-001' });

  console.log('[seed] Demo data created.');
  console.log(`        Admin:    ${DEMO_ADMIN.email} / ${DEMO_ADMIN.password}`);
  console.log('        Students: sanika@college.edu, sakshi@college.edu, aarav@college.edu, diya@college.edu, rohan@college.edu');
  console.log(`                  password for all students: ${DEMO_STUDENT_PASSWORD}`);
  return true;
}

// Allow:  node src/database/seed.js
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try {
    await runSeed();
  } catch (err) {
    console.error('[seed] Failed:', err.message);
    process.exitCode = 1;
  } finally {
    await pool.end();
  }
}
