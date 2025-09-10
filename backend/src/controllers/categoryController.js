// backend/src/controllers/categoryController.js

const { getDb } = require('../config/database');

// YENİ: Veritabanından gelen düz veriyi frontend'in beklediği iç içe formata dönüştüren yardımcı fonksiyon
const formatDataForFrontend = (categories, subcategories, firms, locations) => {
    const formattedCategories = categories.reduce((acc, cat) => {
        acc[cat.name] = {
            id: cat.id, // YENİ: Frontend'in ID'ye erişebilmesi için ekledik
            subcategories: subcategories
                .filter(sub => sub.categoryId === cat.id)
                .map(sub => ({ id: sub.id, name: sub.name })) // YENİ: Alt kategorilere de ID ekledik
        };
        return acc;
    }, {});

    const formattedFirms = firms.reduce((acc, firm) => {
        acc[firm.name] = {
            id: firm.id, // YENİ: Frontend'in ID'ye erişebilmesi için ekledik
            locations: locations
                .filter(loc => loc.firmId === firm.id)
                .map(loc => ({ id: loc.id, name: loc.name })) // YENİ: Lokasyonlara da ID ekledik
        };
        return acc;
    }, {});

    return { categories: formattedCategories, firms: formattedFirms };
};

// YENİ: Tüm kategorileri ve firmaları alt dallarıyla birlikte getiren fonksiyon
exports.getCategoriesAndCompanies = async (req, res) => {
    try {
        const db = await getDb();
        const categories = await db.all('SELECT * FROM categories ORDER BY name');
        const subcategories = await db.all('SELECT * FROM subcategories ORDER BY name');
        const firms = await db.all('SELECT * FROM firms ORDER BY name');
        const locations = await db.all('SELECT * FROM locations ORDER BY name');
        
        const { categories: formattedCategories, firms: formattedFirms } = formatDataForFrontend(categories, subcategories, firms, locations);

        res.status(200).json({
            categories: formattedCategories,
            companies: formattedFirms
        });
    } catch (error) {
        console.error('Kategori ve firmalar alınırken hata:', error);
        res.status(500).json({ message: 'Veri alınamadı: ' + error.message });
    }
};

// --- KATEGORİ İŞLEMLERİ ---

exports.addCategory = async (req, res) => {
    const { name } = req.body;
    if (!name || name.trim() === '') return res.status(400).json({ message: 'Kategori adı gereklidir' });

    try {
        const db = await getDb();
        const result = await db.run('INSERT INTO categories (name) VALUES (?)', name.trim());
        req.io.emit('data_changed');
        res.status(201).json({ message: 'Kategori başarıyla eklendi', id: result.lastID });
    } catch (error) {
        if (error.code === 'SQLITE_CONSTRAINT') {
            return res.status(409).json({ message: 'Bu kategori zaten mevcut' });
        }
        res.status(500).json({ message: 'Kategori eklenemedi: ' + error.message });
    }
};

exports.deleteCategory = async (req, res) => {
    const { id } = req.params;
    try {
        const db = await getDb();
        await db.run('DELETE FROM categories WHERE id = ?', id);
        req.io.emit('data_changed');
        res.status(200).json({ message: 'Kategori başarıyla silindi' });
    } catch (error) {
        res.status(500).json({ message: 'Kategori silinemedi: ' + error.message });
    }
};

exports.addSubCategory = async (req, res) => {
    const { categoryId, name } = req.body;
    if (!categoryId || !name || name.trim() === '') return res.status(400).json({ message: 'Kategori ID ve alt kategori adı gereklidir' });

    try {
        const db = await getDb();
        const result = await db.run('INSERT INTO subcategories (categoryId, name) VALUES (?, ?)', categoryId, name.trim());
        req.io.emit('data_changed');
        res.status(201).json({ message: 'Alt kategori başarıyla eklendi', id: result.lastID });
    } catch (error) {
        res.status(500).json({ message: 'Alt kategori eklenemedi: ' + error.message });
    }
};

exports.deleteSubCategory = async (req, res) => {
    const { id } = req.params;
    try {
        const db = await getDb();
        await db.run('DELETE FROM subcategories WHERE id = ?', id);
        req.io.emit('data_changed');
        res.status(200).json({ message: 'Alt kategori başarıyla silindi' });
    } catch (error) {
        res.status(500).json({ message: 'Alt kategori silinemedi: ' + error.message });
    }
};

// --- FİRMA & LOKASYON İŞLEMLERİ ---

exports.addCompany = async (req, res) => {
    const { name } = req.body;
    if (!name || name.trim() === '') return res.status(400).json({ message: 'Firma adı gereklidir' });

    try {
        const db = await getDb();
        const result = await db.run('INSERT INTO firms (name) VALUES (?)', name.trim());
        req.io.emit('data_changed');
        res.status(201).json({ message: 'Firma başarıyla eklendi', id: result.lastID });
    } catch (error) {
        if (error.code === 'SQLITE_CONSTRAINT') {
            return res.status(409).json({ message: 'Bu firma zaten mevcut' });
        }
        res.status(500).json({ message: 'Firma eklenemedi: ' + error.message });
    }
};

exports.deleteCompany = async (req, res) => {
    const { id } = req.params;
    try {
        const db = await getDb();
        await db.run('DELETE FROM firms WHERE id = ?', id);
        req.io.emit('data_changed');
        res.status(200).json({ message: 'Firma başarıyla silindi' });
    } catch (error) {
        res.status(500).json({ message: 'Firma silinemedi: ' + error.message });
    }
};

exports.addLocation = async (req, res) => {
    const { firmId, name } = req.body;
    if (!firmId || !name || name.trim() === '') return res.status(400).json({ message: 'Firma ID ve lokasyon adı gereklidir' });

    try {
        const db = await getDb();
        const result = await db.run('INSERT INTO locations (firmId, name) VALUES (?, ?)', firmId, name.trim());
        req.io.emit('data_changed');
        res.status(201).json({ message: 'Lokasyon başarıyla eklendi', id: result.lastID });
    } catch (error) {
        res.status(500).json({ message: 'Lokasyon eklenemedi: ' + error.message });
    }
};

exports.deleteLocation = async (req, res) => {
    const { id } = req.params;
    try {
        const db = await getDb();
        await db.run('DELETE FROM locations WHERE id = ?', id);
        req.io.emit('data_changed');
        res.status(200).json({ message: 'Lokasyon başarıyla silindi' });
    } catch (error) {
        res.status(500).json({ message: 'Lokasyon silinemedi: ' + error.message });
    }
};