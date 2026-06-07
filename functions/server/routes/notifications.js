'use strict';
/* ============================================================
   BLOODLINK — NOTIFICATIONS ROUTES
   GET  /api/notifications      — get mine
   PUT  /api/notifications/:id/read — mark read
   PUT  /api/notifications/read-all — mark all read
   ============================================================ */
const express = require('express');
const router = express.Router();
const db = require('../db/database');
const { authenticate } = require('../middleware/auth');

router.get('/', authenticate, (req, res) => {
  const notifs = db.prepare('SELECT * FROM notifications WHERE user_id = ? ORDER BY sent_at DESC LIMIT 30').all(req.user.id);
  const unreadCount = db.prepare('SELECT COUNT(*) as cnt FROM notifications WHERE user_id = ? AND is_read = 0').get(req.user.id);
  res.json({ success: true, data: notifs, unread: unreadCount.cnt });
});

router.put('/read-all', authenticate, (req, res) => {
  db.prepare('UPDATE notifications SET is_read = 1 WHERE user_id = ?').run(req.user.id);
  res.json({ success: true, message: 'All notifications marked as read' });
});

router.put('/:id/read', authenticate, (req, res) => {
  db.prepare('UPDATE notifications SET is_read = 1 WHERE id = ? AND user_id = ?').run(req.params.id, req.user.id);
  res.json({ success: true });
});

module.exports = router;
