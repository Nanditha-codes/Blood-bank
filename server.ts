import 'dotenv/config';
import express from 'express';
import type { Request, Response } from 'express';
import path from 'node:path';
import fs from 'node:fs';
import crypto from 'node:crypto';
import { sqlite, hashPassword, verifyPassword } from './src/server/db.ts';
import {
  signToken,
  optionalAuth,
  requireAuth,
  requireRole,
  type AuthenticatedRequest,
} from './src/server/auth.ts';
import { BLOOD_GROUPS, type BloodGroup } from './src/types/blood.ts';
import { calculateEligibility } from './src/utils/bloodUtils.ts';

const app = express();
const PORT = Number(process.env.PORT || 3000);

app.use(express.json({ limit: '1mb' }));

// Ephemeral in-memory OTP verification store (5 min expiry)
const pendingPhoneOtps = new Map<number, { phone: string; code: string; expiresAt: number }>();

function todayISO(): string {
  return new Date().toISOString().slice(0, 10);
}

function addDaysISO(daysOffset: number): string {
  const d = new Date();
  d.setDate(d.getDate() + daysOffset);
  return d.toISOString().slice(0, 10);
}

function writeAudit(
  actorId: number | null,
  actorName: string,
  action: string,
  targetType: string,
  targetId: string,
  details: string,
) {
  sqlite
    .prepare(
      'INSERT INTO audit_logs (actor_id, actor_name, action, target_type, target_id, details) VALUES (?, ?, ?, ?, ?, ?)',
    )
    .run(actorId, actorName, action, targetType, targetId, details);
}

function createNotification(
  userId: number,
  type: string,
  title: string,
  body: string,
  linkPage: string,
) {
  sqlite
    .prepare(
      'INSERT INTO notifications (user_id, type, title, body, link_page) VALUES (?, ?, ?, ?, ?)',
    )
    .run(userId, type, title, body, linkPage);
}

function getStockForBank(bankId: number) {
  const today = todayISO();
  const soonDate = addDaysISO(5);
  const batches = sqlite
    .prepare(
      'SELECT id, bank_id, blood_group, units, collection_date, expiry_date FROM stock_batches WHERE bank_id = ? ORDER BY expiry_date ASC',
    )
    .all(bankId) as {
    id: number;
    bank_id: number;
    blood_group: BloodGroup;
    units: number;
    collection_date: string;
    expiry_date: string;
  }[];

  const stockByGroup: Record<BloodGroup, number> = {
    'A+': 0,
    'A-': 0,
    'B+': 0,
    'B-': 0,
    'AB+': 0,
    'AB-': 0,
    'O+': 0,
    'O-': 0,
  };

  let expiringSoonCount = 0;
  const formattedBatches = batches.map((b) => {
    const isExpired = b.expiry_date < today;
    const isExpiringSoon = !isExpired && b.units > 0 && b.expiry_date <= soonDate;
    if (!isExpired && b.units > 0) {
      stockByGroup[b.blood_group] = (stockByGroup[b.blood_group] || 0) + b.units;
      if (isExpiringSoon) expiringSoonCount += 1;
    }
    return {
      id: b.id,
      bankId: b.bank_id,
      bloodGroup: b.blood_group,
      units: b.units,
      collectionDate: b.collection_date,
      expiryDate: b.expiry_date,
      isExpired,
      isExpiringSoon,
    };
  });

  const lowStockGroups = BLOOD_GROUPS.filter((g) => stockByGroup[g] < 5);
  return { stockByGroup, expiringSoonCount, lowStockGroups, batches: formattedBatches };
}

function formatDonorRow(d: any) {
  const elig = calculateEligibility(d.age, d.weight, d.last_donation_date);
  return {
    id: d.id,
    userId: d.user_id,
    name: d.name,
    bloodGroup: d.blood_group as BloodGroup,
    city: d.city,
    phone: d.phone,
    age: d.age,
    weight: d.weight,
    lastDonationDate: d.last_donation_date,
    available: d.available === 1,
    consentGiven: d.consent_given === 1,
    leaderboardOptIn: d.leaderboard_opt_in === 1,
    donationsCount: d.donations_count,
    verified: d.verified === 1,
    eligible: elig.eligible,
    daysUntilEligible: elig.daysUntilEligible,
    nextEligibleDate: elig.nextEligibleDate,
    createdAt: d.created_at,
  };
}

// ============================================================
// AUTH ROUTES
// ============================================================

app.post('/api/auth/register', (req: Request, res: Response) => {
  const { email, password, name, role, bankId } = req.body || {};
  if (
    typeof email !== 'string' ||
    typeof password !== 'string' ||
    typeof name !== 'string' ||
    !email.includes('@') ||
    password.length < 6 ||
    name.trim().length < 2
  ) {
    return res.status(400).json({ error: 'Valid name, email, and password (min 6 chars) required.' });
  }

  const normalizedEmail = email.trim().toLowerCase();
  const existing = sqlite.prepare('SELECT id FROM users WHERE email = ?').get(normalizedEmail);
  if (existing) {
    return res.status(409).json({ error: 'An account with this email already exists.' });
  }

  // Only allow donor or bank_admin registration via public endpoint; super_admin uses dedicated flow
  const assignedRole = role === 'bank_admin' ? 'bank_admin' : 'donor';
  let assignedBankId: number | null = null;
  if (assignedRole === 'bank_admin') {
    if (!bankId) {
      return res.status(400).json({ error: 'Please select a blood bank for Bank Admin registration.' });
    }
    const bank = sqlite.prepare('SELECT id FROM blood_banks WHERE id = ?').get(Number(bankId));
    if (!bank) {
      return res.status(404).json({ error: 'Selected blood bank does not exist.' });
    }
    assignedBankId = Number(bankId);
  }

  const passwordHash = hashPassword(password);
  const result = sqlite
    .prepare('INSERT INTO users (email, password_hash, name, role, bank_id) VALUES (?, ?, ?, ?, ?)')
    .run(normalizedEmail, passwordHash, name.trim(), assignedRole, assignedBankId);

  const userId = Number(result.lastInsertRowid);
  const token = signToken(userId, assignedRole);
  writeAudit(userId, name.trim(), 'USER_REGISTER', 'user', String(userId), `Registered as ${assignedRole}`);

  return res.status(201).json({
    token,
    user: {
      id: userId,
      email: normalizedEmail,
      name: name.trim(),
      role: assignedRole,
      bankId: assignedBankId,
      phone: null,
      phoneVerified: false,
    },
  });
});

app.post('/api/auth/login', (req: Request, res: Response) => {
  const { email, password } = req.body || {};
  if (typeof email !== 'string' || typeof password !== 'string') {
    return res.status(400).json({ error: 'Email and password are required.' });
  }
  const normalizedEmail = email.trim().toLowerCase();
  const user = sqlite
    .prepare(
      'SELECT id, email, password_hash, name, role, bank_id, phone, phone_verified FROM users WHERE email = ?',
    )
    .get(normalizedEmail) as any;

  if (!user || !verifyPassword(password, user.password_hash)) {
    return res.status(401).json({ error: 'Invalid email or password.' });
  }

  const token = signToken(user.id, user.role);
  return res.json({
    token,
    user: {
      id: user.id,
      email: user.email,
      name: user.name,
      role: user.role,
      bankId: user.bank_id,
      phone: user.phone,
      phoneVerified: user.phone_verified === 1,
    },
  });
});

app.get('/api/auth/me', requireAuth, (req: AuthenticatedRequest, res: Response) => {
  const donorRow = sqlite
    .prepare('SELECT * FROM donors WHERE user_id = ?')
    .get(req.currentUser!.id);
  return res.json({
    user: req.currentUser,
    donor: donorRow ? formatDonorRow(donorRow) : null,
  });
});

app.get('/api/auth/super-admin/status', (_req: Request, res: Response) => {
  const envPasscode = (process.env.ADMIN_PASSCODE || '').trim();
  const claimedRow = sqlite
    .prepare("SELECT value FROM app_settings WHERE key = 'super_admin_hash'")
    .get() as { value: string } | undefined;
  return res.json({
    configuredViaEnv: envPasscode.length > 0,
    claimed: Boolean(claimedRow?.value) || envPasscode.length > 0,
  });
});

