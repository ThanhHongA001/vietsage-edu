const crypto = require('node:crypto');

function requestId(req, res) {
  const id = req.headers['x-request-id'] || crypto.randomUUID();
  req.requestId = id;
  res.setHeader('x-request-id', id);
}

module.exports = { requestId };
