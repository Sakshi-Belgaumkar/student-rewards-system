// import * as service from './auth.service.js';
// import { sendOk } from '../../utils/response.js';

// export const register = async (req, res) =>
//   sendOk(res, await service.register(req.body), { status: 201, message: 'Account created successfully.' });
// export const login = async (req, res) => sendOk(res, await service.login(req.body), { message: 'Signed in.' });
// export const me = async (req, res) => sendOk(res, await service.getProfile(req.user.userId));

import * as service from './auth.service.js';
import { sendOk } from '../../utils/response.js';

export const register = async (req, res) =>
  sendOk(res, await service.register(req.body), {
    status: 201,
    message: 'Account created successfully.'
  });

export const login = async (req, res) =>
  sendOk(res, await service.login(req.body), {
    message: 'Signed in.'
  });

export const me = async (req, res) =>
  sendOk(res, await service.getProfile(req.user.userId));

export const updateProfile = async (req, res) =>
  sendOk(res, await service.updateProfile(req.user.userId, req.body), {
    message: 'Profile updated successfully.'
  });

export const changePassword = async (req, res) =>
  sendOk(res, await service.changePassword(req.user.userId, req.body), {
    message: 'Password changed successfully.'
  });