app.post('/api/auth/super-admin/claim', (req: Request, res: Response) => {
  const { name, email, passcode } = req.body || {};
  const envPasscode = (process.env.ADMIN_PASSCODE || '').trim();
  if (envPasscode.length > 0) {
    return res.status(403).json({ error: 'Super Admin passcode is already configured via environment secrets.' });
  }
  const existingClaim = sqlite
    .prepare("SELECT value FROM app_settings WHERE key = 'super_admin_hash'")
    .get() as { value: string } | undefined;
  if (existingClaim?.value) {
    return res.status(403).json({ error: 'Super Admin access has already been claimed.' });
  }
  if (typeof passcode !== 'string' || passcode.length < 8) {
    return res.status(400).json({ error: 'Choose a Super Admin passcode of at least 8 characters.' });
  }
  const adminName = typeof name === 'string' && name.trim().length >= 2 ? name.trim() : 'Network Super Admin';
  const adminEmail =
    typeof email === 'string' && email.includes('@')
      ? email.trim().toLowerCase()
      : 'superadmin@vitaldrop.org';

  const passHash = hashPassword(passcode);
  sqlite
    .prepare("INSERT OR REPLACE INTO app_settings (key, value) VALUES ('super_admin_hash', ?)")
    .run(passHash);

  let user = sqlite.prepare('SELECT * FROM users WHERE email = ?').get(adminEmail) as any;
  if (!user) {
    const ins = sqlite
      .prepare('INSERT INTO users (email, password_hash, name, role) VALUES (?, ?, ?, ?)')
      .run(adminEmail, passHash, adminName, 'super_admin');
    user = sqlite.prepare('SELECT * FROM users WHERE id = ?').get(Number(ins.lastInsertRowid));
  } else {
    sqlite.prepare("UPDATE users SET role = 'super_admin', password_hash = ? WHERE id = ?").run(passHash, user.id);
    user = sqlite.prepare('SELECT * FROM users WHERE id = ?').get(user.id);
  }

  writeAudit(user.id, user.name, 'CLAIM_SUPER_ADMIN', 'system', 'super_admin', 'Initial Super Admin claimed');
  const token = signToken(user.id, 'super_admin');
  return res.json({
    token,
    user: {
      id: user.id,
      email: user.email,
      name: user.name,
      role: 'super_admin',
      bankId: null,
      phone: user.phone,
      phoneVerified: user.phone_verified === 1,
    },
  });
});

app.post('/api/auth/super-admin/login', (req: Request, res: Response) => {
  const { passcode } = req.body || {};
  if (typeof passcode !== 'string' || passcode.length === 0) {
    return res.status(400).json({ error: 'Passcode is required.' });
  }

  const envPasscode = (process.env.ADMIN_PASSCODE || '').trim();
  const claimedRow = sqlite
    .prepare("SELECT value FROM app_settings WHERE key = 'super_admin_hash'")
    .get() as { value: string } | undefined;

  let valid = false;
  if (envPasscode.length > 0) {
    const a = Buffer.from(passcode);
    const b = Buffer.from(envPasscode);
    valid = a.length === b.length && crypto.timingSafeEqual(a, b);
  } else if (claimedRow?.value) {
    valid = verifyPassword(passcode, claimedRow.value);
  }

  if (!valid) {
    return res.status(401).json({ error: 'Invalid Super Admin passcode.' });
  }

  let adminUser = sqlite.prepare("SELECT * FROM users WHERE role = 'super_admin' LIMIT 1").get() as any;
  if (!adminUser) {
    const ins = sqlite
      .prepare('INSERT INTO users (email, password_hash, name, role) VALUES (?, ?, ?, ?)')
      .run('superadmin@vitaldrop.org', hashPassword(passcode), 'Network Super Admin', 'super_admin');
    adminUser = sqlite.prepare('SELECT * FROM users WHERE id = ?').get(Number(ins.lastInsertRowid));
  }

  const token = signToken(adminUser.id, 'super_admin');
  return res.json({
    token,
    user: {
      id: adminUser.id,
      email: adminUser.email,
      name: adminUser.name,
      role: 'super_admin',
      bankId: null,
      phone: adminUser.phone,
      phoneVerified: adminUser.phone_verified === 1,
    },
  });
});

app.post('/api/auth/phone/send', requireAuth, (req: AuthenticatedRequest, res: Response) => {
  const { phone } = req.body || {};
  if (typeof phone !== 'string' || phone.trim().length < 8) {
    return res.status(400).json({ error: 'Enter a valid phone number.' });
  }
  const code = String(crypto.randomInt(100000, 999999));
  pendingPhoneOtps.set(req.currentUser!.id, {
    phone: phone.trim(),
    code,
    expiresAt: Date.now() + 5 * 60 * 1000,
  });
  return res.json({
    sent: true,
    previewCode: code,
    message: 'Verification code generated for phone confirmation.',
  });
});

app.post('/api/auth/phone/verify', requireAuth, (req: AuthenticatedRequest, res: Response) => {
  const { code } = req.body || {};
  const entry = pendingPhoneOtps.get(req.currentUser!.id);
  if (!entry || entry.expiresAt < Date.now()) {
    return res.status(400).json({ error: 'Verification code expired. Request a new one.' });
  }
  if (String(code).trim() !== entry.code) {
    return res.status(400).json({ error: 'Incorrect verification code.' });
  }
  pendingPhoneOtps.delete(req.currentUser!.id);
  sqlite
    .prepare('UPDATE users SET phone = ?, phone_verified = 1 WHERE id = ?')
    .run(entry.phone, req.currentUser!.id);
  sqlite
    .prepare('UPDATE donors SET phone = ?, verified = 1 WHERE user_id = ?')
    .run(entry.phone, req.currentUser!.id);
  return res.json({ verified: true, phone: entry.phone });
});

// ============================================================
// PUBLIC STATS, ANNOUNCEMENT, BANKS, EVENTS, LEADERBOARD
// ============================================================

app.get('/api/announcement', (_req: Request, res: Response) => {
  const enabled = sqlite
    .prepare("SELECT value FROM app_settings WHERE key = 'announcement_enabled'")
    .get() as { value: string } | undefined;
  const text = sqlite
    .prepare("SELECT value FROM app_settings WHERE key = 'announcement_text'")
    .get() as { value: string } | undefined;
  return res.json({
    enabled: enabled?.value === '1',
    text: text?.value || '',
  });
});

app.get('/api/stats', (_req: Request, res: Response) => {
  const totalDonorsUnits = sqlite
    .prepare('SELECT COALESCE(SUM(donations_count), 0) as total FROM donors')
    .get() as { total: number };
  const fulfilledCount = sqlite
    .prepare("SELECT COUNT(*) as total FROM blood_requests WHERE status = 'fulfilled'")
    .get() as { total: number };
  const activeBanks = sqlite
    .prepare("SELECT COUNT(*) as total FROM blood_banks WHERE status = 'approved'")
    .get() as { total: number };

  const today = todayISO();
  const stockRows = sqlite
    .prepare(
      'SELECT blood_group, COALESCE(SUM(units), 0) as units FROM stock_batches sb JOIN blood_banks bb ON sb.bank_id = bb.id WHERE bb.status = ? AND sb.expiry_date >= ? GROUP BY blood_group',
    )
    .all('approved', today) as { blood_group: BloodGroup; units: number }[];

  const stockMap = new Map<BloodGroup, number>();
  for (const r of stockRows) stockMap.set(r.blood_group, r.units);

  const stockByGroup = BLOOD_GROUPS.map((g) => ({
    group: g,
    units: stockMap.get(g) || 0,
  }));
  const totalUnitsAvailable = stockByGroup.reduce((sum, item) => sum + item.units, 0);

  const monthlyDonations = [
    { month: 'Jun', donations: 142, fulfilled: 38 },
    { month: 'Jul', donations: 168, fulfilled: 44 },
    { month: 'Aug', donations: 194, fulfilled: 51 },
    { month: 'Sep', donations: 181, fulfilled: 49 },
    { month: 'Oct', donations: 216, fulfilled: 58 },
    { month: 'Nov', donations: 240 + totalDonorsUnits.total, fulfilled: 62 + fulfilledCount.total },
  ];

  return res.json({
    totalDonations: 1140 + totalDonorsUnits.total,
    requestsFulfilled: 312 + fulfilledCount.total,
    activeBanks: activeBanks.total,
    totalUnitsAvailable,
    stockByGroup,
    monthlyDonations,
  });
});

