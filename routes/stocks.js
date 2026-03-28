import { Router } from 'express';
import { searchStocks, getQuote } from '../services/stockService.js';

const router = Router();

router.get('/search', async (req, res) => {
  const { q } = req.query;
  if (!q || q.trim().length < 1) {
    return res.status(400).json({ error: 'Query parameter "q" is required' });
  }
  try {
    const results = await searchStocks(q.trim());
    res.json({ results });
  } catch (err) {
    res.status(500).json({ error: 'Failed to fetch stock data' });
  }
});

router.get('/quote/:symbol', async (req, res) => {
  const symbol = req.params.symbol.toUpperCase();
  try {
    const quote = await getQuote(symbol);
    if (!quote) return res.status(404).json({ error: 'Symbol not found' });
    res.json(quote);
  } catch (err) {
    res.status(500).json({ error: 'Failed to fetch quote' });
  }
});

export default router;
