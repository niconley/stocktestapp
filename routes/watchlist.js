import { Router } from 'express';
import { promises as fs } from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { getQuote } from '../services/stockService.js';

const router = Router();
const __dirname = path.dirname(fileURLToPath(import.meta.url));
const WATCHLIST_PATH = path.join(__dirname, '../data/watchlist.json');

async function readWatchlist() {
  try {
    const raw = await fs.readFile(WATCHLIST_PATH, 'utf-8');
    return JSON.parse(raw);
  } catch {
    return [];
  }
}

async function writeWatchlist(symbols) {
  await fs.mkdir(path.dirname(WATCHLIST_PATH), { recursive: true });
  await fs.writeFile(WATCHLIST_PATH, JSON.stringify(symbols, null, 2));
}

// GET /api/watchlist — return watchlist with fresh quotes
router.get('/', async (req, res) => {
  try {
    const symbols = await readWatchlist();
    const quotes = await Promise.all(symbols.map((s) => getQuote(s)));
    // Filter out any symbols that no longer resolve (e.g. stale data)
    res.json(quotes.filter(Boolean));
  } catch (err) {
    res.status(500).json({ error: 'Failed to load watchlist' });
  }
});

// POST /api/watchlist — add a stock { symbol }
router.post('/', async (req, res) => {
  const { symbol } = req.body;
  if (!symbol || typeof symbol !== 'string') {
    return res.status(400).json({ error: 'Symbol is required' });
  }
  const upper = symbol.toUpperCase().trim();
  try {
    const symbols = await readWatchlist();
    if (symbols.includes(upper)) {
      return res.status(409).json({ error: `${upper} is already in your watchlist` });
    }
    // Verify the symbol actually exists before adding
    const quote = await getQuote(upper);
    if (!quote) {
      return res.status(404).json({ error: `Symbol "${upper}" not found` });
    }
    symbols.push(upper);
    await writeWatchlist(symbols);
    res.json({ symbol: upper, message: 'Added to watchlist' });
  } catch (err) {
    res.status(500).json({ error: 'Failed to update watchlist' });
  }
});

// DELETE /api/watchlist/:symbol — remove a stock
router.delete('/:symbol', async (req, res) => {
  const upper = req.params.symbol.toUpperCase();
  try {
    const symbols = await readWatchlist();
    if (!symbols.includes(upper)) {
      return res.status(404).json({ error: `${upper} is not in your watchlist` });
    }
    await writeWatchlist(symbols.filter((s) => s !== upper));
    res.json({ message: `${upper} removed from watchlist` });
  } catch (err) {
    res.status(500).json({ error: 'Failed to update watchlist' });
  }
});

export default router;
