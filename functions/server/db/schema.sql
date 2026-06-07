/* ============================================================
   BLOODLINK — DATABASE SCHEMA (DBMS Project Version)
   Features: 3NF, Triggers, Views, Indexes, Transactions
   ============================================================ */

-- 1. Tables (Following 3rd Normal Form)

CREATE TABLE IF NOT EXISTS users (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  email TEXT UNIQUE NOT NULL,
  phone TEXT,
  password_hash TEXT NOT NULL,
  role TEXT NOT NULL DEFAULT 'donor' CHECK(role IN ('donor','patient','staff','admin')),
  hospital_id INTEGER REFERENCES hospitals(id),
  display_name TEXT,
  onboarding_complete INTEGER NOT NULL DEFAULT 0,
  is_active INTEGER NOT NULL DEFAULT 1,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS rewards (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  donor_id INTEGER NOT NULL REFERENCES donors(id) ON DELETE CASCADE,
  points_earned INTEGER NOT NULL DEFAULT 0,
  reason TEXT,
  earned_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS blood_expiry (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  hospital_id INTEGER NOT NULL REFERENCES hospitals(id) ON DELETE CASCADE,
  blood_type TEXT NOT NULL,
  units INTEGER NOT NULL DEFAULT 1,
  expiry_date TEXT NOT NULL,
  bag_id TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS donors (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER NOT NULL UNIQUE REFERENCES users(id) ON DELETE CASCADE,
  blood_type TEXT NOT NULL CHECK(blood_type IN ('A+','A-','B+','B-','O+','O-','AB+','AB-')),
  dob TEXT,
  gender TEXT,
  city TEXT,
  medical_history TEXT DEFAULT 'None',
  last_donation_date TEXT,
  points INTEGER NOT NULL DEFAULT 0,
  badge_tier TEXT NOT NULL DEFAULT 'None' CHECK(badge_tier IN ('None','Bronze','Silver','Gold','Platinum')),
  total_donations INTEGER NOT NULL DEFAULT 0,
  is_eligible INTEGER NOT NULL DEFAULT 1,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS hospitals (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  address TEXT,
  city TEXT NOT NULL,
  state TEXT,
  lat REAL,
  lng REAL,
  phone TEXT,
  email TEXT,
  operating_hours TEXT DEFAULT '24/7',
  is_active INTEGER NOT NULL DEFAULT 1,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS blood_inventory (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  hospital_id INTEGER NOT NULL REFERENCES hospitals(id) ON DELETE CASCADE,
  blood_type TEXT NOT NULL CHECK(blood_type IN ('A+','A-','B+','B-','O+','O-','AB+','AB-')),
  units_available INTEGER NOT NULL DEFAULT 0,
  last_updated TEXT NOT NULL DEFAULT (datetime('now')),
  UNIQUE(hospital_id, blood_type)
);

CREATE TABLE IF NOT EXISTS blood_requests (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  patient_user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  patient_name TEXT NOT NULL,
  contact_name TEXT NOT NULL,
  phone TEXT NOT NULL,
  blood_type TEXT NOT NULL,
  units_needed INTEGER NOT NULL DEFAULT 1,
  urgency TEXT NOT NULL DEFAULT 'urgent' CHECK(urgency IN ('critical','urgent','planned')),
  purpose TEXT,
  hospital_id INTEGER REFERENCES hospitals(id),
  city TEXT,
  notes TEXT,
  status TEXT NOT NULL DEFAULT 'Pending' CHECK(status IN ('Pending','Approved','Fulfilled','Cancelled')),
  broadcast INTEGER NOT NULL DEFAULT 1,
  matched_donors INTEGER DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS donations (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  donor_id INTEGER NOT NULL REFERENCES donors(id) ON DELETE CASCADE,
  hospital_id INTEGER NOT NULL REFERENCES hospitals(id),
  blood_type TEXT NOT NULL,
  units INTEGER NOT NULL DEFAULT 1,
  donation_date TEXT NOT NULL DEFAULT (date('now')),
  status TEXT NOT NULL DEFAULT 'completed' CHECK(status IN ('completed','pending','cancelled')),
  points_earned INTEGER NOT NULL DEFAULT 200,
  notes TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS appointments (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  donor_id INTEGER NOT NULL REFERENCES donors(id) ON DELETE CASCADE,
  hospital_id INTEGER NOT NULL REFERENCES hospitals(id),
  appointment_date TEXT NOT NULL,
  appointment_time TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'confirmed' CHECK(status IN ('confirmed','cancelled','completed','no_show')),
  notes TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS notifications (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  type TEXT NOT NULL,
  title TEXT NOT NULL,
  message TEXT NOT NULL,
  is_read INTEGER NOT NULL DEFAULT 0,
  sent_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS audit_logs (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER REFERENCES users(id),
  action TEXT NOT NULL,
  entity TEXT NOT NULL,
  entity_id INTEGER,
  detail TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

-- 2. Database Views (For complex reporting)

-- View for global blood stock summary
CREATE VIEW IF NOT EXISTS v_global_inventory AS
SELECT blood_type, SUM(units_available) as total_units, COUNT(DISTINCT hospital_id) as hospital_count
FROM blood_inventory
GROUP BY blood_type;

-- View for Donor Leaderboard (Top donors by points)
CREATE VIEW IF NOT EXISTS v_leaderboard AS
SELECT u.name, d.blood_type, d.city, d.points, d.badge_tier, d.total_donations
FROM users u
JOIN donors d ON u.id = d.user_id
WHERE u.is_active = 1
ORDER BY d.points DESC;

-- 3. Database Triggers (Automatic Data Integrity)

-- Trigger: Automatically update inventory when a donation is completed
CREATE TRIGGER IF NOT EXISTS trg_donation_inventory_sync
AFTER INSERT ON donations
WHEN NEW.status = 'completed'
BEGIN
  -- Increment units if blood type already exists for that hospital
  INSERT INTO blood_inventory (hospital_id, blood_type, units_available)
  VALUES (NEW.hospital_id, NEW.blood_type, NEW.units)
  ON CONFLICT(hospital_id, blood_type) DO UPDATE SET
    units_available = units_available + NEW.units,
    last_updated = datetime('now');
  
  -- Update donor's statistics automatically
  UPDATE donors SET 
    total_donations = total_donations + 1,
    points = points + NEW.points_earned,
    last_donation_date = NEW.donation_date
  WHERE id = NEW.donor_id;
END;

-- Trigger: Auto-update "updated_at" on user edit
CREATE TRIGGER IF NOT EXISTS trg_users_update_at
AFTER UPDATE ON users
BEGIN
  UPDATE users SET updated_at = datetime('now') WHERE id = OLD.id;
END;

-- 4. Indexes (For Search Optimization)
CREATE INDEX IF NOT EXISTS idx_users_email ON users(email);
CREATE INDEX IF NOT EXISTS idx_donors_blood ON donors(blood_type);
CREATE INDEX IF NOT EXISTS idx_donors_city ON donors(city);
CREATE INDEX IF NOT EXISTS idx_hospitals_city ON hospitals(city);
CREATE INDEX IF NOT EXISTS idx_inventory_lookup ON blood_inventory(hospital_id, blood_type);
CREATE INDEX IF NOT EXISTS idx_requests_blood ON blood_requests(blood_type, city);
CREATE INDEX IF NOT EXISTS idx_appointments_date ON appointments(appointment_date);
