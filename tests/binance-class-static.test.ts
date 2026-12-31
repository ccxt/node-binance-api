import Binance from '../src/node-binance-api';
import { assert } from 'chai';
import util from 'util';
import nock from 'nock';

const binance = new Binance({
    APIKEY: 'XXXXXXXXXXXXXXXXXXXXXXX',
    APISECRET: 'YYYYYYYYYYYYYYYYYYYYYY',
})


function urlToObject(queryString) {
    const params = new URLSearchParams(queryString);
    const obj = Object.fromEntries(params.entries());
    return obj;
}

describe( 'Info about the last response', function () {

    const response = ( status, url, headers ) => Object.defineProperty( new Response( '{}', { status, headers } ), 'url', { value: url } )

    it( 'usedWeight, orderCount, lastURL and futuresLatency are read from the response', async function () {
        const b = new Binance()
        await b.reqHandler( response( 200, 'https://fapi.binance.com/fapi/v1/time', {
            'X-MBX-USED-WEIGHT-1M': '42',
            'X-MBX-ORDER-COUNT-10S': '3',
            'X-MBX-ORDER-COUNT-1M': '7',
            'x-response-time': '2ms',
        }))
        assert.equal( b.usedWeight(), 42 )
        assert.equal( b.orderCount(), 7 )
        assert.equal( b.getInfo().orderCount10s, 3 )
        assert.equal( b.futuresLatency(), '2ms' )
        assert.equal( b.statusCode(), 200 )
        assert.equal( b.lastURL(), 'https://fapi.binance.com/fapi/v1/time' )
    })

    it( 'they are also updated when Binance answers with an error', async function () {
        const b = new Binance()
        let failed = false
        try {
            await b.reqHandler( response( 429, 'https://api.binance.com/api/v3/time', { 'x-mbx-used-weight-1m': '6001' } ))
        } catch (e) {
            failed = true
        }
        assert.isTrue( failed )
        assert.equal( b.usedWeight(), 6001 )
        assert.equal( b.statusCode(), 429 )
    })

})

