import React, { useState, useEffect } from 'react'; // DEĞİŞİKLİK: useEffect buraya eklendi.

const AdvancedFilter = ({ filters, onFilterChange, users, firmalar, kategoriler, onReset }) => {
    const [isExpanded, setIsExpanded] = useState(false);
    const [tempFilters, setTempFilters] = useState(filters);

    // Ana state'ten bir sıfırlama geldiğinde geçici filtrelerin de sıfırlanmasını sağlar.
    useEffect(() => {
        setTempFilters(filters);
    }, [filters]);

    const handleTempFilterChange = (name, value) => {
        setTempFilters(prev => ({ ...prev, [name]: value }));
    };

    const applyFilters = () => {
        onFilterChange(tempFilters);
        setIsExpanded(false);
    };

    const resetFilters = () => {
        onReset();
        setIsExpanded(false);
    };

    const inputStyle = "w-full p-2 border border-slate-300 dark:border-slate-600 rounded-lg focus:ring-2 focus:ring-blue-500 dark:bg-slate-700 dark:text-slate-200";
    const labelStyle = "block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1";
    
    return (
        <div className="bg-white dark:bg-slate-800 rounded-lg shadow-sm border border-slate-200 dark:border-slate-700">
            <div className="p-4 border-b border-slate-200 dark:border-slate-700">
                <div className="flex items-center justify-between">
                    <h3 className="text-lg font-semibold text-slate-800 dark:text-slate-200">
                        🔍 Gelişmiş Filtreler
                    </h3>
                    <button
                        onClick={() => setIsExpanded(!isExpanded)}
                        className="flex items-center gap-2 text-blue-600 hover:text-blue-700 font-medium"
                    >
                        <span>{isExpanded ? 'Daralt' : 'Genişlet'}</span>
                        <span className={`transform transition-transform ${isExpanded ? 'rotate-180' : ''}`}>
                            ⌄
                        </span>
                    </button>
                </div>
            </div>

            <div className="p-4">
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
                     <div>
                        <label className={labelStyle}>Genel Arama</label>
                        <input type="text" placeholder="Başlık, açıklama, ID..." value={tempFilters.searchTerm} onChange={(e) => handleTempFilterChange('searchTerm', e.target.value)} className={inputStyle}/>
                    </div>
                    <div>
                        <label className={labelStyle}>Firma</label>
                        <select value={tempFilters.firma} onChange={(e) => handleTempFilterChange('firma', e.target.value)} className={inputStyle}>
                            <option value="all">Tüm Firmalar</option>
                            {Object.keys(firmalar || {}).map(firma => (<option key={firma} value={firma}>{firma}</option>))}
                        </select>
                    </div>
                    <div>
                        <label className={labelStyle}>Kategori</label>
                        <select value={tempFilters.kategori} onChange={(e) => handleTempFilterChange('kategori', e.target.value)} className={inputStyle}>
                            <option value="all">Tüm Kategoriler</option>
                            {Object.keys(kategoriler || {}).map(kategori => (<option key={kategori} value={kategori}>{kategori}</option>))}
                        </select>
                    </div>
                    <div>
                        <label className={labelStyle}>Sorumlu</label>
                        <select value={tempFilters.sorumlu} onChange={(e) => handleTempFilterChange('sorumlu', e.target.value)} className={inputStyle}>
                            <option value="all">Tüm Sorumlular</option>
                            {(users || []).map(user => (<option key={user.id} value={user.fullName}>{user.fullName}</option>))}
                        </select>
                    </div>
                </div>
            </div>

            {isExpanded && (
                <div className="px-4 pb-4 border-t border-slate-200 dark:border-slate-700 pt-4">
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
                        <div>
                            <label className={labelStyle}>Durum</label>
                            <select value={tempFilters.durum} onChange={(e) => handleTempFilterChange('durum', e.target.value)} className={inputStyle}>
                                <option value="all">Tüm Durumlar</option>
                                <option value="Aktif">Aktif</option>
                                <option value="İşlemde">İşlemde</option>
                                <option value="Tamamlandı">Tamamlandı</option>
                            </select>
                        </div>
                        <div>
                            <label className={labelStyle}>Öncelik</label>
                            <select value={tempFilters.oncelik} onChange={(e) => handleTempFilterChange('oncelik', e.target.value)} className={inputStyle}>
                                <option value="all">Tüm Öncelikler</option>
                                <option value="Normal">Normal</option>
                                <option value="Orta">Orta</option>
                                <option value="Yüksek">Yüksek</option>
                            </select>
                        </div>
                        <div>
                            <label className={labelStyle}>Başlangıç Tarihi (Başlangıç)</label>
                            <input type="date" value={tempFilters.startDate} onChange={(e) => handleTempFilterChange('startDate', e.target.value)} className={inputStyle}/>
                        </div>
                        <div>
                            <label className={labelStyle}>Başlangıç Tarihi (Bitiş)</label>
                            <input type="date" value={tempFilters.endDate} onChange={(e) => handleTempFilterChange('endDate', e.target.value)} className={inputStyle}/>
                        </div>
                        <div>
                            <label className={labelStyle}>Kontrol Tarihi (Başlangıç)</label>
                            <input type="date" value={tempFilters.controlStartDate} onChange={(e) => handleTempFilterChange('controlStartDate', e.target.value)} className={inputStyle}/>
                        </div>
                        <div>
                            <label className={labelStyle}>Kontrol Tarihi (Bitiş)</label>
                            <input type="date" value={tempFilters.controlEndDate} onChange={(e) => handleTempFilterChange('controlEndDate', e.target.value)} className={inputStyle}/>
                        </div>
                        <div>
                            <label className={labelStyle}>Tamamlanma Tarihi (Başlangıç)</label>
                            <input type="date" value={tempFilters.completionStartDate} onChange={(e) => handleTempFilterChange('completionStartDate', e.target.value)} className={inputStyle}/>
                        </div>
                        <div>
                            <label className={labelStyle}>Tamamlanma Tarihi (Bitiş)</label>
                            <input type="date" value={tempFilters.completionEndDate} onChange={(e) => handleTempFilterChange('completionEndDate', e.target.value)} className={inputStyle}/>
                        </div>
                    </div>
                    <div className="flex items-center justify-end gap-3 mt-6 pt-4 border-t border-slate-200 dark:border-slate-700">
                        <button onClick={resetFilters} className="px-4 py-2 text-slate-600 dark:text-slate-300 hover:text-slate-800 dark:hover:text-slate-100 font-medium">
                            🗑️ Temizle
                        </button>
                        <button onClick={applyFilters} className="bg-blue-600 hover:bg-blue-700 text-white px-6 py-2 rounded-lg font-semibold transition-colors">
                            🔍 Filtreleri Uygula
                        </button>
                    </div>
                </div>
            )}
        </div>
    );
};

export default AdvancedFilter;