// ─── CONFIGURATION ────────────────────────────────────────────────────────────
// API key is loaded from the .env file via the --env-file flag in npm scripts.
// To use a different key, update STOCK_API_KEY in .env.

const API_KEY = process.env.STOCK_API_KEY || null;
const API_BASE = 'https://api.massive.com';

// ─── STUB DATA ────────────────────────────────────────────────────────────────
// Used as fallback when STOCK_API_KEY is not set.

const STUB_STOCKS = [
  { symbol: 'AAPL',  name: 'Apple Inc.',              basePrice: 189.30 },
  { symbol: 'MSFT',  name: 'Microsoft Corporation',   basePrice: 415.50 },
  { symbol: 'GOOGL', name: 'Alphabet Inc.',            basePrice: 175.80 },
  { symbol: 'AMZN',  name: 'Amazon.com Inc.',          basePrice: 198.70 },
  { symbol: 'TSLA',  name: 'Tesla Inc.',               basePrice: 172.40 },
  { symbol: 'NVDA',  name: 'NVIDIA Corporation',       basePrice: 875.00 },
  { symbol: 'META',  name: 'Meta Platforms Inc.',      basePrice: 524.10 },
  { symbol: 'NFLX',  name: 'Netflix Inc.',             basePrice: 628.45 },
  { symbol: 'JPM',   name: 'JPMorgan Chase & Co.',     basePrice: 198.20 },
  { symbol: 'V',     name: 'Visa Inc.',                basePrice: 274.60 },
  { symbol: 'WMT',   name: 'Walmart Inc.',             basePrice: 67.80  },
  { symbol: 'DIS',   name: 'The Walt Disney Company',  basePrice: 111.25 },
  { symbol: 'BAC',   name: 'Bank of America Corp.',    basePrice: 38.90  },
  { symbol: 'XOM',   name: 'Exxon Mobil Corporation',  basePrice: 116.40 },
  { symbol: 'INTC',  name: 'Intel Corporation',        basePrice: 30.15  },
];

function _fakeQuote(stock) {
  const change = parseFloat((Math.random() * 10 - 5).toFixed(2));
  const price = parseFloat((stock.basePrice + change).toFixed(2));
  const changePercent = parseFloat(((change / stock.basePrice) * 100).toFixed(2));
  return { symbol: stock.symbol, name: stock.name, price, change, changePercent };
}

// ─── PUBLIC API ───────────────────────────────────────────────────────────────

/**
 * Search for stocks by symbol or company name.
 * @param {string} query
 * @returns {Promise<Array<{symbol, name, price, change, changePercent}>>}
 */
export async function searchStocks(query) {
  if (API_KEY) return _realSearch(query);
  return _stubSearch(query);
}

/**
 * Get a quote for a single stock symbol.
 * @param {string} symbol  uppercase ticker, e.g. "AAPL"
 * @returns {Promise<{symbol, name, price, change, changePercent} | null>}
 */
export async function getQuote(symbol) {
  if (API_KEY) return _realQuote(symbol);
  return _stubQuote(symbol);
}

// ─── STUB IMPLEMENTATIONS ─────────────────────────────────────────────────────

function _stubSearch(query) {
  const q = query.toLowerCase();
  const matches = STUB_STOCKS.filter(
    (s) => s.symbol.toLowerCase().includes(q) || s.name.toLowerCase().includes(q)
  );
  return Promise.resolve(matches.map(_fakeQuote));
}

function _stubQuote(symbol) {
  const stock = STUB_STOCKS.find((s) => s.symbol === symbol.toUpperCase());
  if (!stock) return Promise.resolve(null);
  return Promise.resolve(_fakeQuote(stock));
}

// ─── REAL API IMPLEMENTATIONS ─────────────────────────────────────────────────

async function _realSearch(query) {
  // Step 1: search for matching tickers + company names
  const refUrl = `${API_BASE}/v3/reference/tickers?search=${encodeURIComponent(query)}&market=stocks&active=true&limit=10&apiKey=${API_KEY}`;
  const refRes = await fetch(refUrl);
  if (!refRes.ok) throw new Error(`Ticker search failed: ${refRes.status}`);
  const refData = await refRes.json();
  const tickers = refData.results || [];
  if (tickers.length === 0) return [];

  // Step 2: batch-fetch snapshots to get live prices for all results
  const symbols = tickers.map((t) => t.ticker).join(',');
  const snapUrl = `${API_BASE}/v2/snapshot/locale/us/markets/stocks/tickers?tickers=${encodeURIComponent(symbols)}&apiKey=${API_KEY}`;
  const snapRes = await fetch(snapUrl);
  if (!snapRes.ok) throw new Error(`Snapshot fetch failed: ${snapRes.status}`);
  const snapData = await snapRes.json();

  const snapMap = {};
  (snapData.tickers || []).forEach((t) => { snapMap[t.ticker] = t; });

  return tickers.map((t) => {
    const snap = snapMap[t.ticker] || {};
    const price = snap.lastTrade?.p ?? snap.day?.c ?? 0;
    return {
      symbol: t.ticker,
      name: t.name,
      price: parseFloat(price.toFixed(2)),
      change: parseFloat((snap.todaysChange ?? 0).toFixed(2)),
      changePercent: parseFloat((snap.todaysChangePerc ?? 0).toFixed(2)),
    };
  });
}

async function _realQuote(symbol) {
  // Fetch snapshot and reference info in parallel
  const [snapRes, refRes] = await Promise.all([
    fetch(`${API_BASE}/v2/snapshot/locale/us/markets/stocks/tickers/${symbol}?apiKey=${API_KEY}`),
    fetch(`${API_BASE}/v3/reference/tickers?ticker=${symbol}&apiKey=${API_KEY}`),
  ]);

  if (!snapRes.ok) return null;
  const snapData = await snapRes.json();
  const snap = snapData.ticker;
  if (!snap) return null;

  const refData = refRes.ok ? await refRes.json() : {};
  const name = refData.results?.[0]?.name ?? symbol;
  const price = snap.lastTrade?.p ?? snap.day?.c ?? 0;

  return {
    symbol: snap.ticker,
    name,
    price: parseFloat(price.toFixed(2)),
    change: parseFloat((snap.todaysChange ?? 0).toFixed(2)),
    changePercent: parseFloat((snap.todaysChangePerc ?? 0).toFixed(2)),
  };
}