describe( 'Static tests', async function () {

    let interceptedUrl = null;
    let interceptedBody = null;

    beforeEach(() => {

        interceptedUrl = null;
        interceptedBody = null;
        nock(/.*/)
            .get(/.*/)
            .reply(200, function (uri, requestBody) {
                interceptedUrl =  `${this.req.options.proto}://${this.req.options.hostname}${uri}`;
                interceptedBody = requestBody; // Capture the request body
                return { success: true };
            });
        nock(/.*/)
            .post(/.*/)
            .reply(200, function (uri, requestBody) {
                interceptedUrl =  `${this.req.options.proto}://${this.req.options.hostname}${uri}`;
                interceptedBody = requestBody; // Capture the request body
                return { success: true };
            });
        nock(/.*/)
            .delete(/.*/)
            .reply(200, function (uri, requestBody) {
                interceptedUrl =  `${this.req.options.proto}://${this.req.options.hostname}${uri}`;
                interceptedBody = requestBody; // Capture the request body
                return { success: true };
            });
    });

    it( 'FetchTicker', async function ( ) {
        await binance.prices( 'BNBBTC' )
        assert.equal( interceptedUrl, 'https://api.binance.com/api/v3/ticker/price?symbol=BNBBTC' )
    })

    it( 'FetchOrderBook', async function ( ) {
        await binance.depth( 'BTCUSDT' )
        assert.equal( interceptedUrl, 'https://api.binance.com/api/v3/depth?symbol=BTCUSDT&limit=100' )

    })

    it( 'Futures OrderBook', async function ( ) {
        await binance.futuresDepth( 'BTCUSDT' )
        assert.equal( interceptedUrl, 'https://fapi.binance.com/fapi/v1/depth?symbol=BTCUSDT' )

    })

    it( 'OHLCVS', async function ( ) {
        try {
            await binance.candlesticks( 'BTCUSDT' )
        } catch (e) {
            // console.log(e)
        }
        assert.equal( interceptedUrl, 'https://api.binance.com/api/v3/klines?symbol=BTCUSDT&interval=5m&limit=500' )

    })

    it( 'Futures OHLCVS', async function ( ) {
        try {
            await binance.futuresCandles( 'BTCUSDT' )
        } catch (e) {
            // console.log(e)
        }
        assert.equal( interceptedUrl, 'https://fapi.binance.com/fapi/v1/klines?symbol=BTCUSDT&interval=30m' )

    })

    it( 'Recent Trades', async function ( ) {
        try {
            await binance.recentTrades( 'BTCUSDT' )
        } catch (e) {
            // console.log(e)
        }
        assert.equal( interceptedUrl, 'https://api.binance.com/api/v3/trades?symbol=BTCUSDT&limit=500' )
    })

    it( 'Agg Trades', async function ( ) {
        try {
            await binance.aggTrades( 'BTCUSDT' )
        } catch (e) {
            // console.log(e)
        }
        assert.equal( interceptedUrl, 'https://api.binance.com/api/v3/aggTrades?symbol=BTCUSDT' )

    })

    it( 'FuturesTrades', async function ( ) {
        await binance.futuresTrades( 'BTCUSDT' )
        assert.equal( interceptedUrl, 'https://fapi.binance.com/fapi/v1/trades?symbol=BTCUSDT' )
    })

    it( 'FuturesAggTrades', async function ( ) {
        try {
            await binance.futuresAggTrades( 'BTCUSDT' )
        } catch (e) {
            // console.log(e)
        }
        assert.equal( interceptedUrl, 'https://fapi.binance.com/fapi/v1/aggTrades?symbol=BTCUSDT' )
    })

    it( 'PositionRisk V3', async function ( ) {
        await binance.futuresPositionRisk()
        assert.isTrue( interceptedUrl.startsWith('https://fapi.binance.com/fapi/v3/positionRisk') )

    })

    it( 'PositionRisk V2', async function ( ) {
        await binance.futuresPositionRiskV2()
        assert.isTrue( interceptedUrl.startsWith('https://fapi.binance.com/fapi/v2/positionRisk') )

    })

    it( 'CancelOrder', async function ( ) {
        await binance.cancel( 'LTCUSDT', '34234234' )
        assert( interceptedUrl.startsWith('https://api.binance.com/api/v3/order' ))
        const obj = urlToObject( interceptedUrl.replace('https://api.binance.com/api/v3/order', '') )
        assert.equal( obj.symbol, 'LTCUSDT' )
        assert.equal( obj.orderId, '34234234')
    })

    it( 'Futures CancelOrder', async function ( ) {
        await binance.futuresCancel( 'LTCUSDT', '34234234')
        assert( interceptedUrl.startsWith('https://fapi.binance.com/fapi/v1/order'))
        const obj = urlToObject( interceptedUrl.replace('https://fapi.binance.com/fapi/v1/order', '') )
        assert.equal( obj.symbol, 'LTCUSDT' )
        assert.equal( obj.orderId, '34234234')
    })

    const SPOT_PREFIX = "x-TKT5PX2F"

    it( 'MarketBuy', async function ( ) {
        await binance.marketBuy( 'LTCUSDT', 0.5 )
        assert.equal( interceptedUrl, 'https://api.binance.com/api/v3/order' )
        const obj = urlToObject( interceptedBody )
        assert.equal( obj.symbol, 'LTCUSDT' )
        assert.equal( obj.side, 'BUY' )
        assert.equal( obj.type, 'MARKET' )
        assert.equal( obj.quantity, 0.5 )
        assert(obj.newClientOrderId.startsWith(SPOT_PREFIX))
    })

    it( 'MarketSell', async function ( ) {
        await binance.marketSell( 'LTCUSDT', 0.5 )
        assert.equal( interceptedUrl, 'https://api.binance.com/api/v3/order' )
        const obj = urlToObject( interceptedBody )
        assert.equal( obj.symbol, 'LTCUSDT' )
        assert.equal( obj.side, 'SELL' )
        assert.equal( obj.type, 'MARKET' )
        assert.equal( obj.quantity, 0.5 )
        assert(obj.newClientOrderId.startsWith(SPOT_PREFIX))
    })

    it( 'LimitBuy', async function ( ) {
        await binance.order('LIMIT', 'BUY', 'LTCUSDT', 0.5 )
        assert.equal( interceptedUrl, 'https://api.binance.com/api/v3/order' )
        const obj = urlToObject( interceptedBody )
        assert.equal( obj.symbol, 'LTCUSDT' )
        assert.equal( obj.side, 'BUY' )
        assert.equal( obj.type, 'LIMIT' )
        assert.equal( obj.quantity, 0.5 )
        assert(obj.newClientOrderId.startsWith(SPOT_PREFIX))
    })

    it( 'LimitSell', async function ( ) {
        await binance.order('LIMIT', 'SELL', 'LTCUSDT', 0.5 )
        assert.equal( interceptedUrl, 'https://api.binance.com/api/v3/order' )
        const obj = urlToObject( interceptedBody )
        assert.equal( obj.symbol, 'LTCUSDT' )
        assert.equal( obj.side, 'SELL' )
        assert.equal( obj.type, 'LIMIT' )
        assert.equal( obj.quantity, 0.5 )
        assert(obj.newClientOrderId.startsWith(SPOT_PREFIX))
    })

    it( 'cancel order', async function ( ) {
        await binance.cancel( 'LTCUSDT', '34234234' )
        const url = 'https://api.binance.com/api/v3/order'
        assert.isTrue( interceptedUrl.startsWith(url) )
        const obj = urlToObject( interceptedUrl.replace(url, '') )
        assert.equal( obj.orderId, '34234234' )
        assert.equal( obj.symbol, 'LTCUSDT' )
    })

    const CONTRACT_PREFIX = "x-cvBPrNm9"

    it( 'Futures MarketBuy', async function ( ) {
        await binance.futuresMarketBuy( 'LTCUSDT', 0.5 )
        assert.isTrue( interceptedUrl.startsWith('https://fapi.binance.com/fapi/v1/order' ))
        const obj = urlToObject( interceptedUrl.replace('https://fapi.binance.com/fapi/v1/order?', '') )
        assert.equal( obj.symbol, 'LTCUSDT' )
        assert.equal( obj.side, 'BUY' )
        assert.equal( obj.type, 'MARKET' )
        assert.equal( obj.quantity, 0.5 )
        assert(obj.newClientOrderId.startsWith(CONTRACT_PREFIX))
    })

    it( 'Futures MarketSell', async function ( ) {
        await binance.futuresMarketSell( 'LTCUSDT', 0.5 )
        assert.isTrue( interceptedUrl.startsWith('https://fapi.binance.com/fapi/v1/order' ))
        const obj = urlToObject( interceptedUrl.replace('https://fapi.binance.com/fapi/v1/order?', '')  )
        assert.equal( obj.symbol, 'LTCUSDT' )
        assert.equal( obj.side, 'SELL' )
        assert.equal( obj.type, 'MARKET' )
        assert.equal( obj.quantity, 0.5 )
        assert(obj.newClientOrderId.startsWith(CONTRACT_PREFIX))
    })

    it( 'Futures LimitBuy', async function ( ) {
        await binance.futuresOrder('LIMIT', 'BUY', 'LTCUSDT', 0.5, 100 )
        assert.isTrue( interceptedUrl.startsWith('https://fapi.binance.com/fapi/v1/order' ))
        const obj = urlToObject( interceptedUrl.replace('https://fapi.binance.com/fapi/v1/order?', '')  )
        assert.equal( obj.symbol, 'LTCUSDT' )
        assert.equal( obj.side, 'BUY' )
        assert.equal( obj.type, 'LIMIT' )
        assert.equal( obj.quantity, 0.5 )
        assert(obj.newClientOrderId.startsWith(CONTRACT_PREFIX))
    })

    it( 'Futures Limit trigger Buy', async function ( ) {
        await binance.futuresOrder('STOP', 'BUY', 'LTCUSDT', 0.5, 100, {'triggerPrice': 90} )
        assert.isTrue( interceptedUrl.startsWith('https://fapi.binance.com/fapi/v1/algoOrder' ))
        const obj = urlToObject( interceptedUrl.replace('https://fapi.binance.com/fapi/v1/algoOrder?', '')  )
        assert.equal( obj.symbol, 'LTCUSDT' )
        assert.equal( obj.side, 'BUY' )
        assert.equal( obj.type, 'STOP' )
        assert.equal( obj.algoType, 'CONDITIONAL')
        assert.equal( obj.quantity, 0.5 )
        assert(obj.clientAlgoId.startsWith(CONTRACT_PREFIX))
    })

    it( 'Futures Limit trigger Buy using dedicated endpoint', async function ( ) {
        await binance.futuresAlgoOrder('STOP', 'BUY', 'LTCUSDT', 0.5, 100, {'triggerPrice': 90} )
        assert.isTrue( interceptedUrl.startsWith('https://fapi.binance.com/fapi/v1/algoOrder' ))
        const obj = urlToObject( interceptedUrl.replace('https://fapi.binance.com/fapi/v1/algoOrder?', '')  )
        assert.equal( obj.symbol, 'LTCUSDT' )
        assert.equal( obj.side, 'BUY' )
        assert.equal( obj.type, 'STOP' )
        assert.equal( obj.algoType, 'CONDITIONAL')
        assert.equal( obj.quantity, 0.5 )
        assert(obj.clientAlgoId.startsWith(CONTRACT_PREFIX))
    })

    it( 'Futures LimitSell', async function ( ) {
        await binance.futuresOrder('LIMIT', 'SELL', 'LTCUSDT', 0.5, 100 )
        assert.isTrue( interceptedUrl.startsWith('https://fapi.binance.com/fapi/v1/order' ))
        const obj = urlToObject( interceptedUrl.replace('https://fapi.binance.com/fapi/v1/order?', '')  )
        assert.equal( obj.symbol, 'LTCUSDT' )
        assert.equal( obj.side, 'SELL' )
        assert.equal( obj.type, 'LIMIT' )
        assert.equal( obj.quantity, 0.5 )
        assert(obj.newClientOrderId.startsWith(CONTRACT_PREFIX))
    })

    it( 'cancel order', async function ( ) {
        await binance.futuresCancel( 'LTCUSDT', '34234234' )
        const url = 'https://fapi.binance.com/fapi/v1/order'
        assert.isTrue( interceptedUrl.startsWith(url) )
        const obj = urlToObject( interceptedUrl.replace(url, '') )
        assert.equal( obj.orderId, '34234234' )
        assert.equal( obj.symbol, 'LTCUSDT' )
    })

    it( 'MarketBuy test', async function ( ) {
        await binance.marketBuy( 'LTCUSDT', 0.5, {'test': true})
        assert.equal( interceptedUrl, 'https://api.binance.com/api/v3/order/test' )
        const obj = urlToObject( interceptedBody )
        assert.equal( obj.symbol, 'LTCUSDT' )
        assert.equal( obj.side, 'BUY' )
        assert.equal( obj.type, 'MARKET' )
        assert.equal( obj.quantity, 0.5 )
        assert(obj.newClientOrderId.startsWith(SPOT_PREFIX))
    })

    it( 'spot open orders', async function ( ) {
        await binance.openOrders( 'LTCUSDT')
        assert.isTrue( interceptedUrl.startsWith('https://api.binance.com/api/v3/openOrders' ))
    })

    it( 'margin open orders', async function ( ) {
        await binance.mgOpenOrders( 'LTCUSDT')
        assert.isTrue( interceptedUrl.startsWith('https://api.binance.com/sapi/v1/margin/openOrders' ))
    })

    it( 'Margin MarketBuy order', async function ( ) {
        await binance.mgMarketBuy( 'LTCUSDT', 0.5)
        assert.equal( interceptedUrl, 'https://api.binance.com/sapi/v1/margin/order' )
        const obj = urlToObject( interceptedBody )
        assert.equal( obj.symbol, 'LTCUSDT' )
        assert.equal( obj.side, 'BUY' )
        assert.equal( obj.type, 'MARKET' )
        assert.equal( obj.quantity, 0.5 )
        assert(obj.newClientOrderId.startsWith(SPOT_PREFIX))
    })

    it( 'spot order with custom clientorderId', async function ( ) {
        await binance.order( 'LIMIT', 'BUY', 'LTCUSDT', 0.5, 100, {'newClientOrderId': 'myid'})
        assert.equal( interceptedUrl, 'https://api.binance.com/api/v3/order' )
        const obj = urlToObject( interceptedBody )
        assert.equal( obj.symbol, 'LTCUSDT' )
        assert.equal( obj.side, 'BUY' )
        assert.equal( obj.type, 'LIMIT' )
        assert.equal( obj.quantity, 0.5 )
        assert.equal( obj.price, 100 )
        assert.equal( obj.newClientOrderId, 'myid')
    })

    it( 'delivery OrderBook', async function ( ) {
        await binance.deliveryDepth( 'BTCUSD_PERP' )
        assert.equal( interceptedUrl, 'https://dapi.binance.com/dapi/v1/depth?symbol=BTCUSD_PERP' )

    })


    it( 'futures ser leverage', async function ( ) {
        await binance.futuresLeverage( 'BTCUSDT', 5 )
        assert.isTrue( interceptedUrl.startsWith('https://fapi.binance.com/fapi/v1/leverage?symbol=BTCUSDT&leverage=5' ))
    })

    it( 'delivery MarketBuy', async function ( ) {
        await binance.deliveryOrder( 'MARKET', 'BUY', 'BTCUSD_PERP', 0.1 )
        assert.isTrue( interceptedUrl.startsWith('https://dapi.binance.com/dapi/v1/order' ))
        const obj = urlToObject( interceptedUrl.replace('https://dapi.binance.com/dapi/v1/order', '') )
        assert.equal( obj.symbol, 'BTCUSD_PERP' )
        assert.equal( obj.side, 'BUY' )
        assert.equal( obj.type, 'MARKET' )
        assert.equal( obj.quantity, 0.1 )
        assert(obj.newClientOrderId.startsWith(CONTRACT_PREFIX))
    })

    // wallet / margin endpoints live under /sapi, not /api
    const sapiCases: [string, () => Promise<any>, string][] = [
        ['dustLog', () => binance.dustLog(), '/sapi/v1/asset/dribblet'],
        ['assetDividendRecord', () => binance.assetDividendRecord(), '/sapi/v1/asset/assetDividend'],
        ['assetDetail', () => binance.assetDetail(), '/sapi/v1/asset/assetDetail'],
        ['withdrawHistory', () => binance.withdrawHistory(), '/sapi/v1/capital/withdraw/history'],
        ['depositHistory', () => binance.depositHistory(), '/sapi/v1/capital/deposit/hisrec'],
        ['depositAddress', () => binance.depositAddress('USDT'), '/sapi/v1/capital/deposit/address'],
        ['depositAddressList', () => binance.depositAddressList('USDT'), '/sapi/v1/capital/deposit/address/list'],
        ['apiPermission', () => binance.apiPermission(), '/sapi/v1/account/apiRestrictions'],
        ['accountStatus', () => binance.accountStatus(), '/sapi/v1/account/status'],
        ['maxTransferable', () => binance.maxTransferable('USDT'), '/sapi/v1/margin/maxTransferable'],
        ['lending', () => binance.lending(), '/sapi/v1/simple-earn/account'],
        ['futuresHistDataLink', () => binance.futuresHistDataLink('BTCUSDT'), '/sapi/v1/futures/histDataLink'],
        ['mgAccount', () => binance.mgAccount(), '/sapi/v1/margin/account'],
        ['mgAccount isolated', () => binance.mgAccount(true), '/sapi/v1/margin/isolated/account'],
        ['mgQueryLoan', () => binance.mgQueryLoan('USDT'), '/sapi/v1/margin/borrow-repay'],
        ['mgQueryRepay', () => binance.mgQueryRepay('USDT'), '/sapi/v1/margin/borrow-repay'],
    ];
    for (const [name, call, path] of sapiCases) {
        it( `sapi path: ${name}`, async function ( ) {
            await call()
            assert.isTrue( interceptedUrl.startsWith( 'https://api.binance.com' + path + '?' ), interceptedUrl )
        })
    }

    it( 'sapi POST paths: transfers, dust, borrow and repay', async function ( ) {
        await binance.universalTransfer( 'MAIN_UMFUTURE', 'USDT', 1 )
        assert.equal( interceptedUrl, 'https://api.binance.com/sapi/v1/asset/transfer' )
        await binance.transferMainToFutures( 'USDT', 1 )
        assert.equal( interceptedUrl, 'https://api.binance.com/sapi/v1/futures/transfer' )
        await binance.futuresTransferAsset( 'USDT', 1, '1' )
        assert.equal( interceptedUrl, 'https://api.binance.com/sapi/v1/futures/transfer' )
        await binance.dustTransfer( ['ETH'] )
        assert.equal( interceptedUrl, 'https://api.binance.com/sapi/v1/asset/dust' )
        await binance.mgTransferMainToMargin( 'USDT', 1 )
        assert.equal( interceptedUrl, 'https://api.binance.com/sapi/v1/asset/transfer' )
        assert.equal( urlToObject( interceptedBody ).type, 'MAIN_MARGIN' )
        await binance.mgTransferMarginToMain( 'USDT', 1 )
        assert.equal( urlToObject( interceptedBody ).type, 'MARGIN_MAIN' )
        await binance.mgBorrow( 'USDT', 1 )
        assert.equal( interceptedUrl, 'https://api.binance.com/sapi/v1/margin/borrow-repay' )
        assert.equal( urlToObject( interceptedBody ).type, 'BORROW' )
        await binance.mgRepay( 'USDT', 1 )
        assert.equal( interceptedUrl, 'https://api.binance.com/sapi/v1/margin/borrow-repay' )
        assert.equal( urlToObject( interceptedBody ).type, 'REPAY' )
    })

    it( 'futures conditional helpers use the algo endpoints', async function ( ) {
        await binance.futuresOpenOrders( 'BTCUSDT', { conditional: true } )
        assert.isTrue( interceptedUrl.startsWith('https://fapi.binance.com/fapi/v1/openAlgoOrders?' ), interceptedUrl )
        await binance.futuresCancelAlgoOrder( 'BTCUSDT', 123 )
        assert.isTrue( interceptedUrl.includes('/fapi/v1/algoOrder?') && interceptedUrl.includes('algoId=123'), interceptedUrl )
        await binance.deliveryLiquidationOrders( 'BTCUSD_PERP' )
        assert.isTrue( interceptedUrl.startsWith('https://dapi.binance.com/dapi/v1/forceOrders?' ), interceptedUrl )
    })

    it( 'options: headers and reconnect:false are honoured', function ( ) {
        const custom = new Binance().options({ headers: { 'X-Test': '1' }, reconnect: false })
        assert.deepEqual( custom.headers, { 'X-Test': '1' } )
        assert.isFalse( custom.Options.reconnect )
        assert.isTrue( new Binance().options({}).Options.reconnect )
    })

    it( 'futures TRADE_LITE and ALGO_UPDATE events reach their callbacks', function ( ) {
        const events = []
        const b = new Binance().options({})
        b.Options.future_order_update_callback = ( d ) => events.push( d )
        b.Options.future_algo_update_callback = ( d ) => events.push( d )
        b.userFutureDataHandler({ e: 'TRADE_LITE', E: 1, T: 2, s: 'BTCUSDT', q: '0.001', p: '0', m: false, c: 'abc', S: 'BUY', L: '100', l: '0.001', t: 7, i: 9 })
        b.userFutureDataHandler({ e: 'ALGO_UPDATE', E: 1, T: 2, o: { aid: 5, s: 'BTCUSDT', X: 'NEW', o: 'STOP_MARKET', tp: '90' } })
        assert.equal( events.length, 2 )
        assert.equal( events[0].order.symbol, 'BTCUSDT' )
        assert.equal( events[0].order.orderId, 9 )
        assert.equal( events[1].order.algoId, 5 )
        assert.equal( events[1].order.algoStatus, 'NEW' )
    })


    it( 'order lists prefix the list id and every leg', async function ( ) {
        await binance.ocoOrder( 'SELL', 'BTCUSDT', 0.001, { aboveType: 'LIMIT_MAKER', abovePrice: 2, belowType: 'STOP_LOSS_LIMIT', belowPrice: 1, belowStopPrice: 1 } )
        let obj = urlToObject( interceptedBody )
        for (const key of ['listClientOrderId', 'aboveClientOrderId', 'belowClientOrderId']) assert( obj[key].startsWith( SPOT_PREFIX ), key )
        await binance.order( 'OCO' as any, 'SELL', 'BTCUSDT', 0.001, undefined, { aboveType: 'LIMIT_MAKER', abovePrice: 2, belowType: 'STOP_LOSS_LIMIT', belowPrice: 1, belowStopPrice: 1 } )
        obj = urlToObject( interceptedBody )
        for (const key of ['listClientOrderId', 'aboveClientOrderId', 'belowClientOrderId']) assert( obj[key].startsWith( SPOT_PREFIX ), key )
        await binance.otoOrder( 'BTCUSDT', { workingType: 'LIMIT' } )
        obj = urlToObject( interceptedBody )
        for (const key of ['listClientOrderId', 'workingClientOrderId', 'pendingClientOrderId']) assert( obj[key].startsWith( SPOT_PREFIX ), key )
        await binance.opocoOrder( 'BTCUSDT', { workingType: 'LIMIT', workingClientOrderId: 'mine' } )
        obj = urlToObject( interceptedBody )
        assert.equal( obj.workingClientOrderId, 'mine' )
        for (const key of ['listClientOrderId', 'pendingAboveClientOrderId', 'pendingBelowClientOrderId']) assert( obj[key].startsWith( SPOT_PREFIX ), key )
    })

})