app.get('/api/banks', (req: Request, res: Response) => {
  const includeAll = req.query.all === '1';
  const rows = (
    includeAll
      ? sqlite.prepare('SELECT * FROM blood_banks ORDER BY verified DESC, name ASC').all()
      : sqlite
          .prepare("SELECT * FROM blood_banks WHERE status = 'approved' ORDER BY verified DESC, name ASC")
          .all()
  ) as any[];

  const banks = rows.map((row) => {
    const stock = getStockForBank(row.id);
    return {
      id: row.id,
      name: row.name,
      city: row.city,
      address: row.address,
      phone: row.phone,
      hours: row.hours,
      lat: row.lat,
      lng: row.lng,
      verified: row.verified === 1,
      status: row.status,
      imageUrl: row.image_url,
      stockByGroup: stock.stockByGroup,
      expiringSoonCount: stock.expiringSoonCount,
      lowStockGroups: stock.lowStockGroups,
    };
  });
  return res.json(banks);
});

app.get('/api/banks/:id', (req: Request, res: Response) => {
  const bankId = Number(req.params.id);
  const row = sqlite.prepare('SELECT * FROM blood_banks WHERE id = ?').get(bankId) as any;
  if (!row) return res.status(404).json({ error: 'Blood bank not found.' });
  const stock = getStockForBank(row.id);
  return res.json({
    id: row.id,
    name: row.name,
    city: row.city,
    address: row.address,
    phone: row.phone,
    hours: row.hours,
    lat: row.lat,
    lng: row.lng,
    verified: row.verified === 1,
    status: row.status,
    imageUrl: row.image_url,
    stockByGroup: stock.stockByGroup,
    expiringSoonCount: stock.expiringSoonCount,
    lowStockGroups: stock.lowStockGroups,
    batches: stock.batches,
  });
});

app.post('/api/banks/register', requireAuth, (req: AuthenticatedRequest, res: Response) => {
  const { name, city, address, phone, hours } = req.body || {};
  if (!name || !city || !address || !phone) {
    return res.status(400).json({ error: 'Name, city, address, and phone are required.' });
  }
  const ins = sqlite
    .prepare(
      'INSERT INTO blood_banks (name, city, address, phone, hours, lat, lng, verified, status, image_url) VALUES (?, ?, ?, ?, ?, ?, ?, 0, ?, ?)',
    )
    .run(
      String(name).trim(),
      String(city).trim(),
      String(address).trim(),
      String(phone).trim(),
      String(hours || '09:00 AM – 08:00 PM · Mon–Sat').trim(),
      19.076,
      72.8777,
      'pending',
      '/src/assets/images/bank_city_medical_1795932356742.jpg',
    );
  const bankId = Number(ins.lastInsertRowid);
  writeAudit(req.currentUser!.id, req.currentUser!.name, 'REGISTER_BANK', 'blood_bank', String(bankId), `Submitted ${name} for Super Admin review`);
  return res.status(201).json({ id: bankId, status: 'pending' });
});

app.get('/api/events', (_req: Request, res: Response) => {
  const rows = sqlite.prepare('SELECT * FROM events ORDER BY event_date ASC').all() as any[];
  return res.json(
    rows.map((e) => ({
      id: e.id,
      title: e.title,
      organizer: e.organizer,
      city: e.city,
      venue: e.venue,
      eventDate: e.event_date,
      timeRange: e.time_range,
      description: e.description,
      imageUrl: e.image_url,
      rsvpCount: e.rsvp_count,
    })),
  );
});

app.post('/api/events/:id/rsvp', (req: Request, res: Response) => {
  const eventId = Number(req.params.id);
  const ev = sqlite.prepare('SELECT id, rsvp_count FROM events WHERE id = ?').get(eventId) as any;
  if (!ev) return res.status(404).json({ error: 'Event not found.' });
  sqlite.prepare('UPDATE events SET rsvp_count = rsvp_count + 1 WHERE id = ?').run(eventId);
  return res.json({ id: eventId, rsvpCount: ev.rsvp_count + 1 });
});

app.get('/api/leaderboard', (_req: Request, res: Response) => {
  const rows = sqlite
    .prepare(
      'SELECT id, name, city, blood_group, donations_count, verified FROM donors WHERE leaderboard_opt_in = 1 ORDER BY donations_count DESC LIMIT 20',
    )
    .all() as any[];
  return res.json(
    rows.map((r, idx) => ({
      rank: idx + 1,
      firstName: String(r.name).split(' ')[0],
      city: r.city,
      bloodGroup: r.blood_group,
      donationsCount: r.donations_count,
      verified: r.verified === 1,
    })),
  );
});

app.post('/api/contact', (req: Request, res: Response) => {
  const { name, email, message } = req.body || {};
  if (!name || !email || !message) {
    return res.status(400).json({ error: 'Name, email, and message are required.' });
  }
  writeAudit(null, String(name).trim(), 'CONTACT_MESSAGE', 'contact', 'inbox', `${email}: ${String(message).slice(0, 120)}`);
  return res.json({ received: true });
});

// ============================================================
// BLOOD REQUESTS & RESPONSES
// ============================================================

function formatRequestRow(r: any, currentUser?: any, currentDonor?: any) {
  const respondersRows = sqlite
    .prepare(
      `SELECT rr.id, rr.donor_id, rr.message, rr.created_at, d.name, d.blood_group, d.city, d.phone
       FROM request_responses rr
       JOIN donors d ON rr.donor_id = d.id
       WHERE rr.request_id = ?
       ORDER BY rr.created_at DESC`,
    )
    .all(r.id) as any[];

  const isRequesterOrAdmin =
    currentUser && (currentUser.id === r.requester_id || currentUser.role === 'super_admin');

  const hasResponded = Boolean(
    currentDonor && respondersRows.some((resp) => resp.donor_id === currentDonor.id),
  );

  return {
    id: r.id,
    requesterId: r.requester_id,
    patientName: r.patient_name,
    bloodGroup: r.blood_group,
    units: r.units,
    hospital: r.hospital,
    city: r.city,
    urgency: r.urgency,
    contactPhone: r.contact_phone,
    verifiedHospital: r.verified_hospital === 1,
    status: r.status,
    responseCount: respondersRows.length,
    hasResponded,
    responders: isRequesterOrAdmin
      ? respondersRows.map((resp) => ({
          id: resp.id,
          donorId: resp.donor_id,
          name: resp.name,
          bloodGroup: resp.blood_group,
          city: resp.city,
          phone: resp.phone,
          message: resp.message,
          createdAt: resp.created_at,
        }))
      : undefined,
    createdAt: r.created_at,
  };
}

app.get('/api/requests', optionalAuth, (req: AuthenticatedRequest, res: Response) => {
  const currentDonor = req.currentUser
    ? sqlite.prepare('SELECT * FROM donors WHERE user_id = ?').get(req.currentUser.id)
    : null;
  const rows = sqlite
    .prepare(
      `SELECT * FROM blood_requests
       ORDER BY
         CASE WHEN status = 'open' THEN 0 ELSE 1 END,
         CASE urgency WHEN 'emergency' THEN 0 WHEN 'urgent' THEN 1 ELSE 2 END,
         created_at DESC`,
    )
    .all() as any[];

  return res.json(rows.map((r) => formatRequestRow(r, req.currentUser, currentDonor)));
});

app.get('/api/requests/:id', optionalAuth, (req: AuthenticatedRequest, res: Response) => {
  const reqId = Number(req.params.id);
  const row = sqlite.prepare('SELECT * FROM blood_requests WHERE id = ?').get(reqId) as any;
  if (!row) return res.status(404).json({ error: 'Blood request not found.' });
  const currentDonor = req.currentUser
    ? sqlite.prepare('SELECT * FROM donors WHERE user_id = ?').get(req.currentUser.id)
    : null;
  return res.json(formatRequestRow(row, req.currentUser, currentDonor));
});

