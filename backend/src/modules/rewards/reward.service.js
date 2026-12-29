// Reward catalogue management (FR-08, FR-11, BR-12).
import { pool } from '../../config/database.js';
import * as repo from './reward.repository.js';
import { badRequest, notFound, ruleViolation } from '../../utils/errors.js';
import { reqString, optString, parseId, parseIntField, parseEnum } from '../../utils/validators.js';
import { validateRewardCost } from '../../rules/ruleEngine.js';
import { MAX_POINTS } from '../../config/rulesConfig.js';

function parseRewardBody(body = {}) {
  const reward_name = reqString(body.reward_name, 'Reward name', { max: 120 });
  const description = optString(body.description, 'Description', { max: 500 });

  const rawCost = typeof body.required_points === 'string' ? body.required_points.trim() : body.required_points;
  const violations = validateRewardCost(rawCost);
  if (violations.length) throw ruleViolation(violations);                  // BR-12
  const required_points = Number(String(rawCost));
  if (required_points > MAX_POINTS) throw badRequest(`Reward cost must not exceed ${MAX_POINTS.toLocaleString('en-US')}.`);

  const available_quantity = parseIntField(body.available_quantity ?? 0, 'Available quantity', { min: 0, max: 100000 });
  const reward_status = parseEnum(body.reward_status || 'ACTIVE', 'Status', ['ACTIVE', 'INACTIVE']);
  return { reward_name, description, required_points, available_quantity, reward_status };
}

/** FR-08: students see ACTIVE rewards (with availability); administrators see everything. */
export const listRewards = (role) => repo.listRewards(pool, { onlyActive: role !== 'ADMIN' });

export async function createReward(body) {
  const id = await repo.insertReward(pool, parseRewardBody(body));
  return repo.getReward(pool, id);
}

export async function updateReward(idRaw, body) {
  const id = parseId(idRaw, 'Reward');
  if (!(await repo.updateReward(pool, id, parseRewardBody(body)))) throw notFound('Reward not found.');
  return repo.getReward(pool, id);
}
