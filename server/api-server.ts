import 'dotenv/config';
import express from 'express';
import { apiRouter } from './routes';

const app = express();
const PORT = 3001;

app.use(express.json({ limit: '15mb' }));

app.use((req, res, next) => {
  res.header('Access-Control-Allow-Origin', '*');
  res.header('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE, OPTIONS');
  res.header('Access-Control-Allow-Headers', 'Origin, X-Requested-With, Content-Type, Accept, Authorization');
  if (req.method === 'OPTIONS') {
    return res.sendStatus(200);
  }
  next();
});

app.use('/api', apiRouter);

app.listen(PORT, '0.0.0.0', () => {
  console.log(`[API Server] Running on http://0.0.0.0:${PORT}`);
});
