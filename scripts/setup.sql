USE interpay_app;

-- ══════════════════════════════════════════════════
-- OPERATOR CLIENT TABLES (renamed from *_accounts)
-- ══════════════════════════════════════════════════

CREATE TABLE IF NOT EXISTS moov_clients (
  id          INT AUTO_INCREMENT PRIMARY KEY,
  phone       VARCHAR(15)  UNIQUE NOT NULL,
  full_name   VARCHAR(100) NOT NULL,
  pin_hash    VARCHAR(255) NOT NULL,
  balance     DECIMAL(15,2) DEFAULT 0,
  login_count INT DEFAULT 0,
  last_login  TIMESTAMP NULL,
  created_at  TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS orange_clients (
  id          INT AUTO_INCREMENT PRIMARY KEY,
  phone       VARCHAR(15)  UNIQUE NOT NULL,
  full_name   VARCHAR(100) NOT NULL,
  pin_hash    VARCHAR(255) NOT NULL,
  balance     DECIMAL(15,2) DEFAULT 0,
  login_count INT DEFAULT 0,
  last_login  TIMESTAMP NULL,
  created_at  TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS mtn_clients (
  id          INT AUTO_INCREMENT PRIMARY KEY,
  phone       VARCHAR(15)  UNIQUE NOT NULL,
  full_name   VARCHAR(100) NOT NULL,
  pin_hash    VARCHAR(255) NOT NULL,
  balance     DECIMAL(15,2) DEFAULT 0,
  login_count INT DEFAULT 0,
  last_login  TIMESTAMP NULL,
  created_at  TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS wave_clients (
  id          INT AUTO_INCREMENT PRIMARY KEY,
  phone       VARCHAR(15)  UNIQUE NOT NULL,
  full_name   VARCHAR(100) NOT NULL,
  pin_hash    VARCHAR(255) NOT NULL,
  balance     DECIMAL(15,2) DEFAULT 0,
  login_count INT DEFAULT 0,
  last_login  TIMESTAMP NULL,
  created_at  TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);


-- ══════════════════════════════════════════════════
-- INTERNATIONAL CLIENT TABLES
-- Sénégal: prefixes 77 (Wave SN), 76 (Orange SN)
-- Burkina:  prefixes 55 (Orange BF), 60 (Moov BF)
-- ══════════════════════════════════════════════════

CREATE TABLE IF NOT EXISTS senegal_clients (
  id          INT AUTO_INCREMENT PRIMARY KEY,
  phone       VARCHAR(15)  UNIQUE NOT NULL,
  full_name   VARCHAR(100) NOT NULL,
  pin_hash    VARCHAR(255) NOT NULL,
  balance     DECIMAL(15,2) DEFAULT 0,
  network     VARCHAR(20)  DEFAULT 'wave',
  login_count INT DEFAULT 0,
  last_login  TIMESTAMP NULL,
  created_at  TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS burkina_clients (
  id          INT AUTO_INCREMENT PRIMARY KEY,
  phone       VARCHAR(15)  UNIQUE NOT NULL,
  full_name   VARCHAR(100) NOT NULL,
  pin_hash    VARCHAR(255) NOT NULL,
  balance     DECIMAL(15,2) DEFAULT 0,
  network     VARCHAR(20)  DEFAULT 'orange',
  login_count INT DEFAULT 0,
  last_login  TIMESTAMP NULL,
  created_at  TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- ══════════════════════════════════════════════════
-- BROKER TABLE (renamed from gateway_transactions)
-- ══════════════════════════════════════════════════

CREATE TABLE IF NOT EXISTS broker (
  id                INT AUTO_INCREMENT PRIMARY KEY,
  sender_phone      VARCHAR(15),
  sender_operator   VARCHAR(20),
  receiver_phone    VARCHAR(15),
  receiver_name     VARCHAR(100),
  receiver_operator VARCHAR(20),
  account_phone     VARCHAR(15),
  amount            DECIMAL(15,2) NOT NULL,
  fee               DECIMAL(15,2) DEFAULT 0,
  type              ENUM('transfer','deposit','giftcard') DEFAULT 'transfer',
  status            ENUM('success','failed','pending') DEFAULT 'pending',
  error_message     TEXT,
  created_at        TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- ══════════════════════════════════════════════════
-- GIFT CARDS
-- ══════════════════════════════════════════════════

DROP TABLE IF EXISTS gift_cards;
CREATE TABLE gift_cards (
  id           INT AUTO_INCREMENT PRIMARY KEY,
  user_phone   VARCHAR(15)  NOT NULL,
  operator     VARCHAR(20)  NOT NULL,
  card_type    VARCHAR(50)  NOT NULL,
  card_code    VARCHAR(25)  NOT NULL UNIQUE,
  amount       DECIMAL(15,2) NOT NULL,
  status       ENUM('active','used','expired') DEFAULT 'active',
  purchased_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  used_at      TIMESTAMP NULL
);


-- ══════════════════════════════════════════════════
-- MERCHANTS TABLE — virtual ledger for gift card companies
-- ══════════════════════════════════════════════════

CREATE TABLE IF NOT EXISTS merchants (
  id           INT AUTO_INCREMENT PRIMARY KEY,
  code         VARCHAR(30)  UNIQUE NOT NULL,  -- amazon, netflix, etc.
  name         VARCHAR(100) NOT NULL,
  balance      DECIMAL(15,2) DEFAULT 0,       -- total received
  updated_at   TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  created_at   TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Seed merchants
INSERT INTO merchants (code, name, balance) VALUES
  ('amazon',   'Amazon',         0),
  ('apple',    'Apple / iTunes', 0),
  ('google',   'Google Play',    0),
  ('netflix',  'Netflix',        0),
  ('steam',    'Steam',          0)
ON DUPLICATE KEY UPDATE name=VALUES(name);

-- Add international tables if missing on existing DB
ALTER TABLE senegal_clients ADD COLUMN IF NOT EXISTS network VARCHAR(20) DEFAULT 'wave';
ALTER TABLE burkina_clients ADD COLUMN IF NOT EXISTS network VARCHAR(20) DEFAULT 'orange';

SELECT 'Tables created successfully' AS status;