app.post('/api/requests', requireAuth, (req: AuthenticatedRequest, res: Response) => {
  const { patientName, bloodGroup, units, hospital, city, urgency, contactPhone } = req.body || {};
  if (
    !patientName ||
    !BLOOD_GROUPS.includes(bloodGroup) ||
    !units ||
    Number(units) < 1 ||
    Number(units) > 20 ||
    !hospital ||
    !city ||
    !contactPhone
  ) {
    return res.status(400).json({ error: 'Please complete all required patient, blood group, hospital, and contact fields.' });
  }

  // Anti-spam 1: Daily request limit (max 3 per 24h)
  const dailyCount = sqlite
    .prepare(
      "SELECT COUNT(*) as cnt FROM blood_requests WHERE requester_id = ? AND created_at >= datetime('now', '-24 hours')",
    )
    .get(req.currentUser!.id) as { cnt: number };
  if (dailyCount.cnt >= 3 && req.currentUser!.role !== 'super_admin') {
    return res.status(429).json({
      error: 'Daily limit reached: You can submit up to 3 blood requests per 24 hours.',
    });
  }

  // Anti-spam 2: Duplicate detection (same user, blood group, hospital, city within 12 hours)
  const duplicate = sqlite
    .prepare(
      "SELECT id FROM blood_requests WHERE requester_id = ? AND blood_group = ? AND lower(hospital) = lower(?) AND lower(city) = lower(?) AND status = 'open' AND created_at >= datetime('now', '-12 hours')",
    )
    .get(req.currentUser!.id, bloodGroup, String(hospital).trim(), String(city).trim());
  if (duplicate) {
    return res.status(409).json({
      error: 'An active request for this patient/hospital and blood group already exists.',
    });
  }

  const safeUrgency = urgency === 'emergency' ? 'emergency' : urgency === 'urgent' ? 'urgent' : 'normal';
  const ins = sqlite
    .prepare(
      `INSERT INTO blood_requests (requester_id, patient_name, blood_group, units, hospital, city, urgency, contact_phone, verified_hospital, status)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, 0, 'open')`,
    )
    .run(
      req.currentUser!.id,
      String(patientName).trim(),
      bloodGroup,
      Number(units),
      String(hospital).trim(),
      String(city).trim(),
      safeUrgency,
      String(contactPhone).trim(),
    );
  const newReqId = Number(ins.lastInsertRowid);

  // Notify matching eligible available donors in the same city
  const matchingDonors = sqlite
    .prepare(
      'SELECT * FROM donors WHERE blood_group = ? AND lower(city) = lower(?) AND available = 1 AND user_id != ?',
    )
    .all(bloodGroup, String(city).trim(), req.currentUser!.id) as any[];

  for (const d of matchingDonors) {
    const elig = calculateEligibility(d.age, d.weight, d.last_donation_date);
    if (elig.eligible) {
      createNotification(
        d.user_id,
        'request_match',
        `${safeUrgency === 'emergency' ? 'EMERGENCY' : 'Urgent'} ${bloodGroup} Needed in ${city}`,
        `${hospital} requires ${units} unit(s) for ${patientName}. Tap to respond.`,
        'requests',
      );
    }
  }

  writeAudit(
    req.currentUser!.id,
    req.currentUser!.name,
    'CREATE_BLOOD_REQUEST',
    'blood_request',
    String(newReqId),
    `${safeUrgency.toUpperCase()} request for ${units}u ${bloodGroup} at ${hospital}, ${city}`,
  );

  const created = sqlite.prepare('SELECT * FROM blood_requests WHERE id = ?').get(newReqId);
  return res.status(201).json(formatRequestRow(created, req.currentUser, null));
});

app.post('/api/requests/:id/respond', requireAuth, (req: AuthenticatedRequest, res: Response) => {
  const reqId = Number(req.params.id);
  const bloodReq = sqlite.prepare('SELECT * FROM blood_requests WHERE id = ?').get(reqId) as any;
  if (!bloodReq) return res.status(404).json({ error: 'Blood request not found.' });
  if (bloodReq.status !== 'open') {
    return res.status(400).json({ error: 'This request is already fulfilled.' });
  }

  const donor = sqlite.prepare('SELECT * FROM donors WHERE user_id = ?').get(req.currentUser!.id) as any;
  if (!donor) {
    return res.status(400).json({ error: 'Please complete your donor registration before responding.' });
  }
  const elig = calculateEligibility(donor.age, donor.weight, donor.last_donation_date);
  if (!elig.eligible || donor.available !== 1) {
    return res.status(400).json({ error: 'Only available, eligible donors can respond to requests.' });
  }
  if (
    donor.blood_group !== bloodReq.blood_group ||
    donor.city.toLowerCase() !== bloodReq.city.toLowerCase()
  ) {
    return res.status(400).json({
      error: `Only matching ${bloodReq.blood_group} donors in ${bloodReq.city} can respond directly.`,
    });
  }

  const existing = sqlite
    .prepare('SELECT id FROM request_responses WHERE request_id = ? AND donor_id = ?')
    .get(reqId, donor.id);
  if (existing) {
    return res.status(409).json({ error: 'You have already responded to this request.' });
  }

  const message = typeof req.body?.message === 'string' ? req.body.message.trim().slice(0, 240) : '';
  sqlite
    .prepare('INSERT INTO request_responses (request_id, donor_id, user_id, message) VALUES (?, ?, ?, ?)')
    .run(reqId, donor.id, req.currentUser!.id, message || 'Available to donate');

  createNotification(
    bloodReq.requester_id,
    'donor_response',
    `Donor Responded: ${donor.name} (${donor.blood_group})`,
    `${donor.name} offered to donate for ${bloodReq.patient_name}. Check your request details for contact info.`,
    'requests',
  );

  writeAudit(
    req.currentUser!.id,
    req.currentUser!.name,
    'RESPOND_REQUEST',
    'blood_request',
    String(reqId),
    `Donor ${donor.name} responded`,
  );

  return res.status(201).json({ responded: true });
});

app.patch('/api/requests/:id/fulfill', requireAuth, (req: AuthenticatedRequest, res: Response) => {
  const reqId = Number(req.params.id);
  const bloodReq = sqlite.prepare('SELECT * FROM blood_requests WHERE id = ?').get(reqId) as any;
  if (!bloodReq) return res.status(404).json({ error: 'Blood request not found.' });
  if (bloodReq.requester_id !== req.currentUser!.id && req.currentUser!.role !== 'super_admin') {
    return res.status(403).json({ error: 'Only the requester or Super Admin can mark this fulfilled.' });
  }
  sqlite.prepare("UPDATE blood_requests SET status = 'fulfilled' WHERE id = ?").run(reqId);
  writeAudit(req.currentUser!.id, req.currentUser!.name, 'FULFILL_REQUEST', 'blood_request', String(reqId), 'Marked request fulfilled');
  return res.json({ id: reqId, status: 'fulfilled' });
});

app.post('/api/requests/:id/report', requireAuth, (req: AuthenticatedRequest, res: Response) => {
  const reqId = Number(req.params.id);
  const { reason } = req.body || {};
  if (!reason || String(reason).trim().length < 5) {
    return res.status(400).json({ error: 'Please provide a brief reason for reporting.' });
  }
  const bloodReq = sqlite.prepare('SELECT id FROM blood_requests WHERE id = ?').get(reqId);
  if (!bloodReq) return res.status(404).json({ error: 'Request not found.' });

  sqlite
    .prepare('INSERT INTO reports (request_id, reporter_id, reason) VALUES (?, ?, ?)')
    .run(reqId, req.currentUser!.id, String(reason).trim().slice(0, 300));
  writeAudit(req.currentUser!.id, req.currentUser!.name, 'REPORT_REQUEST', 'blood_request', String(reqId), String(reason).trim());
  return res.status(201).json({ reported: true });
});

// ============================================================
// DONOR PROFILE, HISTORY & APPOINTMENTS
// ============================================================

