const { pool } = require('../db');

async function fetchRate() {
  try {
    const res = await fetch('https://api.exchangerate.host/latest?base=USD&symbols=TRY');
    if (!res.ok) return;
    const data = await res.json();
    const rate = data && data.rates && data.rates.TRY ? Number(data.rates.TRY) : null;
    if (!rate) return;
    await pool.query(
      'INSERT INTO ExchangeRate(pair, rate, source, fetched_at) VALUES (?,?,?,CURRENT_TIMESTAMP)',
      ['USDTRY', rate, 'exchangerate.host']
    );
  } catch (e) {}
}

function startRateJob() {
  fetchRate();
  setInterval(fetchRate, 15 * 60 * 1000);
}

module.exports = { startRateJob };
