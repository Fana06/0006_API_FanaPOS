/**
 * Sends a standardized JSON success response (REQ-11, REQ-13).
 */
function sendSuccess(res, { statusCode = 200, message = 'Berhasil', data = null, meta = null } = {}) {
  const payload = {
    success: true,
    message,
  };

  if (data !== null && data !== undefined) {
    payload.data = data;
  }

  if (meta !== null && meta !== undefined) {
    payload.meta = meta;
  }

  return res.status(statusCode).json(payload);
}

module.exports = {
  sendSuccess,
};