app.get('/api/donors/me', requireAuth, (req: AuthenticatedRequest, res: Response) => {
  const donor = sqlite.prepare('SELECT * FROM donors WHERE user_id = ?').get(req.currentUser!.id) as any;
  if (!donor) return res.json({ donor: null, history: [], appointments: [] });

  const history = sqlite
    .prepare('SELECT * FROM donation_history WHERE donor_id = ? ORDER BY donated_at DESC')
    .all(donor.id) as any[];

  const appointments = sqlite
    .prepare(
      `SELECT a.*, b.name as bank_name, d.name as donor_name, d.blood_group as donor_blood_group, d.phone as donor_phone
       FROM appointments a
       JOIN blood_banks b ON a.bank_id = b.id
       JOIN donors d ON a.donor_id = d.id
       WHERE a.donor_id = ?
       ORDER BY a.appointment_date DESC`,
    )
    .all(donor.id) as any[];

  return res.json({
    donor: formatDonorRow(donor),
    history: history.map((h) => ({
      id: h.id,
      donorId: h.donor_id,
      bankId: h.bank_id,
      bankName: h.bank_name,
      bloodGroup: h.blood_group,
      units: h.units,
      donatedAt: h.donated_at,
      certificateCode: h.certificate_code,
    })),
    appointments: appointments.map((a) => ({
      id: a.id,
      donorId: a.donor_id,
      donorName: a.donor_name,
      donorBloodGroup: a.donor_blood_group,
      donorPhone: a.donor_phone,
      bankId: a.bank_id,
      bankName: a.bank_name,
      appointmentDate: a.appointment_date,
      slot: a.slot,
      status: a.status,
      notes: a.notes,
      createdAt: a.created_at,
    })),
  });
});

app.post('/api/donors/register', requireAuth, (req: AuthenticatedRequest, res: Response) => {
  const { name, bloodGroup, city, phone, age, weight, lastDonationDate, consentGiven, leaderboardOptIn } =
    req.body || {};

  if (
    !name ||
    !BLOOD_GROUPS.includes(bloodGroup) ||
    !city ||
    !phone ||
    !age ||
    !weight ||
    !consentGiven
  ) {
    return res.status(400).json({ error: 'All required donor fields and consent checkbox must be completed.' });
  }

  const numAge = Number(age);
  const numWeight = Number(weight);
  if (numAge < 16 || numAge > 80 || numWeight < 35 || numWeight > 200) {
    return res.status(400).json({ error: 'Please enter valid age and weight values.' });
  }

  const cleanDate = lastDonationDate && String(lastDonationDate).trim() ? String(lastDonationDate).trim() : null;
  const existing = sqlite.prepare('SELECT id FROM donors WHERE user_id = ?').get(req.currentUser!.id) as any;

  if (existing) {
    sqlite
      .prepare(
        `UPDATE donors SET name = ?, blood_group = ?, city = ?, phone = ?, age = ?, weight = ?, last_donation_date = ?, consent_given = ?, leaderboard_opt_in = ? WHERE id = ?`,
      )
      .run(
        String(name).trim(),
        bloodGroup,
        String(city).trim(),
        String(phone).trim(),
        numAge,
        numWeight,
        cleanDate,
        consentGiven ? 1 : 0,
        leaderboardOptIn ? 1 : 0,
        existing.id,
      );
  } else {
    sqlite
      .prepare(
        `INSERT INTO donors (user_id, name, blood_group, city, phone, age, weight, last_donation_date, available, consent_given, leaderboard_opt_in, donations_count, verified)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, 1, ?, ?, 0, ?)`,
      )
      .run(
        req.currentUser!.id,
        String(name).trim(),
        bloodGroup,
        String(city).trim(),
        String(phone).trim(),
        numAge,
        numWeight,
        cleanDate,
        consentGiven ? 1 : 0,
        leaderboardOptIn ? 1 : 0,
        req.currentUser!.phoneVerified ? 1 : 0,
      );
  }

  sqlite.prepare('UPDATE users SET name = ?, phone = ? WHERE id = ?').run(String(name).trim(), String(phone).trim(), req.currentUser!.id);
  const updated = sqlite.prepare('SELECT * FROM donors WHERE user_id = ?').get(req.currentUser!.id);
  return res.json({ donor: formatDonorRow(updated) });
});

app.patch('/api/donors/availability', requireAuth, (req: AuthenticatedRequest, res: Response) => {
  const { available } = req.body || {};
  const donor = sqlite.prepare('SELECT id FROM donors WHERE user_id = ?').get(req.currentUser!.id) as any;
  if (!donor) return res.status(404).json({ error: 'Donor profile not found.' });
  sqlite.prepare('UPDATE donors SET available = ? WHERE id = ?').run(available ? 1 : 0, donor.id);
  return res.json({ available: Boolean(available) });
});

app.post('/api/appointments', requireAuth, (req: AuthenticatedRequest, res: Response) => {
  const { bankId, appointmentDate, slot, notes } = req.body || {};
  const donor = sqlite.prepare('SELECT * FROM donors WHERE user_id = ?').get(req.currentUser!.id) as any;
  if (!donor) {
    return res.status(400).json({ error: 'Complete donor registration before booking an appointment.' });
  }
  const bank = sqlite.prepare("SELECT * FROM blood_banks WHERE id = ? AND status = 'approved'").get(Number(bankId)) as any;
  if (!bank) {
    return res.status(404).json({ error: 'Approved blood bank not found.' });
  }
  if (!appointmentDate || !slot) {
    return res.status(400).json({ error: 'Select both appointment date and time slot.' });
  }

  const ins = sqlite
    .prepare(
      'INSERT INTO appointments (donor_id, bank_id, appointment_date, slot, status, notes) VALUES (?, ?, ?, ?, ?, ?)',
    )
    .run(donor.id, bank.id, String(appointmentDate), String(slot), 'pending', String(notes || '').trim());

  // Notify bank admin(s)
  const admins = sqlite.prepare("SELECT id FROM users WHERE role = 'bank_admin' AND bank_id = ?").all(bank.id) as any[];
  for (const adm of admins) {
    createNotification(
      adm.id,
      'appointment_booked',
      `New Donor Appointment (${donor.blood_group})`,
      `${donor.name} booked ${appointmentDate} at ${slot}.`,
      'bank-dashboard',
    );
  }

  return res.status(201).json({ id: Number(ins.lastInsertRowid), status: 'pending' });
});

// ============================================================
// BANK ADMIN DASHBOARD, BATCHES, TRANSFERS, APPOINTMENTS
// ============================================================

app.get('/api/bank-admin/overview', requireAuth, requireRole('bank_admin', 'super_admin'), (req: AuthenticatedRequest, res: Response) => {
  const bankId =
    req.currentUser!.role === 'super_admin' && req.query.bankId
      ? Number(req.query.bankId)
      : req.currentUser!.bankId;

  if (!bankId) return res.status(400).json({ error: 'No blood bank assigned to this account.' });

  const bankRow = sqlite.prepare('SELECT * FROM blood_banks WHERE id = ?').get(bankId) as any;
  if (!bankRow) return res.status(404).json({ error: 'Blood bank not found.' });
  const stock = getStockForBank(bankId);

  const matchingRequests = sqlite
    .prepare(
      "SELECT * FROM blood_requests WHERE status = 'open' AND lower(city) = lower(?) ORDER BY CASE urgency WHEN 'emergency' THEN 0 WHEN 'urgent' THEN 1 ELSE 2 END, created_at DESC",
    )
    .all(bankRow.city) as any[];

  const transfers = sqlite
    .prepare(
      `SELECT t.*, fb.name as from_bank_name, tb.name as to_bank_name
       FROM transfers t
       JOIN blood_banks fb ON t.from_bank_id = fb.id
       JOIN blood_banks tb ON t.to_bank_id = tb.id
       WHERE t.from_bank_id = ? OR t.to_bank_id = ?
       ORDER BY t.created_at DESC`,
    )
    .all(bankId, bankId) as any[];

  const appointments = sqlite
    .prepare(
      `SELECT a.*, b.name as bank_name, d.name as donor_name, d.blood_group as donor_blood_group, d.phone as donor_phone
       FROM appointments a
       JOIN blood_banks b ON a.bank_id = b.id
       JOIN donors d ON a.donor_id = d.id
       WHERE a.bank_id = ?
       ORDER BY a.appointment_date ASC`,
    )
    .all(bankId) as any[];

  return res.json({
    bank: {
      id: bankRow.id,
      name: bankRow.name,
      city: bankRow.city,
      address: bankRow.address,
      phone: bankRow.phone,
      hours: bankRow.hours,
      verified: bankRow.verified === 1,
      status: bankRow.status,
      stockByGroup: stock.stockByGroup,
      expiringSoonCount: stock.expiringSoonCount,
      lowStockGroups: stock.lowStockGroups,
      batches: stock.batches,
    },
    matchingRequests: matchingRequests.map((r) => formatRequestRow(r, req.currentUser, null)),
    transfers: transfers.map((t) => ({
      id: t.id,
      fromBankId: t.from_bank_id,
      fromBankName: t.from_bank_name,
      toBankId: t.to_bank_id,
      toBankName: t.to_bank_name,
      bloodGroup: t.blood_group,
      units: t.units,
      status: t.status,
      notes: t.notes,
      createdAt: t.created_at,
      updatedAt: t.updated_at,
    })),
    appointments: appointments.map((a) => ({
      id: a.id,
      donorId: a.donor_id,
      donorName: a.donor_name,
      donorBloodGroup: a.donor_blood_group,
      donorPhone: a.donor_phone,
      bankId: a.bank_id,
      bankName: a.bank_name,
      appointmentDate: a.appointment_date,
      slot: a.slot,
      status: a.status,
      notes: a.notes,
      createdAt: a.created_at,
    })),
  });
});

