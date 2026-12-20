'use strict';
const http = require('node:http');
const { Client } = require('pg');
const hours = require('./hours.cjs');

function handler(db) {
  return async (req, res) => {
    res.setHeader('content-type', 'application/json');
    if (req.method === 'GET' && req.url === '/') return res.end('{"ready":true}');
    const route = /^\/extend\/(\d{1,2})$/.exec(req.url);
    if (req.method !== 'POST' || !route || Number(route[1]) === 0) {
      res.statusCode = 404;
      return res.end('{"saved":false}');
    }
    try {
      await db.query('INSERT INTO extensions(hours) VALUES ($1)', [hours(Number(route[1]))]);
      res.end('{"saved":true}');
    } catch {
      res.statusCode = 500;
      res.end('{"saved":false}');
    }
  };
}

if (require.main === module) {
  const url = new URL(process.env.DATABASE_URL);
  const port = Number(process.env.PORT);
  if (!['postgresql:', 'postgres:'].includes(url.protocol) || url.hostname !== '127.0.0.1' ||
      url.searchParams.has('host') || !process.env.VIBERAVEN_LOCAL || !Number.isInteger(port) || port < 1) {
    throw Error('Use the example only with the disposable VibeRaven app runner.');
  }
  const db = new Client({ connectionString: url.href });
  db.connect().then(() => http.createServer(handler(db)).listen(port, '127.0.0.1'));
}

module.exports = handler;
