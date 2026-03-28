import express from 'express';
import { fileURLToPath } from 'url';
import path from 'path';
import stocksRouter from './routes/stocks.js';
import watchlistRouter from './routes/watchlist.js';

const app = express();
const PORT = process.env.PORT || 3000;
const __dirname = path.dirname(fileURLToPath(import.meta.url));

app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

app.use('/api/stocks', stocksRouter);
app.use('/api/watchlist', watchlistRouter);

app.listen(PORT, () => {
  console.log(`Stock Tracker running at http://localhost:${PORT}`);
});