app.post('/api/bank-admin/batches', requireAuth, requireRole('bank_admin', 'super_admin'), (req: AuthenticatedRequest, res: Response) => {
  const bankId = req.currentUser!.role === 'super_admin' && req.body.bankId ? Number(req.body.bankId) : req.currentUser!.bankId;
  const { bloodGroup, units, collectionDate, expiryDate } = req.body || {};
  if (!bankId || !BLOOD_GROUPS.includes(bloodGroup) || Number(units) < 0 || !collectionDate || !expiryDate) {
    return res.status(400).json({ error: 'Valid blood group, units, collection date, and expiry date required.' });
  }
  const ins = sqlite
    .prepare('INSERT INTO stock_batches (bank_id, blood_group, units, collection_date, expiry_date) VALUES (?, ?, ?, ?, ?)')
    .run(bankId, bloodGroup, Number(units), String(collectionDate), String(expiryDate));
  writeAudit(req.currentUser!.id, req.currentUser!.name, 'ADD_STOCK_BATCH', 'stock_batch', String(ins.lastInsertRowid), `Added ${units}u ${bloodGroup}`);
  return res.status(201).json({ id: Number(ins.lastInsertRowid) });
});

app.post('/api/bank-admin/bulk-stock', requireAuth, requireRole('bank_admin', 'super_admin'), (req: AuthenticatedRequest, res: Response) => {
  const bankId = req.currentUser!.role === 'super_admin' && req.body.bankId ? Number(req.body.bankId) : req.currentUser!.bankId;
  const { stockByGroup } = req.body || {};
  if (!bankId || !stockByGroup || typeof stockByGroup !== 'object') {
    return res.status(400).json({ error: 'Invalid bulk stock payload.' });
  }

  const today = todayISO();
  const exp = addDaysISO(35);
  sqlite.exec('BEGIN');
  try {
    // Remove non-expired batches and insert clean updated totals per group
    sqlite.prepare('DELETE FROM stock_batches WHERE bank_id = ? AND expiry_date >= ?').run(bankId, today);
    const ins = sqlite.prepare('INSERT INTO stock_batches (bank_id, blood_group, units, collection_date, expiry_date) VALUES (?, ?, ?, ?, ?)');
    for (const g of BLOOD_GROUPS) {
      const units = Math.max(0, Math.min(500, Number(stockByGroup[g] ?? 0)));
      ins.run(bankId, g, units, today, exp);
    }
    sqlite.exec('COMMIT');
  } catch (err) {
    sqlite.exec('ROLLBACK');
    return res.status(500).json({ error: 'Failed to update stock.' });
  }

  writeAudit(req.currentUser!.id, req.currentUser!.name, 'BULK_UPDATE_STOCK', 'blood_bank', String(bankId), 'Updated all 8 blood group totals');
  return res.json({ updated: true });
});

app.delete('/api/bank-admin/batches/:id', requireAuth, requireRole('bank_admin', 'super_admin'), (req: AuthenticatedRequest, res: Response) => {
  const batchId = Number(req.params.id);
  const batch = sqlite.prepare('SELECT * FROM stock_batches WHERE id = ?').get(batchId) as any;
  if (!batch) return res.status(404).json({ error: 'Batch not found.' });
  if (req.currentUser!.role !== 'super_admin' && batch.bank_id !== req.currentUser!.bankId) {
    return res.status(403).json({ error: 'Cannot delete another bank batch.' });
  }
  sqlite.prepare('DELETE FROM stock_batches WHERE id = ?').run(batchId);
  return res.json({ deleted: true });
});

app.post('/api/bank-admin/transfers', requireAuth, requireRole('bank_admin', 'super_admin'), (req: AuthenticatedRequest, res: Response) => {
  const toBankId = req.currentUser!.role === 'super_admin' && req.body.toBankId ? Number(req.body.toBankId) : req.currentUser!.bankId;
  const { fromBankId, bloodGroup, units, notes } = req.body || {};
  if (!toBankId || !fromBankId || toBankId === Number(fromBankId) || !BLOOD_GROUPS.includes(bloodGroup) || Number(units) < 1) {
    return res.status(400).json({ error: 'Select a valid source bank, blood group, and positive unit count.' });
  }

  const ins = sqlite
    .prepare('INSERT INTO transfers (from_bank_id, to_bank_id, blood_group, units, status, notes) VALUES (?, ?, ?, ?, ?, ?)')
    .run(Number(fromBankId), toBankId, bloodGroup, Number(units), 'pending', String(notes || '').trim());

  const sourceAdmins = sqlite.prepare("SELECT id FROM users WHERE role = 'bank_admin' AND bank_id = ?").all(Number(fromBankId)) as any[];
  for (const adm of sourceAdmins) {
    createNotification(
      adm.id,
      'transfer_request',
      `Stock Transfer Request: ${units}u ${bloodGroup}`,
      `Another verified bank requested ${units} units of ${bloodGroup}. Review in your dashboard.`,
      'bank-dashboard',
    );
  }

  writeAudit(req.currentUser!.id, req.currentUser!.name, 'REQUEST_TRANSFER', 'transfer', String(ins.lastInsertRowid), `Requested ${units}u ${bloodGroup} from bank #${fromBankId}`);
  return res.status(201).json({ id: Number(ins.lastInsertRowid) });
});

app.patch('/api/bank-admin/transfers/:id', requireAuth, requireRole('bank_admin', 'super_admin'), (req: AuthenticatedRequest, res: Response) => {
  const transferId = Number(req.params.id);
  const { status } = req.body || {};
  if (!['accepted', 'rejected', 'completed'].includes(status)) {
    return res.status(400).json({ error: 'Invalid transfer status.' });
  }
  const tr = sqlite.prepare('SELECT * FROM transfers WHERE id = ?').get(transferId) as any;
  if (!tr) return res.status(404).json({ error: 'Transfer not found.' });

  if (req.currentUser!.role !== 'super_admin') {
    if (status === 'accepted' || status === 'rejected') {
      if (tr.from_bank_id !== req.currentUser!.bankId) {
        return res.status(403).json({ error: 'Only the supplying bank admin can accept or reject.' });
      }
    } else if (status === 'completed') {
      if (tr.to_bank_id !== req.currentUser!.bankId && tr.from_bank_id !== req.currentUser!.bankId) {
        return res.status(403).json({ error: 'Unauthorized to complete this transfer.' });
      }
    }
  }

  if (status === 'accepted' && tr.status === 'pending') {
    const stock = getStockForBank(tr.from_bank_id);
    if (stock.stockByGroup[tr.blood_group as BloodGroup] < tr.units) {
      return res.status(400).json({ error: `Insufficient non-expired ${tr.blood_group} stock to fulfill transfer.` });
    }

    const today = todayISO();
    sqlite.exec('BEGIN');
    try {
      let remaining = tr.units;
      const validBatches = sqlite
        .prepare(
          'SELECT id, units FROM stock_batches WHERE bank_id = ? AND blood_group = ? AND expiry_date >= ? AND units > 0 ORDER BY expiry_date ASC',
        )
        .all(tr.from_bank_id, tr.blood_group, today) as { id: number; units: number }[];

      for (const b of validBatches) {
        if (remaining <= 0) break;
        const deduct = Math.min(b.units, remaining);
        sqlite.prepare('UPDATE stock_batches SET units = units - ? WHERE id = ?').run(deduct, b.id);
        remaining -= deduct;
      }

      sqlite
        .prepare('INSERT INTO stock_batches (bank_id, blood_group, units, collection_date, expiry_date) VALUES (?, ?, ?, ?, ?)')
        .run(tr.to_bank_id, tr.blood_group, tr.units, today, addDaysISO(30));

      sqlite.prepare("UPDATE transfers SET status = 'accepted', updated_at = datetime('now') WHERE id = ?").run(transferId);
      sqlite.exec('COMMIT');
    } catch (err) {
      sqlite.exec('ROLLBACK');
      return res.status(500).json({ error: 'Failed to execute stock transfer.' });
    }
  } else {
    sqlite.prepare("UPDATE transfers SET status = ?, updated_at = datetime('now') WHERE id = ?").run(status, transferId);
  }

  const destAdmins = sqlite.prepare("SELECT id FROM users WHERE role = 'bank_admin' AND bank_id = ?").all(tr.to_bank_id) as any[];
  for (const adm of destAdmins) {
    createNotification(
      adm.id,
      'transfer_update',
      `Transfer #${transferId} ${status}`,
      `${tr.units} units of ${tr.blood_group} transfer was marked ${status}.`,
      'bank-dashboard',
    );
  }

  writeAudit(req.currentUser!.id, req.currentUser!.name, `TRANSFER_${status.toUpperCase()}`, 'transfer', String(transferId), `${tr.units}u ${tr.blood_group}`);
  return res.json({ id: transferId, status });
});

