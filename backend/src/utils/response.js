export function sendOk(res, data, { status = 200, message, warnings } = {}) {
  const body = { success: true, data };
  if (message) body.message = message;
  if (warnings && warnings.length) body.warnings = warnings;
  return res.status(status).json(body);
}
