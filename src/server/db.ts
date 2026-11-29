import { DatabaseSync } from 'node:sqlite';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';

const dataDir = path.resolve(process.cwd(), 'data');
fs.mkdirSync(dataDir, { recursive: true });

const dbPath = path.join(dataDir, 'bloodbank.db');
export const sqlite = new DatabaseSync(dbPath);

sqlite.exec(`
  PRAGMA journal_mode = WAL;
  PRAGMA foreign_keys = ON;

  CREATE TABLE IF NOT EXISTS app_settings (
    key TEXT PRIMARY KEY,
    value TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS blood_banks (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    city TEXT NOT NULL,
    address TEXT NOT NULL,
    phone TEXT NOT NULL,
    hours TEXT NOT NULL,
    lat REAL NOT NULL,
    lng REAL NOT NULL,
    verified INTEGER NOT NULL DEFAULT 0,
    status TEXT NOT NULL DEFAULT 'pending',
    image_url TEXT NOT NULL,
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    email TEXT NOT NULL UNIQUE,
    password_hash TEXT NOT NULL,
    name TEXT NOT NULL,
    role TEXT NOT NULL DEFAULT 'donor',
    bank_id INTEGER REFERENCES blood_banks(id) ON DELETE SET NULL,
    phone TEXT,
    phone_verified INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS donors (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL UNIQUE REFERENCES users(id) ON DELETE CASCADE,
    name TEXT NOT NULL,
    blood_group TEXT NOT NULL,
    city TEXT NOT NULL,
    phone TEXT NOT NULL,
    age INTEGER NOT NULL,
    weight INTEGER NOT NULL,
    last_donation_date TEXT,
    available INTEGER NOT NULL DEFAULT 1,
    consent_given INTEGER NOT NULL DEFAULT 1,
    leaderboard_opt_in INTEGER NOT NULL DEFAULT 0,
    donations_count INTEGER NOT NULL DEFAULT 0,
    verified INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS donation_history (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    donor_id INTEGER NOT NULL REFERENCES donors(id) ON DELETE CASCADE,
    bank_id INTEGER REFERENCES blood_banks(id) ON DELETE SET NULL,
    bank_name TEXT NOT NULL,
    blood_group TEXT NOT NULL,
    units INTEGER NOT NULL DEFAULT 1,
    donated_at TEXT NOT NULL,
    certificate_code TEXT NOT NULL UNIQUE
  );

  CREATE TABLE IF NOT EXISTS stock_batches (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    bank_id INTEGER NOT NULL REFERENCES blood_banks(id) ON DELETE CASCADE,
    blood_group TEXT NOT NULL,
    units INTEGER NOT NULL,
    collection_date TEXT NOT NULL,
    expiry_date TEXT NOT NULL,
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS blood_requests (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    requester_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    patient_name TEXT NOT NULL,
    blood_group TEXT NOT NULL,
    units INTEGER NOT NULL,
    hospital TEXT NOT NULL,
    city TEXT NOT NULL,
    urgency TEXT NOT NULL DEFAULT 'normal',
    contact_phone TEXT NOT NULL,
    verified_hospital INTEGER NOT NULL DEFAULT 0,
    status TEXT NOT NULL DEFAULT 'open',
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS request_responses (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    request_id INTEGER NOT NULL REFERENCES blood_requests(id) ON DELETE CASCADE,
    donor_id INTEGER NOT NULL REFERENCES donors(id) ON DELETE CASCADE,
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    message TEXT NOT NULL DEFAULT '',
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    UNIQUE(request_id, donor_id)
  );

  CREATE TABLE IF NOT EXISTS reports (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    request_id INTEGER NOT NULL REFERENCES blood_requests(id) ON DELETE CASCADE,
    reporter_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    reason TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'pending',
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS transfers (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    from_bank_id INTEGER NOT NULL REFERENCES blood_banks(id) ON DELETE CASCADE,
    to_bank_id INTEGER NOT NULL REFERENCES blood_banks(id) ON DELETE CASCADE,
    blood_group TEXT NOT NULL,
    units INTEGER NOT NULL,
    status TEXT NOT NULL DEFAULT 'pending',
    notes TEXT NOT NULL DEFAULT '',
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    updated_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS appointments (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    donor_id INTEGER NOT NULL REFERENCES donors(id) ON DELETE CASCADE,
    bank_id INTEGER NOT NULL REFERENCES blood_banks(id) ON DELETE CASCADE,
    appointment_date TEXT NOT NULL,
    slot TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'pending',
    notes TEXT NOT NULL DEFAULT '',
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS events (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    title TEXT NOT NULL,
    organizer TEXT NOT NULL,
    city TEXT NOT NULL,
    venue TEXT NOT NULL,
    event_date TEXT NOT NULL,
    time_range TEXT NOT NULL,
    description TEXT NOT NULL,
    image_url TEXT NOT NULL,
    rsvp_count INTEGER NOT NULL DEFAULT 0
  );

  CREATE TABLE IF NOT EXISTS notifications (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    type TEXT NOT NULL,
    title TEXT NOT NULL,
    body TEXT NOT NULL,
    link_page TEXT NOT NULL DEFAULT 'home',
    read INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS audit_logs (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    actor_id INTEGER,
    actor_name TEXT NOT NULL,
    action TEXT NOT NULL,
    target_type TEXT NOT NULL,
    target_id TEXT NOT NULL,
    details TEXT NOT NULL,
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );
`);

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

