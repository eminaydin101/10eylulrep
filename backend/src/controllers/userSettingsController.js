// backend/src/controllers/userSettingsController.js

const { getDb } = require('../config/database');

// Kullanıcının tüm ayarlarını getir
exports.getUserSettings = async (req, res) => {
    try {
        const db = await getDb();
        const settingsRows = await db.all('SELECT settingKey, settingValue FROM user_settings WHERE userId = ?', req.user.id);

        const settings = settingsRows.reduce((acc, row) => {
            try {
                // Ayarları JSON olarak parse etmeyi dene
                acc[row.settingKey] = JSON.parse(row.settingValue);
            } catch (e) {
                // Parse edilemezse string olarak bırak
                acc[row.settingKey] = row.settingValue;
            }
            return acc;
        }, {});

        res.status(200).json(settings);
    } catch (error) {
        console.error('Kullanıcı ayarları alınırken hata:', error);
        res.status(500).json({ message: 'Ayarlar alınamadı.' });
    }
};

// Kullanıcının ayarlarını kaydet/güncelle
exports.saveUserSettings = async (req, res) => {
    const { settings } = req.body;
    if (!settings || typeof settings !== 'object') {
        return res.status(400).json({ message: 'Geçersiz ayar verisi.' });
    }

    try {
        const db = await getDb();
        // UPSERT (INSERT OR REPLACE) kullanarak ayarları güncelle
        const stmt = await db.prepare(
            `INSERT INTO user_settings (userId, settingKey, settingValue) 
             VALUES (?, ?, ?)
             ON CONFLICT(userId, settingKey) 
             DO UPDATE SET settingValue = excluded.settingValue`
        );

        for (const [key, value] of Object.entries(settings)) {
            await stmt.run(req.user.id, key, JSON.stringify(value));
        }

        await stmt.finalize();

        res.status(200).json({ message: 'Ayarlar başarıyla kaydedildi.' });

    } catch (error) {
        console.error('Kullanıcı ayarları kaydedilirken hata:', error);
        res.status(500).json({ message: 'Ayarlar kaydedilemedi.' });
    }
};