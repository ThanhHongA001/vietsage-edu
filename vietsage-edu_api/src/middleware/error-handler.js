const { sendJson } = require('../helper/http');

function errorHandler(error, req, res) {
  const statusCode = Number(error.statusCode) || 500;
  sendJson(res, statusCode, {
    success: false,
    request_id: req.requestId,
    error: statusCode >= 500 ? 'Internal server error' : error.message,
  });
}

module.exports = { errorHandler };