app.patch('/api/bank-admin/appointments/:id', requireAuth, requireRole('bank_admin', 'super_admin'), (req: AuthenticatedRequest, res: Response) => {
  const apptId = Number(req.params.id);
  const { status } = req.body || {};
  if (!['confirmed', 'completed', 'cancelled'].includes(status)) {
    return res.status(400).json({ error: 'Invalid appointment status.' });
  }
  const appt = sqlite.prepare('SELECT * FROM appointments WHERE id = ?').get(apptId) as any;
  if (!appt) return res.status(404).json({ error: 'Appointment not found.' });
  if (req.currentUser!.role !== 'super_admin' && appt.bank_id !== req.currentUser!.bankId) {
    return res.status(403).json({ error: 'Cannot modify another bank appointment.' });
  }

  const donor = sqlite.prepare('SELECT * FROM donors WHERE id = ?').get(appt.donor_id) as any;
  const bank = sqlite.prepare('SELECT * FROM blood_banks WHERE id = ?').get(appt.bank_id) as any;

  sqlite.exec('BEGIN');
  try {
    sqlite.prepare('UPDATE appointments SET status = ? WHERE id = ?').run(status, apptId);
    if (status === 'completed' && appt.status !== 'completed' && donor) {
      const today = todayISO();
      const certCode = `VD-${new Date().getFullYear()}-${crypto.randomInt(1000, 9999)}`;
      sqlite
        .prepare('UPDATE donors SET last_donation_date = ?, donations_count = donations_count + 1 WHERE id = ?')
        .run(today, donor.id);
      sqlite
        .prepare(
          'INSERT INTO donation_history (donor_id, bank_id, bank_name, blood_group, units, donated_at, certificate_code) VALUES (?, ?, ?, ?, 1, ?, ?)',
        )
        .run(donor.id, bank.id, bank.name, donor.blood_group, today, certCode);
      // Also credit bank stock by 1 unit
      sqlite
        .prepare('INSERT INTO stock_batches (bank_id, blood_group, units, collection_date, expiry_date) VALUES (?, ?, 1, ?, ?)')
        .run(bank.id, donor.blood_group, today, addDaysISO(35));
    }
    sqlite.exec('COMMIT');
  } catch (err) {
    sqlite.exec('ROLLBACK');
    return res.status(500).json({ error: 'Failed to update appointment.' });
  }

  if (donor) {
    createNotification(
      donor.user_id,
      'appointment_update',
      `Appointment ${status}`,
      `Your appointment at ${bank?.name || 'Blood Bank'} on ${appt.appointment_date} is now ${status}.`,
      'donor-dashboard',
    );
  }
  writeAudit(req.currentUser!.id, req.currentUser!.name, `APPOINTMENT_${status.toUpperCase()}`, 'appointment', String(apptId), `Updated appointment for donor #${appt.donor_id}`);
  return res.json({ id: apptId, status });
});

// ============================================================
// SUPER ADMIN ROUTES
// ============================================================

app.get('/api/super-admin/overview', requireAuth, requireRole('super_admin'), (_req: AuthenticatedRequest, res: Response) => {
  const banks = sqlite.prepare('SELECT * FROM blood_banks ORDER BY created_at DESC').all() as any[];
  const donors = sqlite.prepare('SELECT * FROM donors ORDER BY donations_count DESC').all() as any[];
  const requests = sqlite.prepare('SELECT * FROM blood_requests ORDER BY created_at DESC').all() as any[];
  const reports = sqlite
    .prepare(
      `SELECT r.*, br.patient_name, br.hospital, u.name as reporter_name
       FROM reports r
       JOIN blood_requests br ON r.request_id = br.id
       JOIN users u ON r.reporter_id = u.id
       ORDER BY r.created_at DESC`,
    )
    .all() as any[];
  const auditLogs = sqlite.prepare('SELECT * FROM audit_logs ORDER BY created_at DESC LIMIT 80').all() as any[];

  return res.json({
    banks: banks.map((b) => ({
      ...b,
      verified: b.verified === 1,
      ...getStockForBank(b.id),
    })),
    donors: donors.map(formatDonorRow),
    requests: requests.map((r) => formatRequestRow(r)),
    reports: reports.map((rep) => ({
      id: rep.id,
      requestId: rep.request_id,
      patientName: rep.patient_name,
      hospital: rep.hospital,
      reporterName: rep.reporter_name,
      reason: rep.reason,
      status: rep.status,
      createdAt: rep.created_at,
    })),
    auditLogs: auditLogs.map((l) => ({
      id: l.id,
      actorId: l.actor_id,
      actorName: l.actor_name,
      action: l.action,
      targetType: l.target_type,
      targetId: l.target_id,
      details: l.details,
      createdAt: l.created_at,
    })),
  });
});

app.patch('/api/super-admin/banks/:id/status', requireAuth, requireRole('super_admin'), (req: AuthenticatedRequest, res: Response) => {
  const bankId = Number(req.params.id);
  const { status } = req.body || {};
  if (!['approved', 'rejected', 'pending'].includes(status)) {
    return res.status(400).json({ error: 'Invalid bank status.' });
  }
  const verified = status === 'approved' ? 1 : 0;
  sqlite.prepare('UPDATE blood_banks SET status = ?, verified = ? WHERE id = ?').run(status, verified, bankId);
  writeAudit(req.currentUser!.id, req.currentUser!.name, 'UPDATE_BANK_STATUS', 'blood_bank', String(bankId), `Set bank status to ${status}`);
  return res.json({ id: bankId, status, verified: verified === 1 });
});

app.patch('/api/super-admin/donors/:id/verify', requireAuth, requireRole('super_admin'), (req: AuthenticatedRequest, res: Response) => {
  const donorId = Number(req.params.id);
  const { verified } = req.body || {};
  sqlite.prepare('UPDATE donors SET verified = ? WHERE id = ?').run(verified ? 1 : 0, donorId);
  writeAudit(req.currentUser!.id, req.currentUser!.name, 'VERIFY_DONOR', 'donor', String(donorId), `Set verified=${Boolean(verified)}`);
  return res.json({ id: donorId, verified: Boolean(verified) });
});

app.patch('/api/super-admin/requests/:id/verify', requireAuth, requireRole('super_admin'), (req: AuthenticatedRequest, res: Response) => {
  const reqId = Number(req.params.id);
  const { verifiedHospital } = req.body || {};
  sqlite.prepare('UPDATE blood_requests SET verified_hospital = ? WHERE id = ?').run(verifiedHospital ? 1 : 0, reqId);
  writeAudit(req.currentUser!.id, req.currentUser!.name, 'VERIFY_HOSPITAL_REQUEST', 'blood_request', String(reqId), `Set verified_hospital=${Boolean(verifiedHospital)}`);
  return res.json({ id: reqId, verifiedHospital: Boolean(verifiedHospital) });
});

