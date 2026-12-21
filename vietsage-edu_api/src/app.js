const http = require('node:http');
const { sendJson } = require('./helper/http');
const { requestId } = require('./middleware/request-id');
const { errorHandler } = require('./middleware/error-handler');
const { createRouter } = require('./router/router');

function createApp(config) {
  const route = createRouter(config.apiPrefix);

  return http.createServer((req, res) => {
    try {
      requestId(req, res);
      if (route(req, res, { sendJson })) return;
      sendJson(res, 404, { success: false, error: 'Route not found' });
    } catch (error) {
      errorHandler(error, req, res);
    }
  });
}

module.exports = { createApp };
