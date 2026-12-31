import Binance from '../src/node-binance-api';
import { assert } from 'chai';
import WebSocket from 'ws';

const wait = (ms: number) => new Promise(resolve => setTimeout(resolve, ms));

// the three stream families share the same lifecycle but keep separate state
const families = [
    { name: 'spot', subscribe: 'subscribe', terminate: 'terminate', list: 'subscriptions', timer: 'socketHeartbeatInterval' },
    { name: 'futures', subscribe: 'futuresSubscribeSingle', terminate: 'futuresTerminate', list: 'futuresSubscriptions', timer: 'futuresSocketHeartbeatInterval' },
    { name: 'delivery', subscribe: 'deliverySubscribeSingle', terminate: 'deliveryTerminate', list: 'deliverySubscriptions', timer: 'deliverySocketHeartbeatInterval' },
];

describe('websocket lifecycle (local server, no network)', function () {
    let server: any;
    let binance: any;
    let pings: number;

    beforeEach(async function () {
        delete process.env.https_proxy;
        delete process.env.socks_proxy;
        pings = 0;
        server = new WebSocket.Server({ port: 0 });
        server.on('connection', ws => ws.on('ping', () => { pings++; }));
        await new Promise(resolve => server.once('listening', resolve));
        const base = `ws://127.0.0.1:${server.address().port}/`;
        binance = new Binance({ log: () => {} } as any);
        binance.getStreamUrl = () => base + 'spot/';
        binance.getFStreamSingleUrl = () => base + 'futures/';
        binance.getDStreamSingleUrl = () => base + 'delivery/';
    });

    afterEach(function () {
        for (const { timer } of families) clearInterval(binance[timer]);
        for (const client of server.clients) client.terminate();
        server.close();
    });

    const open = (family, endpoint = 'btcusd_perp@aggTrade') => new Promise<any>(resolve => {
        const ws = family.name === 'spot'
            ? binance.subscribe(endpoint, () => {}, undefined, () => resolve(ws))
            : binance[family.subscribe](endpoint, () => {}, { openCallback: () => resolve(ws) });
    });

    for (const family of families) {
        it(`${family.name}: registers the socket and terminates it by url`, async function () {
            const ws = await open(family);
            assert.strictEqual(binance[family.list][ws.url], ws);
            const closed = new Promise(resolve => ws.once('close', resolve));
            binance[family.terminate](ws.url);
            await closed;
            assert.isEmpty(binance[family.list]);
        });

        it(`${family.name}: the heartbeat pings live sockets and drops dead ones`, async function () {
            binance.heartBeatInterval = 40;
            const ws = await open(family);
            await wait(150);
            assert.isAtLeast(pings, 2);
            assert.equal(ws.readyState, 1);
            ws.removeAllListeners('pong'); // the server stops answering
            const closed = new Promise(resolve => ws.once('close', resolve));
            await closed;
        });

        it(`${family.name}: closing a replaced socket keeps the new one registered`, async function () {
            const first = await open(family);
            const second = await open(family);
            const closed = new Promise(resolve => first.once('close', resolve));
            first.terminate();
            await closed;
            assert.strictEqual(binance[family.list][second.url], second);
        });
    }

    it('closing one family leaves the heartbeat of the others running', async function () {
        binance.heartBeatInterval = 40;
        const spot = await open(families[0]);
        await open(families[1]);
        const closed = new Promise(resolve => spot.once('close', resolve));
        spot.terminate();
        await closed;
        pings = 0;
        await wait(150);
        assert.isAtLeast(pings, 2, 'futures socket is no longer pinged');
    });
});
