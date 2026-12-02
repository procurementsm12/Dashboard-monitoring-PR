/* =========================================================
   PR MONITORING DASHBOARD — SERVER (Express)
   ========================================================= */

'use strict';

const path = require('path');
const express = require('express');
const { createRouter } = require('./src/routes');

const app = express();
const PORT = process.env.PORT || 3000;

app.disable('x-powered-by');
app.use(express.json({ limit: '5mb' }));
app.use('/api', createRouter());
app.use(express.static(path.join(__dirname, 'public')));
app.get('*', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

if (require.main === module) {
  app.listen(PORT, () => {
    console.log(`PR Monitoring Dashboard berjalan di http://localhost:${PORT}`);
  });
}

module.exports = { app };
