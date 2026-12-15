# Replay a WebSocket chart snapshot

The `websockets.chart` callback receives an object keyed by candle open time.
Capture the first BNBBTC minute snapshot in Node, then scrub through the cache
without keeping a connection open. No credentials are needed.

Copy `capture.cjs` and `index.html` to a new directory outside the repository.
Run these commands there with Node.js 22.12+.

```sh
npm init -y
npm install vite@6 node-binance-api https://github.com/OpenByteInc/dinger-charts/releases/download/v0.1.0/dinger-charts-0.1.0.tgz
node capture.cjs
npx vite
```

Open the local URL in a WebGL 2 browser. Drag the slider back one step to
exclude the latest, potentially incomplete bar. Run the capture again to
replace `snapshot.json` with a new snapshot.

The capture serializes the cache immediately. In the browser, object keys
become numeric millisecond timestamps before sorting. Dinger Charts estimates
volume at price from the range of each minute. The slider replays candles,
not the sequence of trades inside them.
