const { getHealth } = require('../services/health.service');

function healthController(_req, res, helpers) {
  helpers.sendJson(res, 200, { success: true, data: getHealth() });
}

module.exports = { healthController };
