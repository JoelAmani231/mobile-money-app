require('dotenv').config({ path: require('path').resolve(__dirname, '../../.env') });
const express   = require('express');
const bcrypt    = require('bcrypt');
const jwt       = require('jsonwebtoken');
const helmet    = require('helmet');
const cors      = require('cors');
const rateLimit = require('express-rate-limit');
const db        = require('../../shared/db');

const PORT            = parseInt(process.env.SENEGAL_PORT) || 5005;
const INTERNAL_SECRET = process.env.INTERNAL_SECRET || 'interpay_internal_key_2024';
const JWT_SECRET      = process.env.JWT_SECRET      || 'interpay_jwt_secret_2024';

// Return specific operator code based on phone prefix
const getOpCode = (phone) => String(phone).startsWith('77') ? 'WAVE_SN' : 'ORANGE_SN';
const getOpName = (phone) => String(phone).startsWith('77') ? 'Wave SN'  : 'Orange SN';

const app = express();
app.use(helmet({ crossOriginResourcePolicy: false }));
app.use(cors({ origin: '*' }));
app.use(express.json({ limit: '10kb' }));
app.use(rateLimit({ windowMs: 15 * 60 * 1000, max: 200 }));

const internalOnly = (req, res, next) => {
  if (req.headers['x-internal-secret'] !== INTERNAL_SECRET)
    return res.status(403).json({ success: false, error: 'Forbidden.' });
  next();
};

app.get('/health', (req, res) =>
  res.json({ success: true, name: 'Senegal', prefixes: ['77','76'], port: PORT }));

app.post('/auth/register', async (req, res) => {
  const { phone, full_name, pin } = req.body;
  if (!phone || !full_name || !pin) return res.status(400).json({ success: false, error: 'phone, full_name and pin are required.' });
  const phoneStr = String(phone);
  if (!['77','76'].some(p => phoneStr.startsWith(p)))
    return res.status(400).json({ success: false, error: 'Senegal numbers must start with 77 or 76.' });
  try {
    const [[existing]] = await db.execute('SELECT id FROM senegal_clients WHERE phone = ?', [phone]);
    if (existing) return res.status(409).json({ success: false, error: 'This phone is already registered.' });
    const pin_hash = await bcrypt.hash(String(pin), 10);
    const network  = phoneStr.startsWith('77') ? 'wave' : 'orange';
    const [result] = await db.execute(
      'INSERT INTO senegal_clients (phone, full_name, pin_hash, balance, network) VALUES (?, ?, ?, 10000, ?)',
      [phone, full_name.trim(), pin_hash, network]
    );
    const opCode = getOpCode(phone);
    const token  = jwt.sign({ userId: result.insertId, operator: opCode, phone }, JWT_SECRET, { expiresIn: '24h' });
    return res.status(201).json({ success: true, data: { token, user: { id: result.insertId, name: full_name.trim(), phone, balance: 10000, operator: opCode } } });
  } catch (err) { return res.status(500).json({ success: false, error: err.message }); }
});

app.post('/auth/login', async (req, res) => {
  const { phone, pin } = req.body;
  try {
    const [[user]] = await db.execute('SELECT * FROM senegal_clients WHERE phone = ?', [phone]);
    if (!user) return res.status(401).json({ success: false, error: 'Phone number not found.' });
    const valid = await bcrypt.compare(String(pin), user.pin_hash);
    if (!valid) return res.status(401).json({ success: false, error: 'Incorrect PIN.' });
    await db.execute('UPDATE senegal_clients SET last_login=NOW(), login_count=login_count+1 WHERE id=?', [user.id]);
    const opCode = getOpCode(phone);
    const token  = jwt.sign({ userId: user.id, operator: opCode, phone: user.phone }, JWT_SECRET, { expiresIn: '24h' });
    return res.json({ success: true, data: { token, user: { id: user.id, name: user.full_name, phone: user.phone, balance: parseFloat(user.balance), operator: opCode } } });
  } catch (err) { return res.status(500).json({ success: false, error: err.message }); }
});

app.get('/internal/account/:phone', internalOnly, async (req, res) => {
  const [[user]] = await db.execute('SELECT id, phone, full_name, balance FROM senegal_clients WHERE phone = ?', [req.params.phone]);
  if (!user) return res.status(404).json({ success: false, error: 'Account not found.' });
  return res.json({ success: true, data: { ...user, balance: parseFloat(user.balance), operator: getOpCode(req.params.phone) } });
});

app.post('/internal/debit', internalOnly, async (req, res) => {
  const { phone, amount, pin } = req.body;
  const numAmount = parseFloat(amount);
  const conn = await db.getConnection();
  try {
    await conn.beginTransaction();
    const [[user]] = await conn.execute('SELECT * FROM senegal_clients WHERE phone = ? FOR UPDATE', [phone]);
    if (!user) { await conn.rollback(); return res.status(404).json({ success: false, error: 'Account not found.' }); }
    if (pin) {
      const valid = await bcrypt.compare(String(pin), user.pin_hash);
      if (!valid) { await conn.rollback(); return res.status(401).json({ success: false, error: 'Incorrect PIN.' }); }
    }
    if (parseFloat(user.balance) < numAmount) { await conn.rollback(); return res.status(400).json({ success: false, error: `Insufficient balance. Required: ${numAmount.toLocaleString()} XOF.` }); }
    await conn.execute('UPDATE senegal_clients SET balance = balance - ? WHERE phone = ?', [numAmount, phone]);
    await conn.commit();
    const [[updated]] = await db.execute('SELECT balance FROM senegal_clients WHERE phone = ?', [phone]);
    return res.json({ success: true, data: { phone, debited: numAmount, newBalance: parseFloat(updated.balance), operator: getOpCode(phone) } });
  } catch (err) { await conn.rollback(); return res.status(500).json({ success: false, error: err.message }); }
  finally { conn.release(); }
});

app.post('/internal/credit', internalOnly, async (req, res) => {
  const { phone, amount } = req.body;
  const numAmount = parseFloat(amount);
  try {
    const [[user]] = await db.execute('SELECT id FROM senegal_clients WHERE phone = ?', [phone]);
    if (!user) return res.status(404).json({ success: false, error: `Account not found on ${getOpName(phone)} network.` });
    await db.execute('UPDATE senegal_clients SET balance = balance + ? WHERE phone = ?', [numAmount, phone]);
    const [[updated]] = await db.execute('SELECT balance FROM senegal_clients WHERE phone = ?', [phone]);
    return res.json({ success: true, data: { phone, credited: numAmount, newBalance: parseFloat(updated.balance), operator: getOpCode(phone) } });
  } catch (err) { return res.status(500).json({ success: false, error: err.message }); }
});

app.get('/internal/balance/:phone', internalOnly, async (req, res) => {
  const [[user]] = await db.execute('SELECT balance FROM senegal_clients WHERE phone = ?', [req.params.phone]);
  if (!user) return res.status(404).json({ success: false, error: 'Account not found.' });
  return res.json({ success: true, data: { balance: parseFloat(user.balance), operator: getOpCode(req.params.phone) } });
});

app.listen(PORT, () => console.log(`📡 Senegal server (WAVE_SN + ORANGE_SN) running on http://localhost:${PORT}`));