export function verifyPassword(password: string, storedHash: string): boolean {
  const parts = storedHash.split(':');
  if (parts.length !== 2) return false;
  const [salt, keyHex] = parts;
  const derived = crypto.scryptSync(password, salt, 64);
  const keyBuf = Buffer.from(keyHex, 'hex');
  if (derived.length !== keyBuf.length) return false;
  return crypto.timingSafeEqual(derived, keyBuf);
}

function addDaysISO(daysOffset: number): string {
  const d = new Date();
  d.setDate(d.getDate() + daysOffset);
  return d.toISOString().slice(0, 10);
}

function seedDatabaseIfEmpty() {
  const existingBanks = sqlite.prepare('SELECT COUNT(*) as count FROM blood_banks').get() as { count: number };
  if (existingBanks.count > 0) return;

  // Seed default announcement
  sqlite
    .prepare('INSERT OR IGNORE INTO app_settings (key, value) VALUES (?, ?)')
    .run('announcement_enabled', '1');
  sqlite
    .prepare('INSERT OR IGNORE INTO app_settings (key, value) VALUES (?, ?)')
    .run(
      'announcement_text',
      'O- and AB- reserves are critically low across metro centers this week. Eligible donors are encouraged to book a morning slot.',
    );

  // Seed Blood Banks
  const insertBank = sqlite.prepare(`
    INSERT INTO blood_banks (name, city, address, phone, hours, lat, lng, verified, status, image_url)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  const banksData = [
    [
      'City Medical Center Blood Bank',
      'Mumbai',
      '142 Marine Lines Ave, South Mumbai 400020',
      '+91 22 4890 1122',
      '24 Hours (Emergency) · Mon–Sun',
      18.9438,
      72.8231,
      1,
      'approved',
      '/src/assets/images/bank_city_medical_1795932356742.jpg',
    ],
    [
      'Metro Heart & Trauma Blood Center',
      'Delhi',
      '88 Ring Road, Ansari Nagar, New Delhi 110029',
      '+91 11 2658 8700',
      '24 Hours (Emergency) · Mon–Sun',
      28.5672,
      77.21,
      1,
      'approved',
      '/src/assets/images/process_screening_lab_1795932356694.jpg',
    ],
    [
      'Sahyadri Regional Blood Services',
      'Bengaluru',
      '24 Residency Rd, Shanthala Nagar, Bengaluru 560025',
      '+91 80 4123 5590',
      '07:00 AM – 10:00 PM · Mon–Sun',
      12.9716,
      77.5946,
      1,
      'approved',
      '/src/assets/images/bank_city_medical_1795932356742.jpg',
    ],
    [
      'Deccan Lifeline Blood Foundation',
      'Hyderabad',
      '19 Jubilee Hills Rd No. 12, Hyderabad 500033',
      '+91 40 2354 9911',
      '08:00 AM – 09:00 PM · Mon–Sat',
      17.4318,
      78.4071,
      1,
      'approved',
      '/src/assets/images/process_screening_lab_1795932356694.jpg',
    ],
    [
      'Sahyadri West Care Blood Center',
      'Pune',
      '512 Fergusson College Rd, Shivajinagar, Pune 411004',
      '+91 20 2567 3312',
      '08:00 AM – 08:00 PM · Mon–Sun',
      18.5204,
      73.8567,
      1,
      'approved',
      '/src/assets/images/bank_city_medical_1795932356742.jpg',
    ],
    [
      'Coastal Community Blood Bank',
      'Chennai',
      '75 Greams Lane, Thousand Lights, Chennai 600006',
      '+91 44 2829 4400',
      '08:00 AM – 09:00 PM · Mon–Sun',
      13.0622,
      80.2518,
      0,
      'pending',
      '/src/assets/images/event_community_drive_1795932356554.jpg',
    ],
  ] as const;

  const bankIds: number[] = [];
  for (const b of banksData) {
    const res = insertBank.run(...b);
    bankIds.push(Number(res.lastInsertRowid));
  }

  // Seed Stock Batches (valid, expiring soon <= 5 days, and 1 expired to test exclusion)
  const insertBatch = sqlite.prepare(`
    INSERT INTO stock_batches (bank_id, blood_group, units, collection_date, expiry_date)
    VALUES (?, ?, ?, ?, ?)
  `);

  const batchConfigs: [number, string, number, number, number][] = [
    [bankIds[0], 'A+', 18, -10, 25],
    [bankIds[0], 'A-', 4, -31, 4], // expiring soon
    [bankIds[0], 'B+', 22, -8, 27],
    [bankIds[0], 'B-', 0, -20, 15],
    [bankIds[0], 'AB+', 11, -12, 23],
    [bankIds[0], 'AB-', 2, -32, 3], // expiring soon
    [bankIds[0], 'O+', 26, -6, 29],
    [bankIds[0], 'O-', 3, -25, 10],
    [bankIds[0], 'A+', 5, -40, -5], // expired (must be excluded)

    [bankIds[1], 'A+', 14, -14, 21],
    [bankIds[1], 'A-', 6, -15, 20],
    [bankIds[1], 'B+', 16, -9, 26],
    [bankIds[1], 'B-', 5, -33, 2], // expiring soon
    [bankIds[1], 'AB+', 12, -10, 25],
    [bankIds[1], 'AB-', 1, -28, 7],
    [bankIds[1], 'O+', 19, -5, 30],
    [bankIds[1], 'O-', 4, -22, 13],

    [bankIds[2], 'A+', 12, -12, 23],
    [bankIds[2], 'A-', 3, -18, 17],
    [bankIds[2], 'B+', 15, -7, 28],
    [bankIds[2], 'B-', 2, -21, 14],
    [bankIds[2], 'AB+', 8, -11, 24],
    [bankIds[2], 'AB-', 0, -20, 15],
    [bankIds[2], 'O+', 24, -4, 31],
    [bankIds[2], 'O-', 7, -14, 21],

    [bankIds[3], 'A+', 11, -10, 25],
    [bankIds[3], 'A-', 5, -20, 15],
    [bankIds[3], 'B+', 14, -12, 23],
    [bankIds[3], 'B-', 4, -15, 20],
    [bankIds[3], 'AB+', 10, -8, 27],
    [bankIds[3], 'AB-', 2, -31, 4], // expiring soon
    [bankIds[3], 'O+', 17, -6, 29],
    [bankIds[3], 'O-', 2, -19, 16],

    [bankIds[4], 'A+', 13, -8, 27],
    [bankIds[4], 'A-', 4, -14, 21],
    [bankIds[4], 'B+', 11, -12, 23],
    [bankIds[4], 'B-', 3, -17, 18],
    [bankIds[4], 'AB+', 9, -9, 26],
    [bankIds[4], 'AB-', 1, -24, 11],
    [bankIds[4], 'O+', 15, -7, 28],
    [bankIds[4], 'O-', 5, -16, 19],
  ];

  for (const [bankId, bg, units, colOffset, expOffset] of batchConfigs) {
    insertBatch.run(bankId, bg, units, addDaysISO(colOffset), addDaysISO(expOffset));
  }

  // Seed Sample Users & Donors
  const insertUser = sqlite.prepare(`
    INSERT INTO users (email, password_hash, name, role, bank_id, phone, phone_verified)
    VALUES (?, ?, ?, ?, ?, ?, ?)
  `);

  const demoPass = hashPassword('VitalDrop#2026');
  const u1 = Number(
    insertUser.run('aarav.sharma@example.org', demoPass, 'Aarav Sharma', 'donor', null, '+91 98201 44510', 1)
      .lastInsertRowid,
  );
  const u2 = Number(
    insertUser.run('priya.nair@example.org', demoPass, 'Priya Nair', 'donor', null, '+91 98450 22911', 1)
      .lastInsertRowid,
  );
  const u3 = Number(
    insertUser.run('rohan.desai@example.org', demoPass, 'Rohan Desai', 'donor', null, '+91 98112 77823', 1)
      .lastInsertRowid,
  );
  const u4 = Number(
    insertUser.run('meera.iyer@example.org', demoPass, 'Meera Iyer', 'donor', null, '+91 98801 33412', 1)
      .lastInsertRowid,
  );
  const adminMumbai = Number(
    insertUser.run('bank.mumbai@vitaldrop.org', demoPass, 'Dr. Kavita Rao', 'bank_admin', bankIds[0], '+91 22 4890 1122', 1)
      .lastInsertRowid,
  );
  const adminDelhi = Number(
    insertUser.run('bank.delhi@vitaldrop.org', demoPass, 'Dr. Vikram Mehta', 'bank_admin', bankIds[1], '+91 11 2658 8700', 1)
      .lastInsertRowid,
  );

  const insertDonor = sqlite.prepare(`
    INSERT INTO donors (user_id, name, blood_group, city, phone, age, weight, last_donation_date, available, consent_given, leaderboard_opt_in, donations_count, verified)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  const d1 = Number(
    insertDonor.run(u1, 'Aarav Sharma', 'O-', 'Mumbai', '+91 98201 44510', 29, 72, addDaysISO(-120), 1, 1, 1, 11, 1)
      .lastInsertRowid,
  );
  const d2 = Number(
    insertDonor.run(u2, 'Priya Nair', 'A+', 'Bengaluru', '+91 98450 22911', 31, 61, addDaysISO(-105), 1, 1, 1, 7, 1)
      .lastInsertRowid,
  );
  const d3 = Number(
    insertDonor.run(u3, 'Rohan Desai', 'B+', 'Delhi', '+91 98112 77823', 26, 75, addDaysISO(-45), 1, 1, 1, 4, 1)
      .lastInsertRowid,
  );
  const d4 = Number(
    insertDonor.run(u4, 'Meera Iyer', 'AB-', 'Mumbai', '+91 98801 33412', 34, 58, addDaysISO(-180), 1, 1, 1, 6, 1)
      .lastInsertRowid,
  );

  // Seed Donation History
  const insertHistory = sqlite.prepare(`
    INSERT INTO donation_history (donor_id, bank_id, bank_name, blood_group, units, donated_at, certificate_code)
    VALUES (?, ?, ?, ?, ?, ?, ?)
  `);
  insertHistory.run(d1, bankIds[0], 'City Medical Center Blood Bank', 'O-', 1, addDaysISO(-120), 'VD-2026-8841');
  insertHistory.run(d1, bankIds[0], 'City Medical Center Blood Bank', 'O-', 1, addDaysISO(-230), 'VD-2026-4120');
  insertHistory.run(d2, bankIds[2], 'Sahyadri Regional Blood Services', 'A+', 1, addDaysISO(-105), 'VD-2026-7732');
  insertHistory.run(d3, bankIds[1], 'Metro Heart & Trauma Blood Center', 'B+', 1, addDaysISO(-45), 'VD-2026-9015');
  insertHistory.run(d4, bankIds[0], 'City Medical Center Blood Bank', 'AB-', 1, addDaysISO(-180), 'VD-2026-5509');

  // Seed Blood Requests
  const insertRequest = sqlite.prepare(`
    INSERT INTO blood_requests (requester_id, patient_name, blood_group, units, hospital, city, urgency, contact_phone, verified_hospital, status)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  const r1 = Number(
    insertRequest.run(
      u2,
      'Ananya Kulkarni',
      'O-',
      2,
      'Lilavati Hospital ICU',
      'Mumbai',
      'emergency',
      '+91 98204 55102',
      1,
      'open',
    ).lastInsertRowid,
  );
  const r2 = Number(
    insertRequest.run(
      u3,
      'Rajesh Malhotra',
      'B-',
      3,
      'AIIMS Trauma Center',
      'Delhi',
      'urgent',
      '+91 98114 90231',
      1,
      'open',
    ).lastInsertRowid,
  );
  const r3 = Number(
    insertRequest.run(
      u4,
      'Suresh Reddy',
      'AB-',
      1,
      'Apollo Health City',
      'Hyderabad',
      'urgent',
      '+91 98490 77112',
      1,
      'open',
    ).lastInsertRowid,
  );
  const r4 = Number(
    insertRequest.run(
      u1,
      'Neha Joshi',
      'A+',
      2,
      'Manipal Hospital',
      'Bengaluru',
      'normal',
      '+91 98451 66091',
      1,
      'fulfilled',
    ).lastInsertRowid,
  );

  // Seed initial response on request 1
  sqlite
    .prepare(
      'INSERT INTO request_responses (request_id, donor_id, user_id, message) VALUES (?, ?, ?, ?)',
    )
    .run(r1, d1, u1, 'Available right now, 15 minutes from Lilavati Hospital.');

  // Seed Transfers
  sqlite
    .prepare(
      'INSERT INTO transfers (from_bank_id, to_bank_id, blood_group, units, status, notes) VALUES (?, ?, ?, ?, ?, ?)',
    )
    .run(bankIds[2], bankIds[0], 'O-', 3, 'pending', 'Emergency trauma ICU reserve replenishment');
  sqlite
    .prepare(
      'INSERT INTO transfers (from_bank_id, to_bank_id, blood_group, units, status, notes) VALUES (?, ?, ?, ?, ?, ?)',
    )
    .run(bankIds[0], bankIds[1], 'B+', 4, 'completed', 'Scheduled weekly balancing');

  // Seed Appointments
  sqlite
    .prepare(
      'INSERT INTO appointments (donor_id, bank_id, appointment_date, slot, status, notes) VALUES (?, ?, ?, ?, ?, ?)',
    )
    .run(d1, bankIds[0], addDaysISO(2), '10:00 AM', 'confirmed', 'Routine whole blood donation');
  sqlite
    .prepare(
      'INSERT INTO appointments (donor_id, bank_id, appointment_date, slot, status, notes) VALUES (?, ?, ?, ?, ?, ?)',
    )
    .run(d2, bankIds[2], addDaysISO(4), '11:30 AM', 'pending', 'Morning camp check-in');

  // Seed Events
  const insertEvent = sqlite.prepare(`
    INSERT INTO events (title, organizer, city, venue, event_date, time_range, description, image_url, rsvp_count)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);
  insertEvent.run(
    'Mumbai Winter Civic Blood Drive',
    'City Medical Center & Rotary Club',
    'Mumbai',
    'Bandra Civic Auditorium, Hall B',
    addDaysISO(6),
    '09:00 AM – 04:00 PM',
    'Walk-in screening, rapid hemoglobin checks, hydration lounge, and instant digital certificates.',
    '/src/assets/images/event_community_drive_1795932356554.jpg',
    64,
  );
  insertEvent.run(
    'Bengaluru Tech Park Donation Camp',
    'Sahyadri Regional Blood Services',
    'Bengaluru',
    'Embassy TechVillage Atrium',
    addDaysISO(11),
    '10:00 AM – 05:00 PM',
    'Dedicated donor stations for rare Rh-negative and platelet volunteers with full lab screening.',
    '/src/assets/images/hero_blood_donation_1795932355938.jpg',
    48,
  );
  insertEvent.run(
    'Delhi University Youth Blood Camp',
    'Metro Heart & Trauma Blood Center',
    'Delhi',
    'North Campus Convocation Hall',
    addDaysISO(18),
    '09:30 AM – 03:30 PM',
    'First-time donor friendly camp featuring pre-donation health consultation and nutrition kits.',
    '/src/assets/images/process_screening_lab_1795932356694.jpg',
    92,
  );

  // Seed Notifications
  sqlite
    .prepare('INSERT INTO notifications (user_id, type, title, body, link_page) VALUES (?, ?, ?, ?, ?)')
    .run(
      u1,
      'request_match',
      'Urgent O- Match in Mumbai',
      'Lilavati Hospital ICU needs 2 units of O- blood. Your donor profile is eligible.',
      'requests',
    );
  sqlite
    .prepare('INSERT INTO notifications (user_id, type, title, body, link_page) VALUES (?, ?, ?, ?, ?)')
    .run(
      adminMumbai,
      'transfer_request',
      'Incoming Stock Transfer Update',
      'Transfer of 3 units O- from Sahyadri Regional Blood Services is pending review.',
      'bank-dashboard',
    );
  sqlite
    .prepare('INSERT INTO notifications (user_id, type, title, body, link_page) VALUES (?, ?, ?, ?, ?)')
    .run(
      adminDelhi,
      'stock_alert',
      'Batch Expiring Soon',
      'B- batch (5 units) at Metro Heart & Trauma Blood Center expires within 2 days.',
      'bank-dashboard',
    );

  // Seed Audit Logs
  const insertLog = sqlite.prepare(`
    INSERT INTO audit_logs (actor_id, actor_name, action, target_type, target_id, details)
    VALUES (?, ?, ?, ?, ?, ?)
  `);
  insertLog.run(
    adminMumbai,
    'Dr. Kavita Rao',
    'VERIFY_STOCK_BATCH',
    'blood_bank',
    String(bankIds[0]),
    'Verified morning cold-chain inventory across 8 blood groups.',
  );
  insertLog.run(
    u1,
    'Aarav Sharma',
    'RESPOND_EMERGENCY_REQUEST',
    'blood_request',
    String(r1),
    'Donor pledged O- response for Lilavati Hospital ICU.',
  );

  // Also ensure r2/r3/r4 referenced cleanly
  void r2;
  void r3;
  void r4;
}

seedDatabaseIfEmpty();
