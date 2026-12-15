const { writeFileSync } = require('node:fs');
const { join } = require('node:path');
const Binance = require('node-binance-api');

const binance = new Binance({ reconnect: false });
const endpoint = binance.websockets.chart('BNBBTC', '1m', (symbol, interval, cache) => {
  // Save the initial synchronized cache before subsequent messages mutate it.
  binance.websockets.terminate(endpoint);
  if (!Object.keys(cache).length) throw new Error('Empty chart cache');
  writeFileSync(join(__dirname, 'snapshot.json'), JSON.stringify({ symbol, interval, cache }));
}, 120);
