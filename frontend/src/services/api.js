// // Single place for every backend call (Gate 2 A5: frontend/src/services/api).
// const BASE = import.meta.env.VITE_API_URL || '/api';
// const TOKEN_KEY = 'srs_token';

// export const tokenStore = {
//   get: () => localStorage.getItem(TOKEN_KEY),
//   set: (t) => localStorage.setItem(TOKEN_KEY, t),
//   clear: () => localStorage.removeItem(TOKEN_KEY)
// };

// export class ApiError extends Error {
//   constructor(message, { status = 0, code = 'ERROR', ruleId, violations } = {}) {
//     super(message);
//     this.status = status;
//     this.code = code;
//     this.ruleId = ruleId;
//     this.violations = violations;
//   }
// }

// const qs = (params = {}) => {
//   const p = new URLSearchParams();
//   Object.entries(params).forEach(([k, v]) => {
//     if (v !== undefined && v !== null && v !== '') p.append(k, v);
//   });
//   const s = p.toString();
//   return s ? `?${s}` : '';
// };

// async function request(path, { method = 'GET', body, params } = {}) {
//   const token = tokenStore.get();
//   let res;
//   try {
//     res = await fetch(`${BASE}${path}${qs(params)}`, {
//       method,
//       headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
//       body: body !== undefined ? JSON.stringify(body) : undefined
//     });
//   } catch {
//     throw new ApiError('Cannot reach the server. Make sure the backend is running.', { code: 'NETWORK' });
//   }
//   let json = null;
//   try { json = await res.json(); } catch { /* non-JSON response */ }
//   if (!res.ok || !json || json.success !== true) {
//     if (res.status === 401 && token) window.dispatchEvent(new Event('auth:expired'));
//     const e = json && json.error;
//     throw new ApiError((e && e.message) || `Request failed (${res.status}).`, {
//       status: res.status, code: e && e.code, ruleId: e && e.ruleId, violations: e && e.violations
//     });
//   }
//   return json; // { success, data, message?, warnings? }
// }

// const d = async (promise) => (await promise).data;

// export const api = {
//   // auth
//   login: (body) => request('/auth/login', { method: 'POST', body }),
//   register: (body) => request('/auth/register', { method: 'POST', body }),
//   me: () => d(request('/auth/me')),

//   // activities, submissions, point rules
//   listActivities: () => d(request('/activities')),
//   createActivity: (body) => request('/activities', { method: 'POST', body }),
//   updateActivity: (id, body) => request(`/activities/${id}`, { method: 'PUT', body }),
//   deleteActivity: (id) => request(`/activities/${id}`, { method: 'DELETE' }),
//   submitActivity: (body) => request('/activities/submissions', { method: 'POST', body }),
//   mySubmissions: () => d(request('/activities/submissions/mine')),
//   listSubmissions: (params) => d(request('/activities/submissions', { params })),
//   reviewSubmission: (id, body) => request(`/activities/submissions/${id}/review`, { method: 'POST', body }),
//   listPointRules: () => d(request('/point-rules')),
//   createPointRule: (body) => request('/point-rules', { method: 'POST', body }),
//   updatePointRule: (id, body) => request(`/point-rules/${id}`, { method: 'PUT', body }),

//   // wallet + ledger
//   wallet: () => d(request('/wallet')),
//   myTransactions: (params) => d(request('/transactions/mine', { params })),
//   allTransactions: (params) => d(request('/transactions', { params })),
//   adjustPoints: (body) => request('/transactions/adjust', { method: 'POST', body }),

//   // rewards + redemptions
//   listRewards: () => d(request('/rewards')),
//   createReward: (body) => request('/rewards', { method: 'POST', body }),
//   updateReward: (id, body) => request(`/rewards/${id}`, { method: 'PUT', body }),
//   redeem: (id, request_key) => request(`/rewards/${id}/redeem`, { method: 'POST', body: { request_key } }),
//   myRedemptions: () => d(request('/redemptions/mine')),

//   // alerts + admin
//   listAlerts: (params) => d(request('/alerts', { params })),
//   reviewAlert: (id, body) => request(`/alerts/${id}/review`, { method: 'POST', body }),
//   dashboard: () => d(request('/admin/dashboard')),
//   listStudents: () => d(request('/admin/students')),
//   setStudentStatus: (studentId, account_status) =>
//     request(`/admin/students/${studentId}/status`, { method: 'PATCH', body: { account_status } })
// };

// Single place for every backend call.
const BASE = import.meta.env.VITE_API_URL || '/api';
const TOKEN_KEY = 'srs_token';

