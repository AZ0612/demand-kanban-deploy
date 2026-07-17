import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import Database from 'better-sqlite3';
import { randomBytes, createHmac } from 'crypto';
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';
import fs from 'fs';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

const app = express();

// Admin password (default: admin123, set via ADMIN_PASSWORD env — MUST change in production!)
const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD || 'admin123';
if (!process.env.ADMIN_PASSWORD || process.env.ADMIN_PASSWORD === 'admin123') {
  console.warn('\n⚠️  ╔══════════════════════════════════════════════════════════╗');
  console.warn(  '⚠️  ║  WARNING: ADMIN_PASSWORD is using default "admin123"!   ║');
  console.warn(  '⚠️  ║  Set ADMIN_PASSWORD in .env for production security.    ║');
  console.warn(  '⚠️  ╚══════════════════════════════════════════════════════════╝\n');
}

// Active admin sessions
const adminSessions = new Map();

// API routes first, then static files
app.use(cors({
  origin: (origin, callback) => {
    // Allow requests with no origin (mobile apps, curl, server-to-server)
    if (!origin) return callback(null, true);
    // Allow localhost in development
    if (origin.includes('localhost') || origin.includes('127.0.0.1')) {
      return callback(null, true);
    }
    // Allow trycloudflare.com tunnels for testing
    if (origin.includes('trycloudflare.com')) {
      return callback(null, true);
    }
    // Allow PAW (alibaba-inc.com) internal domains
    if (origin.includes('alibaba-inc.com')) {
      return callback(null, true);
    }
    // Allow origins from CORS_ORIGIN env variable (required for production)
    const allowed = (process.env.CORS_ORIGIN || '').split(',').filter(Boolean);
    if (allowed.some((a) => {
      try { return origin.includes(new URL(a).hostname); } catch { return false; }
    })) {
      return callback(null, true);
    }
    callback(new Error('Not allowed by CORS'));
  }
}));
app.use(helmet({
  contentSecurityPolicy: {
    directives: {
      defaultSrc: ["'self'"],
      scriptSrc: ["'self'", "'unsafe-inline'"],
      styleSrc: ["'self'", "'unsafe-inline'"],
      imgSrc: ["'self'", "data:", "blob:"],
      connectSrc: ["'self'", "*.alibaba-inc.com"],
      mediaSrc: ["'self'", "data:", "blob:"],
      upgradeInsecureRequests: null,
    }
  }
}));
app.use(express.json({ limit: '10mb' }));

// API Key authentication middleware
app.use('/api', (req, res, next) => {
  if (process.env.API_KEY) {
    const key = req.headers['x-api-key'];
    if (key !== process.env.API_KEY) {
      return res.status(401).json({ error: '未授权访问' });
    }
  }
  next();
});

// Admin auth: verify password and issue session token
app.post('/api/auth/admin', (req, res) => {
  const { password } = req.body;
  if (!password || password !== ADMIN_PASSWORD) {
    return res.status(401).json({ error: '密码错误' });
  }
  const token = randomBytes(16).toString('hex');
  adminSessions.set(token, { expires: Date.now() + 24 * 60 * 60 * 1000 }); // 24h
  res.json({ token });
});

// Admin auth middleware: verify session token for admin-only APIs
function requireAdmin(req, res, next) {
  const token = req.headers['x-admin-token'];
  if (!token || !adminSessions.has(token)) {
    return res.status(403).json({ error: '需要管理员权限' });
  }
  const session = adminSessions.get(token);
  if (session.expires < Date.now()) {
    adminSessions.delete(token);
    return res.status(403).json({ error: '管理员会话已过期，请重新登录' });
  }
  next();
}

