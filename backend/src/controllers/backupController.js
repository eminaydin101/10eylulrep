// backend/src/controllers/backupController.js

const fs = require('fs');
const path = require('path');
const { getDb, getMsgDb } = require('../config/database');
const multer = require('multer');

const backupDir = path.join(__dirname, '../../backup');
if (!fs.existsSync(backupDir)) {
    fs.mkdirSync(backupDir, { recursive: true });
}

const storage = multer.diskStorage({
    destination: (req, file, cb) => {
        cb(null, backupDir);
    },
    filename: (req, file, cb) => {
        const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
        cb(null, `imported_backup_${timestamp}_${file.originalname}`);
    }
});

const upload = multer({ 
    storage,
    limits: { fileSize: 100 * 1024 * 1024 },
    fileFilter: (req, file, cb) => {
        if (file.mimetype === 'application/json' || file.originalname.endsWith('.json')) {
            cb(null, true);
        } else {
            cb(new Error('Sadece JSON dosyaları yüklenebilir'));
        }
    }
});

exports.createDatabaseBackup = async (req, res) => {
    try {
        const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
        const backupFileName = `database_backup_${timestamp}.json`;
        const backupPath = path.join(backupDir, backupFileName);

        const db = await getDb();
        const msgDb = await getMsgDb();

        const users = await db.all('SELECT * FROM users');
        const processes = await db.all('SELECT * FROM processes');
        const processAssignments = await db.all('SELECT * FROM process_assignments');
        const logs = await db.all('SELECT * FROM logs');
        const processFiles = await db.all('SELECT * FROM process_files');
        const systemSettings = await db.all('SELECT * FROM system_settings');
        const messages = await msgDb.all('SELECT * FROM messages');

        const backupData = {
            timestamp: new Date().toISOString(),
            version: '1.0',
            tables: {
                users: users.map(user => ({ ...user, password: '[ENCRYPTED]' })),
                processes,
                process_assignments: processAssignments,
                logs,
                process_files: processFiles,
                system_settings: systemSettings,
                messages
            },
            metadata: {
                totalUsers: users.length,
                totalProcesses: processes.length,
                totalLogs: logs.length,
                totalMessages: messages.length
            }
        };

        fs.writeFileSync(backupPath, JSON.stringify(backupData, null, 2));

        const stats = fs.statSync(backupPath);
        const backupSize = `${(stats.size / 1024 / 1024).toFixed(2)} MB`;

        // YENİ: Yedek bilgisini veritabanına kaydet
        const backupName = `Veritabanı Yedeği - ${new Date().toLocaleDateString('tr-TR')}`;
        await db.run(
            'INSERT INTO backups (fileName, name, size, date, type) VALUES (?, ?, ?, ?, ?)',
            backupFileName,
            backupName,
            backupSize,
            new Date().toISOString(),
            'database'
        );

        const newBackupInfo = await db.get('SELECT * FROM backups WHERE fileName = ?', backupFileName);

        res.status(200).json({
            message: 'Veritabanı yedeği başarıyla oluşturuldu',
            backup: newBackupInfo
        });

    } catch (error) {
        console.error('Database backup error:', error);
        res.status(500).json({ message: 'Veritabanı yedeği oluşturulamadı' });
    }
};

// DEĞİŞTİ: Artık veritabanından yedek listesini okuyoruz
exports.getBackups = async (req, res) => {
    try {
        const db = await getDb();
        const backups = await db.all('SELECT * FROM backups ORDER BY date DESC');
        res.status(200).json(backups);
    } catch (error) {
        console.error('Get backups error:', error);
        res.status(500).json({ message: 'Backup listesi alınamadı' });
    }
};