export const tokenStore = {
  get: () => localStorage.getItem(TOKEN_KEY),
  set: (t) => localStorage.setItem(TOKEN_KEY, t),
  clear: () => localStorage.removeItem(TOKEN_KEY)
};

export class ApiError extends Error {
  constructor(message, { status = 0, code = 'ERROR', ruleId, violations } = {}) {
    super(message);
    this.status = status;
    this.code = code;
    this.ruleId = ruleId;
    this.violations = violations;
  }
}

const qs = (params = {}) => {
  const p = new URLSearchParams();

  Object.entries(params).forEach(([k, v]) => {
    if (v !== undefined && v !== null && v !== '') {
      p.append(k, v);
    }
  });

  const s = p.toString();
  return s ? `?${s}` : '';
};

async function request(path, { method = 'GET', body, params } = {}) {
  const token = tokenStore.get();

  let res;

  try {
    res = await fetch(`${BASE}${path}${qs(params)}`, {
      method,
      headers: {
        'Content-Type': 'application/json',
        ...(token ? { Authorization: `Bearer ${token}` } : {})
      },
      body: body !== undefined ? JSON.stringify(body) : undefined
    });
  } catch {
    throw new ApiError(
      'Cannot reach the server. Make sure the backend is running.',
      { code: 'NETWORK' }
    );
  }

  let json = null;

  try {
    json = await res.json();
  } catch {
    // Non-JSON response.
  }

  if (!res.ok || !json || json.success !== true) {
    if (res.status === 401 && token) {
      window.dispatchEvent(new Event('auth:expired'));
    }

    const e = json && json.error;

    throw new ApiError(
      (e && e.message) || `Request failed (${res.status}).`,
      {
        status: res.status,
        code: e && e.code,
        ruleId: e && e.ruleId,
        violations: e && e.violations
      }
    );
  }

  return json;
}

const d = async (promise) => (await promise).data;

export const api = {
  // Authentication
  login: (body) =>
    request('/auth/login', { method: 'POST', body }),

  register: (body) =>
    request('/auth/register', { method: 'POST', body }),

  me: () =>
    d(request('/auth/me')),

  // Profile management
  updateProfile: (body) =>
    d(request('/auth/profile', { method: 'PATCH', body })),

  changePassword: (body) =>
    request('/auth/password', { method: 'PATCH', body }),

  // Activities, submissions and point rules
  listActivities: () =>
    d(request('/activities')),

  createActivity: (body) =>
    request('/activities', { method: 'POST', body }),

  updateActivity: (id, body) =>
    request(`/activities/${id}`, { method: 'PUT', body }),

  deleteActivity: (id) =>
    request(`/activities/${id}`, { method: 'DELETE' }),

  submitActivity: (body) =>
    request('/activities/submissions', { method: 'POST', body }),

  mySubmissions: () =>
    d(request('/activities/submissions/mine')),

  listSubmissions: (params) =>
    d(request('/activities/submissions', { params })),

  reviewSubmission: (id, body) =>
    request(`/activities/submissions/${id}/review`, {
      method: 'POST',
      body
    }),

  listPointRules: () =>
    d(request('/point-rules')),

  createPointRule: (body) =>
    request('/point-rules', { method: 'POST', body }),

  updatePointRule: (id, body) =>
    request(`/point-rules/${id}`, { method: 'PUT', body }),

  // Wallet and ledger
  wallet: () =>
    d(request('/wallet')),

  myTransactions: (params) =>
    d(request('/transactions/mine', { params })),

  allTransactions: (params) =>
    d(request('/transactions', { params })),

  adjustPoints: (body) =>
    request('/transactions/adjust', { method: 'POST', body }),

  // Rewards and redemptions
  listRewards: () =>
    d(request('/rewards')),

  createReward: (body) =>
    request('/rewards', { method: 'POST', body }),

  updateReward: (id, body) =>
    request(`/rewards/${id}`, { method: 'PUT', body }),

  redeem: (id, request_key) =>
    request(`/rewards/${id}/redeem`, {
      method: 'POST',
      body: { request_key }
    }),

  myRedemptions: () =>
    d(request('/redemptions/mine')),

  // Alerts and administration
  listAlerts: (params) =>
    d(request('/alerts', { params })),

  reviewAlert: (id, body) =>
    request(`/alerts/${id}/review`, { method: 'POST', body }),

  dashboard: () =>
    d(request('/admin/dashboard')),

  listStudents: () =>
    d(request('/admin/students')),

  setStudentStatus: (studentId, account_status) =>
    request(`/admin/students/${studentId}/status`, {
      method: 'PATCH',
      body: { account_status }
    })
};
