function getHealth() {
  return {
    status: 'ok',
    service: 'vietsage-edu-api',
    database: 'deferred',
    timestamp: new Date().toISOString(),
  };
}

module.exports = { getHealth };
