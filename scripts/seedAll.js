// scripts/seedAll.js
require('dotenv').config();
const bcrypt = require('bcrypt');
const mysql  = require('mysql2/promise');

const pool = mysql.createPool({
  host:     process.env.DB_HOST     || 'localhost',
  user:     process.env.DB_USER     || 'root',
  password: process.env.DB_PASSWORD || '',
  database: process.env.DB_NAME     || 'interpay_app',
});

// Wave uses 01/05/07 prefixes — no Djamo
const SEED_DATA = [
  { table: 'moov_clients',   operator: 'MOOV',   users: [
    { phone: '0112345678', full_name: 'Jean Moov',    pin: '1234', balance: 100000 },
    { phone: '0198765432', full_name: 'Alice Moov',   pin: '5678', balance: 50000  },
  ]},
  { table: 'orange_clients', operator: 'ORANGE', users: [
    { phone: '0712345678', full_name: 'Jean Orange',  pin: '1234', balance: 150000 },
    { phone: '0787654321', full_name: 'Alice Orange', pin: '5678', balance: 75000  },
  ]},
  { table: 'mtn_clients',    operator: 'MTN',    users: [
    { phone: '0512345678', full_name: 'Jean MTN',     pin: '1234', balance: 80000  },
    { phone: '0556789012', full_name: 'Alice MTN',    pin: '5678', balance: 60000  },
  ]},
  // Wave clients on 01/05/07 prefixes
  { table: 'wave_clients',   operator: 'WAVE',   users: [
    { phone: '0712398765', full_name: 'Jean Wave',    pin: '1234', balance: 120000 },
    { phone: '0512398765', full_name: 'Alice Wave',   pin: '5678', balance: 40000  },
  ]},
  // SÉNÉGAL — Wave SN (77x), Orange SN (76x)
  { table: 'senegal_clients', operator: 'INTL_SN', users: [
    { phone: '7712345678', full_name: 'Mamadou Diallo',  pin: '1234', balance: 50000, network: 'wave'   },
    { phone: '7798765432', full_name: 'Fatou Ndiaye',    pin: '5678', balance: 30000, network: 'wave'   },
    { phone: '7612345678', full_name: 'Oumar Sow',       pin: '1234', balance: 75000, network: 'orange' },
    { phone: '7687654321', full_name: 'Aissatou Ba',     pin: '5678', balance: 40000, network: 'orange' },
  ]},
  // BURKINA FASO — Orange BF (55x), Moov BF (60x)
  { table: 'burkina_clients', operator: 'INTL_BF', users: [
    { phone: '5512345678', full_name: 'Adama Ouedraogo', pin: '1234', balance: 60000, network: 'orange' },
    { phone: '5587654321', full_name: 'Mariam Traore',   pin: '5678', balance: 35000, network: 'orange' },
    { phone: '6012345678', full_name: 'Ibrahim Kabore',  pin: '1234', balance: 45000, network: 'moov'   },
    { phone: '6076543210', full_name: 'Safiatou Zongo',  pin: '5678', balance: 25000, network: 'moov'   },
  ]},
];

async function seed() {
  console.log('\n🌱 Seeding operator clients...\n');
  let total = 0;
  for (const { table, operator, users } of SEED_DATA) {
    console.log(`📡 ${operator}:`);
    for (const u of users) {
      try {
        const pin_hash = await bcrypt.hash(u.pin, 10);
        const cols = u.network
          ? '(phone, full_name, pin_hash, balance, network)'
          : '(phone, full_name, pin_hash, balance)';
        const vals = u.network
          ? [u.phone, u.full_name, pin_hash, u.balance, u.network]
          : [u.phone, u.full_name, pin_hash, u.balance];
        const placeholders = u.network ? '(?, ?, ?, ?, ?)' : '(?, ?, ?, ?)';
        await pool.execute(
          `INSERT INTO ${table} ${cols} VALUES ${placeholders}
           ON DUPLICATE KEY UPDATE full_name=VALUES(full_name), balance=VALUES(balance)${u.network ? ', network=VALUES(network)' : ''}`,
          vals
        );
        console.log(`   ✅ ${u.full_name} (${u.phone}) — PIN: ${u.pin} — ${u.balance.toLocaleString()} XOF`);
        total++;
      } catch (err) {
        console.error(`   ❌ ${u.full_name}: ${err.message}`);
      }
    }
    console.log('');
  }
  console.log(`✅ Done! ${total} clients seeded.\n`);
  console.log('Test accounts:');
  console.log('  Moov:   0112345678 / PIN 1234');
  console.log('  Orange: 0712345678 / PIN 1234');
  console.log('  MTN:    0512345678 / PIN 1234');
  console.log('  Wave:   0712398765 / PIN 1234  (07 prefix)');
  console.log('  Wave:   0512398765 / PIN 1234  (05 prefix)');
  console.log('  Sénégal Wave:   7712345678 / PIN 1234');
  console.log('  Sénégal Orange: 7612345678 / PIN 1234');
  console.log('  Burkina Orange: 5512345678 / PIN 1234');
  console.log('  Burkina Moov:   6012345678 / PIN 1234');
  process.exit(0);
}
seed().catch(err => { console.error(err); process.exit(1); });