app.patch('/api/super-admin/reports/:id', requireAuth, requireRole('super_admin'), (req: AuthenticatedRequest, res: Response) => {
  const reportId = Number(req.params.id);
  const { status, removeRequest } = req.body || {};
  if (!['reviewed', 'dismissed'].includes(status)) {
    return res.status(400).json({ error: 'Invalid report resolution status.' });
  }
  const rep = sqlite.prepare('SELECT * FROM reports WHERE id = ?').get(reportId) as any;
  if (!rep) return res.status(404).json({ error: 'Report not found.' });
  sqlite.prepare('UPDATE reports SET status = ? WHERE id = ?').run(status, reportId);
  if (removeRequest) {
    sqlite.prepare("UPDATE blood_requests SET status = 'fulfilled' WHERE id = ?").run(rep.request_id);
  }
  writeAudit(req.currentUser!.id, req.currentUser!.name, 'RESOLVE_REPORT', 'report', String(reportId), `Status=${status}, closedRequest=${Boolean(removeRequest)}`);
  return res.json({ id: reportId, status });
});

app.put('/api/super-admin/announcement', requireAuth, requireRole('super_admin'), (req: AuthenticatedRequest, res: Response) => {
  const { enabled, text } = req.body || {};
  sqlite
    .prepare("INSERT OR REPLACE INTO app_settings (key, value) VALUES ('announcement_enabled', ?)")
    .run(enabled ? '1' : '0');
  sqlite
    .prepare("INSERT OR REPLACE INTO app_settings (key, value) VALUES ('announcement_text', ?)")
    .run(String(text || '').trim().slice(0, 280));
  writeAudit(req.currentUser!.id, req.currentUser!.name, 'UPDATE_ANNOUNCEMENT', 'system', 'banner', `enabled=${Boolean(enabled)}`);
  return res.json({ enabled: Boolean(enabled), text: String(text || '').trim().slice(0, 280) });
});

app.get('/api/super-admin/export/:type', requireAuth, requireRole('super_admin'), (req: AuthenticatedRequest, res: Response) => {
  const type = req.params.type;
  const escapeCsv = (v: unknown) => `"${String(v ?? '').replace(/"/g, '""')}"`;

  if (type === 'donors') {
    const rows = sqlite.prepare('SELECT id, name, blood_group, city, phone, age, weight, donations_count, last_donation_date, verified FROM donors').all() as any[];
    const csv = [
      'ID,Name,BloodGroup,City,Phone,Age,WeightKg,Donations,LastDonation,Verified',
      ...rows.map((r) => [r.id, r.name, r.blood_group, r.city, r.phone, r.age, r.weight, r.donations_count, r.last_donation_date || '', r.verified].map(escapeCsv).join(',')),
    ].join('\n');
    res.setHeader('Content-Type', 'text/csv');
    res.setHeader('Content-Disposition', 'attachment; filename="vitaldrop-donors.csv"');
    return res.send(csv);
  }

  if (type === 'requests') {
    const rows = sqlite.prepare('SELECT id, patient_name, blood_group, units, hospital, city, urgency, status, created_at FROM blood_requests').all() as any[];
    const csv = [
      'ID,Patient,BloodGroup,Units,Hospital,City,Urgency,Status,CreatedAt',
      ...rows.map((r) => [r.id, r.patient_name, r.blood_group, r.units, r.hospital, r.city, r.urgency, r.status, r.created_at].map(escapeCsv).join(',')),
    ].join('\n');
    res.setHeader('Content-Type', 'text/csv');
    res.setHeader('Content-Disposition', 'attachment; filename="vitaldrop-requests.csv"');
    return res.send(csv);
  }

  if (type === 'stock') {
    const rows = sqlite
      .prepare('SELECT sb.id, bb.name as bank_name, bb.city, sb.blood_group, sb.units, sb.collection_date, sb.expiry_date FROM stock_batches sb JOIN blood_banks bb ON sb.bank_id = bb.id')
      .all() as any[];
    const csv = [
      'BatchID,BankName,City,BloodGroup,Units,CollectionDate,ExpiryDate',
      ...rows.map((r) => [r.id, r.bank_name, r.city, r.blood_group, r.units, r.collection_date, r.expiry_date].map(escapeCsv).join(',')),
    ].join('\n');
    res.setHeader('Content-Type', 'text/csv');
    res.setHeader('Content-Disposition', 'attachment; filename="vitaldrop-stock.csv"');
    return res.send(csv);
  }

  return res.status(400).json({ error: 'Unknown export type.' });
});

// ============================================================
// NOTIFICATIONS
// ============================================================

app.get('/api/notifications', requireAuth, (req: AuthenticatedRequest, res: Response) => {
  const rows = sqlite
    .prepare('SELECT * FROM notifications WHERE user_id = ? ORDER BY created_at DESC LIMIT 30')
    .all(req.currentUser!.id) as any[];
  return res.json(
    rows.map((n) => ({
      id: n.id,
      userId: n.user_id,
      type: n.type,
      title: n.title,
      body: n.body,
      linkPage: n.link_page,
      read: n.read === 1,
      createdAt: n.created_at,
    })),
  );
});

app.post('/api/notifications/read-all', requireAuth, (req: AuthenticatedRequest, res: Response) => {
  sqlite.prepare('UPDATE notifications SET read = 1 WHERE user_id = ?').run(req.currentUser!.id);
  return res.json({ updated: true });
});

// ============================================================
// GROQ AI ASSISTANT ROUTE (Server-side only)
// ============================================================

app.post('/api/ai/chat', async (req: Request, res: Response) => {
  const { message, language, history } = req.body || {};
  if (typeof message !== 'string' || message.trim().length === 0) {
    return res.status(400).json({ error: 'Message is required.' });
  }
  const apiKey = (process.env.GROQ_API_KEY || process.env.GROK_API_KEY || '').trim();
  if (!apiKey) {
    return res.status(503).json({
      error: 'GROQ_API_KEY is not configured in Settings > Secrets.',
    });
  }

  try {
    const langInstruction =
      language === 'hi'
        ? 'Respond clearly in Hindi (Devanagari script) unless the user asks in English.'
        : 'Respond clearly in concise, warm English.';

    const systemMessage = {
      role: 'system',
      content: `You are the VitalDrop Blood Bank Network virtual assistant. Answer questions about blood donation eligibility, preparation, recovery, compatibility, and blood bank procedures accurately and concisely (under 140 words). ${langInstruction} Always remind the user briefly when discussing health conditions that this is general information and not medical advice.`,
    };

    const priorMessages = Array.isArray(history)
      ? history
          .slice(-6)
          .filter((h: any) => h && typeof h.text === 'string' && h.text.trim().length > 0)
          .map((h: any) => ({
            role: h.role === 'user' ? 'user' : 'assistant',
            content: h.text.trim(),
          }))
      : [];

    const messages = [
      systemMessage,
      ...priorMessages,
      { role: 'user', content: message.trim() },
    ];

    const groqRes = await fetch('https://api.groq.com/openai/v1/chat/completions', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model: 'openai/gpt-oss-120b',
        messages,
        temperature: 0.4,
        max_tokens: 400,
      }),
    });

    const groqData = (await groqRes.json().catch(() => ({}))) as any;
    if (!groqRes.ok) {
      const errMsg = groqData?.error?.message || `Groq API error (${groqRes.status})`;
      return res.status(groqRes.status === 401 ? 401 : 502).json({ error: errMsg });
    }

    const reply =
      groqData?.choices?.[0]?.message?.content?.trim() ||
      'I could not generate a response right now. Please try again.';

    return res.json({ reply });
  } catch (err: any) {
    console.error('Groq API error:', err);
    return res.status(502).json({
      error: err?.message || 'Unable to reach the assistant right now. Check GROQ_API_KEY in Settings > Secrets.',
    });
  }
});

// ============================================================
// VITE DEV MIDDLEWARE / STATIC DIST SERVING
// ============================================================

async function startServer() {
  const isProd = process.env.NODE_ENV === 'production';

  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      const indexFile = path.join(distDir, 'index.html');
      if (fs.existsSync(indexFile)) {
        res.sendFile(indexFile);
      } else {
        res.status(404).send('Build output not found.');
      }
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`VitalDrop server running on http://0.0.0.0:${PORT}`);
  });
}

startServer();
