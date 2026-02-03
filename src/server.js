const express = require('express');
const session = require('express-session');
const cookieParser = require('cookie-parser');
const path = require('path');
const dotenv = require('dotenv');
const { pool } = require('./db');
const { startRateJob } = require('./jobs/rate');
const logger = require('./logger');
const MySQLStore = require('express-mysql-session')(session);
const helmet = require('helmet');
const compression = require('compression');
const auditService = require('./services/auditService');

// Routes
const viewRoutes = require('./routes/viewRoutes');
const apiRoutes = require('./routes/apiRoutes');
const authRoutes = require('./routes/authRoutes');
const dealerRoutes = require('./routes/dealerRoutes');
const adminRoutes = require('./routes/adminRoutes');

dotenv.config();

const app = express();
app.set('etag', 'strong');
app.use(express.urlencoded({ extended: true }));
app.use(express.json());
app.use(cookieParser());
app.use(compression());


// Security Headers & CSP
app.use((req, res, next) => {
  res.set('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate');
  res.set('Pragma', 'no-cache');
  res.set('Expires', '0');
  res.set('Content-Security-Policy', "default-src 'self'; script-src 'self' 'unsafe-inline' https://cdn.jsdelivr.net; style-src 'self' 'unsafe-inline'; img-src 'self' data:; font-src 'self'; object-src 'none'; base-uri 'self'; frame-ancestors 'self'; worker-src 'none';");
  res.set('Report-To', JSON.stringify({ group: "csp-endpoint", max_age: 10800, endpoints: [{ url: "/csp-report"}] }));
  res.set('Content-Security-Policy-Report-Only', "default-src 'self'; report-to csp-endpoint; report-uri /csp-report;");
  res.set('X-Content-Type-Options', 'nosniff');
  res.set('X-Frame-Options', 'SAMEORIGIN');
  res.set('Referrer-Policy', 'no-referrer-when-downgrade');
  res.set('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
  next();
});

/*
const sessionStore = new MySQLStore({
  host: process.env.DB_HOST || 'localhost',
  port: Number(process.env.DB_PORT || 3306),
  user: process.env.DB_USER || 'root',
  password: process.env.DB_PASSWORD || '',
  database: process.env.DB_NAME || 'ahmetpmotor',
  clearExpired: true,
  checkExpirationInterval: 900000,
  expiration: 86400000
});
*/

app.use(session({
  key: 'session_cookie_name',
  secret: process.env.SESSION_SECRET || 'ahmetpmotor-secret',
  // store: sessionStore, // Use MemoryStore by default when not specified
  resave: false,
  saveUninitialized: false,
  cookie: { maxAge: 86400000 }
}));

// Access Control for specific paths
app.use((req, res, next) => {
  const p = req.path.toLowerCase();
  const deny = ['/dashboard','/portfolio','/hisse','/halka','/para','/destek','/ayar'];
  if (deny.some(d => p.startsWith(d))) return res.status(410).send('gone');
  next();
});

app.set('view engine', 'ejs');
app.set('views', path.join(__dirname, 'views'));

// Static Files
app.use('/static', express.static(path.join(__dirname, 'static'), {
  setHeaders: (res, path) => {
    res.set('Cache-Control', 'public, max-age=604800, immutable');
  }
}));

// Dev Tools
app.get('/src/main.tsx', (req, res) => res.type('js').send('/* Silencing Trae Preview errors */'));
app.get('/@react-refresh', (req, res) => res.type('js').send('export const injectIntoGlobalHook = () => {}; export default { injectIntoGlobalHook };'));

// Health & Metrics
app.get('/healthz', async (req, res) => {
  try {
    await pool.query('SELECT 1');
    res.json({ ok: true, uptime: process.uptime() });
  } catch (e) {
    logger.error(e);
    res.status(500).json({ ok: false });
  }
});

app.get('/metrics', async (req, res) => {
  let payload = {};
  try {
    const [[users]] = await pool.query('SELECT COUNT(*) c FROM User');
    const [[products]] = await pool.query('SELECT COUNT(*) c FROM Product WHERE is_active=1');
    const [[orders]] = await pool.query("SELECT COUNT(*) c FROM `Order`");
    const [[payments]] = await pool.query('SELECT COUNT(*) c FROM Payment WHERE status="SUCCESS"');
    const [[dealers]] = await pool.query('SELECT COUNT(*) c FROM DealerAccount WHERE status="ACTIVE"');
    const [[orders24]] = await pool.query("SELECT COUNT(*) c FROM `Order` WHERE created_at >= NOW() - INTERVAL 1 DAY");
    const [[pendingOrders]] = await pool.query("SELECT COUNT(*) c FROM `Order` WHERE status IN ('DRAFT','PENDING')");
    const [[cspToday]] = await pool.query("SELECT COUNT(*) c FROM AuditLog WHERE action='CSP_VIOLATION' AND DATE(created_at)=CURDATE()");
    payload = {
      users: users.c || 0,
      products: products.c || 0,
      orders: orders.c || 0,
      payments_success: payments.c || 0,
      dealers: dealers.c || 0,
      orders_last_24h: orders24.c || 0,
      pending_orders: pendingOrders.c || 0,
      csp_violations_today: cspToday.c || 0,
      uptime_s: Math.floor(process.uptime())
    };
  } catch (e) { logger.error(e); }
  res.json(payload);
});

app.post('/csp-report', async (req, res) => {
  try {
    const body = req.body || {};
    logger.warn('CSP_VIOLATION', body);
    await auditService.log(req, 'CSP_VIOLATION', 'CSP', null, null, body);
  } catch (e) { logger.error(e); }
  res.status(204).end();
});

// Global Locals
app.use((req, res, next) => {
  res.locals.user = req.session.user || null;
  res.locals.role = req.session.user?.role || 'guest';
  next();
});

// Mount Modular Routes
app.use('/', authRoutes);
app.use('/dealer', dealerRoutes);
app.use('/admin', adminRoutes);
app.use('/', apiRoutes); // Mounts /catalog/data, /cart/*
app.use('/', viewRoutes); // Mounts /, /catalog, /p/:id

// Start Jobs
startRateJob();

const PORT = process.env.PORT || 3001;
app.listen(PORT, () => {
  logger.info(`Server running on port ${PORT}`);
  console.log(`Server is definitely running on http://localhost:${PORT}`);
});
