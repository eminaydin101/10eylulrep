// backend/src/routes/user-settings.js

const express = require('express');
const router = express.Router();
const authMiddleware = require('../middleware/authMiddleware');
const userSettingsController = require('../controllers/userSettingsController');

// Tüm rotalar için yetkilendirme gerekli
router.use(authMiddleware);

router.get('/', userSettingsController.getUserSettings);
router.post('/', userSettingsController.saveUserSettings);

module.exports = router;