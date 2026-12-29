import { badRequest } from './errors.js';

export const isBlank = (v) => v === undefined || v === null || (typeof v === 'string' && v.trim() === '');

export function reqString(value, field, { max = 255, min = 1 } = {}) {
  if (typeof value !== 'string' || value.trim().length < min) throw badRequest(`${field} is required.`);
  const v = value.trim();
  if (v.length > max) throw badRequest(`${field} must be at most ${max} characters.`);
  return v;
}

export function optString(value, field, { max = 1000 } = {}) {
  if (isBlank(value)) return null;
  if (typeof value !== 'string') throw badRequest(`${field} must be text.`);
  const v = value.trim();
  if (v.length > max) throw badRequest(`${field} must be at most ${max} characters.`);
  return v;
}

export function parseId(value, field = 'ID') {
  const n = typeof value === 'string' && value.trim() !== '' ? Number(value) : value;
  if (typeof n !== 'number' || !Number.isInteger(n) || n <= 0) throw badRequest(`${field} is invalid.`);
  return n;
}

export function parseIntField(value, field, { min = -Infinity, max = Infinity } = {}) {
  const n = typeof value === 'string' && /^-?\d+$/.test(value.trim()) ? Number(value) : value;
  if (typeof n !== 'number' || !Number.isInteger(n)) throw badRequest(`${field} must be a whole number.`);
  if (n < min || n > max) throw badRequest(`${field} must be between ${min} and ${max}.`);
  return n;
}

export function parseDate(value, field) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    throw badRequest(`${field} must be a valid date (YYYY-MM-DD).`);
  }
  const d = new Date(`${value}T00:00:00Z`);
  if (Number.isNaN(d.getTime()) || d.toISOString().slice(0, 10) !== value) {
    throw badRequest(`${field} must be a valid date (YYYY-MM-DD).`);
  }
  return value;
}

export function parseEnum(value, field, allowed) {
  if (!allowed.includes(value)) throw badRequest(`${field} must be one of: ${allowed.join(', ')}.`);
  return value;
}

export function parseEmail(value) {
  const v = reqString(value, 'Email', { max: 150 }).toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v)) throw badRequest('Enter a valid email address.');
  return v;
}

export function parsePassword(value) {
  if (typeof value !== 'string' || value.length < 8 || !/[A-Za-z]/.test(value) || !/\d/.test(value)) {
    throw badRequest('Password must be at least 8 characters and contain a letter and a number.');
  }
  if (value.length > 72) throw badRequest('Password must be at most 72 characters.');
  return value;
}

export function parsePaging(query, { defaultLimit = 50, maxLimit = 200 } = {}) {
  let limit = query.limit === undefined ? defaultLimit : Number(query.limit);
  let offset = query.offset === undefined ? 0 : Number(query.offset);
  if (!Number.isInteger(limit) || limit < 1) limit = defaultLimit;
  if (!Number.isInteger(offset) || offset < 0) offset = 0;
  return { limit: Math.min(limit, maxLimit), offset };
}
