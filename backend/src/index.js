import express from 'express';
import cors from 'cors';
import authRoutes from './routes/auth.js';
import goalRoutes from './routes/goals.js';
import sharedRoutes from './routes/shared.js';
import adminRoutes from './routes/admin.js';

const app = express();
const PORT = process.env.PORT || 4000;
if (process.env.DEMO_MODE === 'true') {
  console.log('DEMO_MODE enabled — all cycle windows are open');
}

app.use(cors({ origin: ['http://localhost:5173', 'http://127.0.0.1:5173'], credentials: true }));
app.use(express.json());

app.get('/api/health', (_, res) => res.json({ status: 'ok', demoMode: process.env.DEMO_MODE === 'true' }));

app.use('/api/auth', authRoutes);
app.use('/api/goals', goalRoutes);
app.use('/api/shared-goals', sharedRoutes);
app.use('/api/admin', adminRoutes);

app.use((err, _req, res, _next) => {
  console.error(err);
  res.status(500).json({ error: 'Internal server error' });
});

app.listen(PORT, () => {
  console.log(`AtomQuest API running on http://localhost:${PORT}`);
  console.log(`Demo mode: ${process.env.DEMO_MODE === 'true' ? 'ON (all windows open)' : 'OFF'}`);
});