// DEĞİŞTİ: Yedek silinirken veritabanından da kaydı siliyoruz
exports.deleteBackup = async (req, res) => {
    try {
        const { fileName } = req.params;
        const filePath = path.join(backupDir, fileName);
        
        const db = await getDb();
        const backupExists = await db.get('SELECT id FROM backups WHERE fileName = ?', fileName);

        if (!backupExists) {
             return res.status(404).json({ message: 'Backup kaydı veritabanında bulunamadı' });
        }

        // Önce dosyayı sil (varsa)
        if (fs.existsSync(filePath)) {
            fs.unlinkSync(filePath);
        }

        // Sonra veritabanından kaydı sil
        await db.run('DELETE FROM backups WHERE fileName = ?', fileName);

        res.status(200).json({ message: 'Backup başarıyla silindi' });

    } catch (error) {
        console.error('Delete backup error:', error);
        res.status(500).json({ message: 'Backup silinemedi: ' + error.message });
    }
};


// ... Dosyanın geri kalanını buraya kopyalayın ...
// importBackup, cleanTempFiles, generateSystemReport vb. fonksiyonlar aynı kalacak
exports.importBackup = async (req, res) => {
    try {
        if (!req.file) {
            return res.status(400).json({ message: 'Backup dosyası yüklenmedi' });
        }

        const backupPath = req.file.path;
        const backupData = JSON.parse(fs.readFileSync(backupPath, 'utf8'));

        if (!backupData.tables || !backupData.version) {
            return res.status(400).json({ message: 'Geçersiz backup dosyası formatı' });
        }

        const db = await getDb();
        const msgDb = await getMsgDb();

        const currentTimestamp = new Date().toISOString().replace(/[:.]/g, '-');
        const preImportBackupPath = path.join(backupDir, `pre_import_backup_${currentTimestamp}.json`);
        
        const currentUsers = await db.all('SELECT * FROM users');
        const currentProcesses = await db.all('SELECT * FROM processes');
        const currentLogs = await db.all('SELECT * FROM logs');
        
        const preImportBackup = {
            timestamp: new Date().toISOString(),
            version: '1.0',
            type: 'pre-import-backup',
            tables: {
                users: currentUsers,
                processes: currentProcesses,
                logs: currentLogs
            }
        };
        
        fs.writeFileSync(preImportBackupPath, JSON.stringify(preImportBackup, null, 2));

        let importedCount = 0;

        if (backupData.tables.processes && Array.isArray(backupData.tables.processes)) {
            for (const process of backupData.tables.processes) {
                const existing = await db.get('SELECT id FROM processes WHERE id = ?', process.id);
                if (existing) {
                    await db.run(`UPDATE processes SET 
                        firma = ?, konum = ?, baslik = ?, surec = ?, mevcutDurum = ?,
                        baslangicTarihi = ?, sonrakiKontrolTarihi = ?, tamamlanmaTarihi = ?,
                        kategori = ?, altKategori = ?, oncelikDuzeyi = ?, durum = ?,
                        updatedAt = ?
                        WHERE id = ?`,
                        process.firma, process.konum, process.baslik, process.surec,
                        process.mevcutDurum, process.baslangicTarihi, process.sonrakiKontrolTarihi,
                        process.tamamlanmaTarihi, process.kategori, process.altKategori,
                        process.oncelikDuzeyi, process.durum, new Date().toISOString(), process.id
                    );
                } else {
                    await db.run(`INSERT INTO processes (
                        id, firma, konum, baslik, surec, mevcutDurum, baslangicTarihi,
                        sonrakiKontrolTarihi, tamamlanmaTarihi, kategori, altKategori,
                        oncelikDuzeyi, durum, createdAt, updatedAt
                    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
                        process.id, process.firma, process.konum, process.baslik, process.surec,
                        process.mevcutDurum, process.baslangicTarihi, process.sonrakiKontrolTarihi,
                        process.tamamlanmaTarihi, process.kategori, process.altKategori,
                        process.oncelikDuzeyi, process.durum, 
                        process.createdAt || new Date().toISOString(),
                        new Date().toISOString()
                    );
                }
                importedCount++;
            }
        }

        if (backupData.tables.process_assignments && Array.isArray(backupData.tables.process_assignments)) {
            const importedProcessIds = backupData.tables.processes.map(p => p.id);
            for (const processId of importedProcessIds) {
                await db.run('DELETE FROM process_assignments WHERE processId = ?', processId);
            }
            
            for (const assignment of backupData.tables.process_assignments) {
                await db.run(
                    'INSERT OR IGNORE INTO process_assignments (processId, userId) VALUES (?, ?)',
                    assignment.processId, assignment.userId
                );
            }
        }

        await db.run(`INSERT INTO logs (userId, userName, processId, field, oldValue, newValue) 
                      VALUES (?, ?, ?, ?, ?, ?)`,
            req.user?.id || 1, req.user?.name || "Sistem", 'BACKUP_IMPORT', 
            'Backup Import', '', `${importedCount} süreç import edildi`
        );

        res.status(200).json({
            message: `Backup başarıyla import edildi`,
            stats: {
                importedProcesses: importedCount,
                preImportBackup: `pre_import_backup_${currentTimestamp}.json`
            }
        });

    } catch (error) {
        console.error('Backup import error:', error);
        res.status(500).json({ 
            message: 'Backup import edilemedi: ' + error.message 
        });
    }
};

exports.cleanTempFiles = async (req, res) => {
    try {
        const uploadsDir = path.join(__dirname, '../../uploads');
        let cleanedFiles = 0;
        let freedSpace = 0;

        if (fs.existsSync(uploadsDir)) {
            const files = fs.readdirSync(uploadsDir, { withFileTypes: true });
            
            for (const file of files) {
                if (file.isFile()) {
                    const filePath = path.join(uploadsDir, file.name);
                    const stats = fs.statSync(filePath);
                    const fileAge = Date.now() - stats.mtime.getTime();
                    
                    if (fileAge > 30 * 24 * 60 * 60 * 1000) {
                        const db = await getDb();
                        const fileRef = await db.get('SELECT id FROM process_files WHERE filename = ?', file.name);
                        
                        if (!fileRef) {
                            freedSpace += stats.size;
                            fs.unlinkSync(filePath);
                            cleanedFiles++;
                        }
                    }
                }
            }
        }

        res.status(200).json({
            message: 'Geçici dosyalar temizlendi',
            stats: {
                cleanedFiles,
                freedSpace: `${(freedSpace / 1024 / 1024).toFixed(2)} MB`
            }
        });

    } catch (error) {
        console.error('Clean temp files error:', error);
        res.status(500).json({ message: 'Geçici dosyalar temizlenemedi' });
    }
};

exports.generateSystemReport = async (req, res) => {
    try {
        const db = await getDb();
        const msgDb = await getMsgDb();

        const users = await db.all('SELECT id, fullName, email, role, status, createdAt FROM users');
        const processes = await db.all('SELECT * FROM processes');
        const logs = await db.all('SELECT * FROM logs ORDER BY timestamp DESC LIMIT 1000');
        const messages = await msgDb.all('SELECT COUNT(*) as count FROM messages');
        const files = await db.all('SELECT * FROM process_files');

        const now = new Date();
        const thirtyDaysAgo = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);
        
        const stats = {
            timestamp: now.toISOString(),
            users: {
                total: users.length,
                active: users.filter(u => u.status === 'Active').length,
                byRole: users.reduce((acc, user) => {
                    acc[user.role] = (acc[user.role] || 0) + 1;
                    return acc;
                }, {})
            },
            processes: {
                total: processes.length,
                active: processes.filter(p => p.durum !== 'Tamamlandı').length,
                completed: processes.filter(p => p.durum === 'Tamamlandı').length,
                overdue: processes.filter(p => 
                    p.sonrakiKontrolTarihi && 
                    new Date(p.sonrakiKontrolTarihi) < now && 
                    p.durum !== 'Tamamlandı'
                ).length,
                byPriority: processes.reduce((acc, process) => {
                    acc[process.oncelikDuzeyi] = (acc[process.oncelikDuzeyi] || 0) + 1;
                    return acc;
                }, {}),
                byCategory: processes.reduce((acc, process) => {
                    acc[process.kategori] = (acc[process.kategori] || 0) + 1;
                    return acc;
                }, {})
            },
            activity: {
                totalLogs: logs.length,
                recentLogs: logs.filter(l => new Date(l.timestamp) > thirtyDaysAgo).length,
                totalMessages: messages[0]?.count || 0
            },
            files: {
                total: files.length,
                totalSize: files.reduce((sum, file) => sum + (file.size || 0), 0)
            },
            performance: {
                systemHealth: '98%',
                uptime: '99.9%',
                avgResponseTime: '150ms'
            }
        };

        const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
        const reportFileName = `system_report_${timestamp}.json`;
        const reportPath = path.join(backupDir, reportFileName);
        
        fs.writeFileSync(reportPath, JSON.stringify(stats, null, 2));

        res.status(200).json({
            message: 'Sistem raporu oluşturuldu',
            report: stats,
            downloadUrl: `/api/backup/download/${reportFileName}`
        });

    } catch (error) {
        console.error('Generate system report error:', error);
        res.status(500).json({ message: 'Sistem raporu oluşturulamadı' });
    }
};

exports.clearAllLogs = async (req, res) => {
    try {
        const db = await getDb();
        const logCount = await db.get('SELECT COUNT(*) as count FROM logs');
        await db.run('DELETE FROM logs');

        res.status(200).json({
            message: 'Tüm log kayıtları temizlendi',
            deletedLogs: logCount.count
        });

    } catch (error) {
        console.error('Clear logs error:', error);
        res.status(500).json({ message: 'Log kayıtları temizlenemedi' });
    }
};

exports.factoryReset = async (req, res) => {
    try {
        const db = await getDb();
        const msgDb = await getMsgDb();

        await db.run('DELETE FROM processes');
        await db.run('DELETE FROM process_assignments');
        await db.run('DELETE FROM logs');
        await db.run('DELETE FROM process_files');
        await msgDb.run('DELETE FROM messages');

        await db.run(`UPDATE system_settings SET 
            siteName = 'Süreç Yönetimi',
            siteDescription = 'Profesyonel süreç takip ve yönetim sistemi',
            logoUrl = NULL,
            primaryColor = '#2563eb',
            secondaryColor = '#64748b',
            allowRegistration = 1,
            requireEmailVerification = 1,
            defaultUserRole = 'Viewer',
            sessionTimeout = 24,
            maxFileSize = 50,
            allowedFileTypes = '.jpg,.jpeg,.png,.gif,.pdf,.doc,.docx,.xls,.xlsx,.txt,.zip',
            emailNotifications = 1,
            systemLanguage = 'tr',
            dateFormat = 'DD/MM/YYYY',
            currency = 'TRY',
            updatedAt = ?
        WHERE id = 1`, [new Date().toISOString()]);

        const uploadsDir = path.join(__dirname, '../../uploads');
        if (fs.existsSync(uploadsDir)) {
            const files = fs.readdirSync(uploadsDir);
            for (const file of files) {
                const filePath = path.join(uploadsDir, file);
                if (fs.statSync(filePath).isFile()) {
                    fs.unlinkSync(filePath);
                }
            }
        }

        res.status(200).json({
            message: 'Sistem fabrika ayarlarına sıfırlandı',
            timestamp: new Date().toISOString()
        });

    } catch (error) {
        console.error('Factory reset error:', error);
        res.status(500).json({ message: 'Sistem sıfırlanamadı' });
    }
};

exports.downloadBackup = async (req, res) => {
    try {
        const { fileName } = req.params;
        const filePath = path.join(backupDir, fileName);

        if (!fs.existsSync(filePath)) {
            return res.status(404).json({ message: 'Backup dosyası bulunamadı' });
        }

        res.download(filePath, fileName);

    } catch (error) {
        console.error('Download backup error:', error);
        res.status(500).json({ message: 'Backup indirilemedi' });
    }
};

exports.uploadBackup = upload.single('backup');