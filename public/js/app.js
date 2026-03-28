// ─── API CLIENT ───────────────────────────────────────────────────────────────

async function apiSearchStocks(query) {
  const res = await fetch(`/api/stocks/search?q=${encodeURIComponent(query)}`);
  if (!res.ok) throw new Error('Search failed');
  const data = await res.json();
  return data.results;
}

async function apiFetchWatchlist() {
  const res = await fetch('/api/watchlist');
  if (!res.ok) throw new Error('Failed to load watchlist');
  return res.json();
}

async function apiAddToWatchlist(symbol) {
  const res = await fetch('/api/watchlist', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ symbol }),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || 'Failed to add');
  return data;
}

async function apiRemoveFromWatchlist(symbol) {
  const res = await fetch(`/api/watchlist/${encodeURIComponent(symbol)}`, {
    method: 'DELETE',
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || 'Failed to remove');
  return data;
}

// ─── RENDER ───────────────────────────────────────────────────────────────────

function formatPrice(price) {
  return `$${price.toFixed(2)}`;
}

function formatChange(change, changePercent) {
  const sign = change >= 0 ? '+' : '';
  return `${sign}${change.toFixed(2)} (${sign}${changePercent.toFixed(2)}%)`;
}

function createStockItem(stock, { addButton = false, removeButton = false, addDisabled = false } = {}) {
  const li = document.createElement('li');
  li.className = 'stock-item';
  li.dataset.symbol = stock.symbol;

  const changeClass = stock.change >= 0 ? 'positive' : 'negative';

  li.innerHTML = `
    <span class="stock-symbol">${stock.symbol}</span>
    <span class="stock-name">${stock.name}</span>
    <span class="stock-price">${formatPrice(stock.price)}</span>
    <span class="stock-change ${changeClass}">${formatChange(stock.change, stock.changePercent)}</span>
    <span class="stock-action"></span>
  `;

  const actionSlot = li.querySelector('.stock-action');

  if (addButton) {
    const btn = document.createElement('button');
    btn.className = 'btn-add';
    btn.textContent = addDisabled ? 'Added' : '+ Add';
    btn.disabled = addDisabled;
    btn.addEventListener('click', () => handleAdd(stock.symbol, btn));
    actionSlot.appendChild(btn);
  }

  if (removeButton) {
    const btn = document.createElement('button');
    btn.className = 'btn-remove';
    btn.title = `Remove ${stock.symbol}`;
    btn.innerHTML = '&times;';
    btn.addEventListener('click', () => handleRemove(stock.symbol));
    actionSlot.appendChild(btn);
  }

  return li;
}

function renderSearchResults(stocks, watchlistSymbols) {
  const wrapper = document.getElementById('search-results-wrapper');
  const list = document.getElementById('search-results');
  const emptyMsg = document.getElementById('search-empty');

  list.innerHTML = '';

  if (!stocks || stocks.length === 0) {
    wrapper.classList.add('hidden');
    emptyMsg.classList.remove('hidden');
    return;
  }

  emptyMsg.classList.add('hidden');
  wrapper.classList.remove('hidden');

  stocks.forEach((stock) => {
    const alreadyAdded = watchlistSymbols.has(stock.symbol);
    list.appendChild(createStockItem(stock, { addButton: true, addDisabled: alreadyAdded }));
  });
}

function renderWatchlist(stocks) {
  const list = document.getElementById('watchlist');
  const emptyMsg = document.getElementById('watchlist-empty');

  list.innerHTML = '';

  if (!stocks || stocks.length === 0) {
    emptyMsg.classList.remove('hidden');
    return;
  }

  emptyMsg.classList.add('hidden');
  stocks.forEach((stock) => {
    list.appendChild(createStockItem(stock, { removeButton: true }));
  });
}

let statusTimer = null;

function showStatus(msg, isError = false) {
  const el = document.getElementById('status-msg');
  el.textContent = msg;
  el.classList.remove('hidden', 'error');
  if (isError) el.classList.add('error');

  clearTimeout(statusTimer);
  statusTimer = setTimeout(() => el.classList.add('hidden'), 3000);
}

// ─── STATE ────────────────────────────────────────────────────────────────────

// Tracks which symbols are currently in the watchlist so search results
// can show "Added" state without an extra network call.
let watchlistSymbols = new Set();

// ─── HANDLERS ─────────────────────────────────────────────────────────────────

async function handleSearch() {
  const input = document.getElementById('search-input');
  const query = input.value.trim();
  if (!query) return;

  try {
    const results = await apiSearchStocks(query);
    renderSearchResults(results, watchlistSymbols);
  } catch (err) {
    showStatus('Search failed. Please try again.', true);
  }
}

async function handleAdd(symbol, btn) {
  btn.disabled = true;
  btn.textContent = '...';
  try {
    await apiAddToWatchlist(symbol);
    btn.textContent = 'Added';
    showStatus(`${symbol} added to watchlist`);
    await loadWatchlist();
  } catch (err) {
    btn.disabled = false;
    btn.textContent = '+ Add';
    showStatus(err.message || 'Could not add to watchlist.', true);
  }
}

async function handleRemove(symbol) {
  try {
    await apiRemoveFromWatchlist(symbol);
    showStatus(`${symbol} removed`);
    await loadWatchlist();
    // Re-render search results to un-disable the Add button if visible
    refreshSearchResults();
  } catch (err) {
    showStatus(err.message || 'Could not remove.', true);
  }
}

async function loadWatchlist() {
  try {
    const stocks = await apiFetchWatchlist();
    watchlistSymbols = new Set(stocks.map((s) => s.symbol));
    renderWatchlist(stocks);
  } catch (err) {
    showStatus('Failed to load watchlist.', true);
  }
}

function refreshSearchResults() {
  // Re-render the currently displayed search results with updated "Added" states
  const list = document.getElementById('search-results');
  const items = list.querySelectorAll('.stock-item .btn-add');
  items.forEach((btn) => {
    const symbol = btn.closest('.stock-item').dataset.symbol;
    const inWatchlist = watchlistSymbols.has(symbol);
    btn.disabled = inWatchlist;
    btn.textContent = inWatchlist ? 'Added' : '+ Add';
  });
}

// ─── INIT ─────────────────────────────────────────────────────────────────────

function init() {
  document.getElementById('search-btn').addEventListener('click', handleSearch);

  document.getElementById('search-input').addEventListener('keydown', (e) => {
    if (e.key === 'Enter') handleSearch();
  });

  document.getElementById('refresh-btn').addEventListener('click', async () => {
    await loadWatchlist();
    showStatus('Watchlist refreshed');
  });

  loadWatchlist();
}

document.addEventListener('DOMContentLoaded', init);