// Demand mutation auth: DELETE always requires admin; PATCH handled inside route
app.delete('/api/demands/:id', requireAdmin, (req, res) => {
  try {
    const row = db.prepare('SELECT id FROM demands WHERE id = ?').get(req.params.id);
    if (!row) return res.status(404).json({ error: 'Not found' });
    db.prepare('DELETE FROM demands WHERE id = ?').run(req.params.id);
    db.prepare('DELETE FROM tasks WHERE demand_id = ?').run(req.params.id);
    res.json({ success: true });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

const db = new Database(join(__dirname, 'data.sqlite'));
db.pragma('journal_mode = WAL');

// Init tables
db.exec(`
  CREATE TABLE IF NOT EXISTS demands (
    id TEXT PRIMARY KEY,
    data TEXT NOT NULL,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
  );
  CREATE TABLE IF NOT EXISTS tasks (
    id TEXT PRIMARY KEY,
    demand_id TEXT NOT NULL,
    data TEXT NOT NULL,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
  );
  CREATE INDEX IF NOT EXISTS idx_tasks_demand ON tasks(demand_id);
  CREATE INDEX IF NOT EXISTS idx_demands_updated ON demands(updated_at);
`);

function genId() {
  return randomBytes(8).toString('hex');
}

function nowIso() {
  return new Date().toISOString();
}

// Schema migration: normalize old data format to current schema
function migrateDemandData(data) {
  // Old data used 'sellingPoints' instead of 'benefits'
  if (data.sellingPoints && !data.benefits) {
    data.benefits = data.sellingPoints.map(sp => ({
      benefit: sp.point || sp.benefit || sp,
      validPeriod: sp.validPeriod || ''
    }));
    delete data.sellingPoints;
  }
  // Old materialContents had 'merchantElements' instead of 'useVI'/'brandAppearance'
  if (data.materialContents) {
    data.materialContents = data.materialContents.map(mc => ({
      content: mc.content || '',
      useVI: mc.useVI || '否',
      brandAppearance: mc.brandAppearance || '否-不会出现商家logo',
      description: mc.description || '',
    }));
  }
  // Old timeSlots lacked 'startYear'/'endYear'/'materialNames'
  if (data.timeSlots) {
    data.timeSlots = data.timeSlots.map(ts => ({
      startYear: ts.startYear || 2026,
      startMonth: ts.startMonth,
      startDay: ts.startDay,
      endYear: ts.endYear || 2026,
      endMonth: ts.endMonth,
      endDay: ts.endDay,
      marketingGoal: ts.marketingGoal,
      materialNames: ts.materialNames || [],
    }));
  }
  // Migrate old flat materialContents/benefits into nested versions structure
  if (data.materialForms) {
    const oldContents = data.materialContents || [];
    const oldBenefits = data.benefits || [];
    data.materialForms = data.materialForms.map((mf, mfi) => {
      if (mf.versions && mf.versions.length > 0) return mf; // already migrated
      const count = Math.max(mf.versionCount || 1, 1);
      const versions = [];
      // Try 1:1 mapping if counts match
      if (oldContents.length === count) {
        for (let i = 0; i < count; i++) {
          versions.push({
            versionLabel: `v${i + 1}`,
            content: oldContents[i].content || '',
            useVI: oldContents[i].useVI || '否',
            brandAppearance: oldContents[i].brandAppearance || '否-不会出现商家logo',
            description: oldContents[i].description || '',
            benefits: (mfi === 0) ? oldBenefits.map(b => ({ benefit: b.benefit || '', validPeriod: b.validPeriod || '' })) : [],
            timeSlots: [],
          });
        }
      } else {
        // Put all content into first version only
        for (let i = 0; i < count; i++) {
          const mc = oldContents[i] || { content: '', useVI: '否', brandAppearance: '否-不会出现商家logo', description: '' };
          versions.push({
            versionLabel: `v${i + 1}`,
            content: mc.content || '',
            useVI: mc.useVI || '否',
            brandAppearance: mc.brandAppearance || '否-不会出现商家logo',
            description: mc.description || '',
            benefits: (i === 0 && mfi === 0) ? oldBenefits.map(b => ({ benefit: b.benefit || '', validPeriod: b.validPeriod || '' })) : [],
            timeSlots: [],
          });
        }
      }
      return { ...mf, versions };
    });
    delete data.materialContents;
    delete data.benefits;
  }
  // Remove stale top-level fields
  delete data.materialName;
  delete data.useVI;
  delete data.brandAppearance;
  delete data.year;
  return data;
}

// Enum whitelists (aligned with src/types/index.ts)
const VALID_BUSINESS_UNITS = [
  '淘宝品牌', '天猫品牌', '全明星-娱乐营销',
  '年轻人群营销 无限派对-高校',
  '整合营销（wendy）-惊喜盒子', '整合营销（wendy）-升温项目',
  '整合营销（米傲）-天猫榜单', '整合营销（米傲）-购物清单',
  '整合营销（卓尔）-会员购物金', '整合营销（卓尔）-周四会员日', '整合营销（卓尔）-1元预约',
  '整合营销（郑邦）-超级爆款', '整合营销（郑邦）-爆款盛典',
  '整合营销(00)-超级品类周',
  '内容', '淘宝直播',
  '快消行业', '食品行业',
  '特色IP-新品内容', '特色IP-小黑盒', '特色IP-U先试用',
  '特色IP-品牌超级会员日', '特色IP-超级新品计划',
  '特色IP-618超级大客计划', '特色IP-超级品牌福利社',
  '即时零售', '家装', '3C', '百补', '88VIP', '天合', '中国宝贝', '新媒体',
];
const VALID_DEMAND_STATUSES = ['draft', 'submitted', 'modification_requested', 'resource_confirmed'];
const VALID_TASK_STATUSES = ['todo', 'doing', 'done'];
const VALID_PRIORITIES = ['high', 'medium', 'low'];
const VALID_RESOURCE_TYPES = [
  '分众楼宇（商务+社区）', '户外LED', '地铁', '候车亭', '影院', '校园媒体', '机场', '高铁', '其他（定向媒体/区域）',
  '央视', 'OTT',
];
const MAX_STRING_LENGTH = 200;

function validateDemandFields(body, isPatch = false) {
  const errors = [];
  if ('businessUnit' in body && !VALID_BUSINESS_UNITS.includes(body.businessUnit)) {
    errors.push(`businessUnit 不在允许的枚举值内: ${VALID_BUSINESS_UNITS.join(', ')}`);
  }
  if ('projectName' in body && typeof body.projectName === 'string' && body.projectName.length > MAX_STRING_LENGTH) {
    errors.push(`projectName 长度不能超过 ${MAX_STRING_LENGTH} 字符`);
  }
  if ('status' in body && !VALID_DEMAND_STATUSES.includes(body.status)) {
    errors.push(`status 不在允许的枚举值内: ${VALID_DEMAND_STATUSES.join(', ')}`);
  }
  if ('customCities' in body && Array.isArray(body.customCities)) {
    for (const city of body.customCities) {
      if (city.resourceTypes && Array.isArray(city.resourceTypes)) {
        for (const rt of city.resourceTypes) {
          if (!VALID_RESOURCE_TYPES.includes(rt)) {
            errors.push(`resourceType "${rt}" 不在允许的枚举值内`);
          }
        }
      }
    }
  }
  if ('projectLinks' in body && Array.isArray(body.projectLinks)) {
    for (const link of body.projectLinks) {
      if (typeof link.url === 'string' && link.url.length > 2000) {
        errors.push('projectLinks.url 长度不能超过 2000 字符');
      }
      if (typeof link.label === 'string' && link.label.length > 100) {
        errors.push('projectLinks.label 长度不能超过 100 字符');
      }
    }
  }
  return errors;
}

function validateTaskFields(body, isPatch = false) {
  const errors = [];
  if ('status' in body && !VALID_TASK_STATUSES.includes(body.status)) {
    errors.push(`status 不在允许的枚举值内: ${VALID_TASK_STATUSES.join(', ')}`);
  }
  if ('priority' in body && !VALID_PRIORITIES.includes(body.priority)) {
    errors.push(`priority 不在允许的枚举值内: ${VALID_PRIORITIES.join(', ')}`);
  }
  if ('title' in body && typeof body.title === 'string' && body.title.length > MAX_STRING_LENGTH) {
    errors.push(`title 长度不能超过 ${MAX_STRING_LENGTH} 字符`);
  }
  return errors;
}

// Demands API
app.get('/api/demands', (req, res) => {
  try {
    const { status, filler } = req.query;
    const conditions = [];
    const params = [];
    // Filter by status using JSON data field
    if (status) {
      conditions.push("json_extract(data, '$.status') = ?");
      params.push(status);
    }
    // Filter by filler using JSON data field
    if (filler) {
      conditions.push("json_extract(data, '$.filler') = ?");
      params.push(filler);
    }
    const where = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
    const rows = db.prepare(`SELECT * FROM demands ${where} ORDER BY updated_at DESC`).all(...params);
    const items = rows.map(r => migrateDemandData({ id: r.id, ...JSON.parse(r.data), createdAt: r.created_at, updatedAt: r.updated_at }));
    res.json({ items, totalItems: items.length });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

app.get('/api/demands/:id', (req, res) => {
  try {
    const row = db.prepare('SELECT * FROM demands WHERE id = ?').get(req.params.id);
    if (!row) return res.status(404).json({ error: 'Not found' });
    res.json(migrateDemandData({ id: row.id, ...JSON.parse(row.data), createdAt: row.created_at, updatedAt: row.updated_at }));
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

app.post('/api/demands', (req, res) => {
  try {
    // Drafts don't require all fields
    const isDraft = req.body.status === 'draft';
    if (!isDraft) {
      const missing = [];
      if (!req.body.businessUnit) missing.push('businessUnit');
      if (!req.body.projectName) missing.push('projectName');
      if (missing.length > 0) {
        return res.status(400).json({ error: `缺少必填字段: ${missing.join(', ')}` });
      }
    }
    const validationErrors = validateDemandFields(req.body);
    if (validationErrors.length > 0) {
      return res.status(400).json({ error: validationErrors.join('; ') });
    }
    const id = genId();
    const { id: _, createdAt, updatedAt, ...rest } = req.body;
    const data = JSON.stringify(rest);
    const t = nowIso();
    db.prepare('INSERT INTO demands (id, data, created_at, updated_at) VALUES (?, ?, ?, ?)').run(id, data, t, t);
    res.json(migrateDemandData({ id, ...rest, createdAt: t, updatedAt: t }));
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

app.patch('/api/demands/:id', (req, res) => {
  try {
    const row = db.prepare('SELECT * FROM demands WHERE id = ?').get(req.params.id);
    if (!row) return res.status(404).json({ error: 'Not found' });
    const existing = JSON.parse(row.data);
    // Draft demands can be updated by anyone (demander auto-save/submit)
    // Non-draft demands require admin auth
    if (existing.status !== 'draft') {
      const token = req.headers['x-admin-token'];
      if (!token || !adminSessions.has(token)) {
        return res.status(403).json({ error: '需要管理员权限' });
      }
      const session = adminSessions.get(token);
      if (session.expires < Date.now()) {
        adminSessions.delete(token);
        return res.status(403).json({ error: '管理员会话已过期，请重新登录' });
      }
    }
    const validationErrors = validateDemandFields(req.body, true);
    if (validationErrors.length > 0) {
      return res.status(400).json({ error: validationErrors.join('; ') });
    }
    // Status transition guard: cannot regress from submitted/modification_requested/resource_confirmed back to draft
    const nonDraftStatuses = ['submitted', 'modification_requested', 'resource_confirmed'];
    if (req.body.status === 'draft' && nonDraftStatuses.includes(existing.status)) {
      return res.status(409).json({ error: `需求已${existing.status === 'submitted' ? '提交' : '处理中'}，不能回退为草稿` });
    }
    const { id, createdAt, updatedAt, ...safeBody } = req.body;
    const updated = { ...existing, ...safeBody };
    const data = JSON.stringify(updated);
    const t = nowIso();
    db.prepare('UPDATE demands SET data = ?, updated_at = ? WHERE id = ?').run(data, t, req.params.id);
    res.json(migrateDemandData({ id: req.params.id, ...updated, createdAt: row.created_at, updatedAt: t }));
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

// Tasks API
app.get('/api/tasks', (req, res) => {
  try {
    const rows = db.prepare('SELECT * FROM tasks ORDER BY updated_at DESC').all();
    res.json({
      items: rows.map(r => ({ id: r.id, demandId: r.demand_id, ...JSON.parse(r.data), createdAt: r.created_at, updatedAt: r.updated_at })),
      totalItems: rows.length
    });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

app.post('/api/tasks', (req, res) => {
  try {
    const missing = [];
    if (!req.body.title) missing.push('title');
    if (!req.body.assignee) missing.push('assignee');
    if (missing.length > 0) {
      return res.status(400).json({ error: `缺少必填字段: ${missing.join(', ')}` });
    }
    const validationErrors = validateTaskFields(req.body);
    if (validationErrors.length > 0) {
      return res.status(400).json({ error: validationErrors.join('; ') });
    }
    const id = genId();
    const { id: _, createdAt, updatedAt, demandId, ...rest } = req.body;
    const data = JSON.stringify(rest);
    const t = nowIso();
    db.prepare('INSERT INTO tasks (id, demand_id, data, created_at, updated_at) VALUES (?, ?, ?, ?, ?)')
      .run(id, demandId || '', data, t, t);
    res.json({ id, demandId: demandId || '', ...rest, createdAt: t, updatedAt: t });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

app.patch('/api/tasks/:id', requireAdmin, (req, res) => {
  try {
    const row = db.prepare('SELECT * FROM tasks WHERE id = ?').get(req.params.id);
    if (!row) return res.status(404).json({ error: 'Not found' });
    const validationErrors = validateTaskFields(req.body, true);
    if (validationErrors.length > 0) {
      return res.status(400).json({ error: validationErrors.join('; ') });
    }
    const existing = JSON.parse(row.data);
    const { id, createdAt, updatedAt, ...safeBody } = req.body;
    const updated = { ...existing, ...safeBody };
    const data = JSON.stringify(updated);
    const t = nowIso();
    db.prepare('UPDATE tasks SET data = ?, updated_at = ? WHERE id = ?').run(data, t, req.params.id);
    res.json({ id: req.params.id, demandId: row.demand_id, ...updated, createdAt: row.created_at, updatedAt: t });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

app.delete('/api/tasks/:id', requireAdmin, (req, res) => {
  try {
    const row = db.prepare('SELECT id FROM tasks WHERE id = ?').get(req.params.id);
    if (!row) return res.status(404).json({ error: 'Not found' });
    db.prepare('DELETE FROM tasks WHERE id = ?').run(req.params.id);
    res.json({ success: true });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

// Serve frontend static files (dist/)
app.use(express.static(join(__dirname, 'dist'), { index: false }));

// SPA fallback: non-API, non-static requests serve index.html
app.use((req, res, next) => {
  if (req.path.startsWith('/api/')) {
    return next();
  }
  res.sendFile(join(__dirname, 'dist', 'index.html'));
});

// Global error handling middleware
app.use((err, req, res, next) => {
  console.error(err);
  res.status(500).json({ error: '服务器内部错误' });
});

const PORT = process.env.PORT || 8090;

// Auto-backup database on startup (before opening DB to ensure consistent copy)
const dbPath = join(__dirname, 'data.sqlite');

app.listen(PORT, '0.0.0.0', () => {
  // Backup after server starts (DB is open in WAL mode, copy is safe)
  if (fs.existsSync(dbPath)) {
    try {
      const backupDir = join(__dirname, 'backups');
      if (!fs.existsSync(backupDir)) fs.mkdirSync(backupDir, { recursive: true });
      const ts = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
      const backupPath = join(backupDir, `data-${ts}.sqlite`);
      // Use SQLite backup API for consistent snapshot
      db.backup(backupPath).then(() => {
        console.log(`Database backup: ${backupPath}`);
        // Keep only last 10 backups
        const backups = fs.readdirSync(backupDir).filter(f => f.startsWith('data-') && f.endsWith('.sqlite')).sort();
        while (backups.length > 10) { fs.unlinkSync(join(backupDir, backups.shift())); }
      }).catch((err) => {
        console.error('Backup failed:', err.message);
      });
    } catch (err) {
      console.error('Backup error:', err.message);
    }
  }
  console.log(`Server running on http://0.0.0.0:${PORT} (API + frontend)`);
});
