import React, { useState, useEffect, useMemo } from 'react';
import { useAuth } from '../context/AuthContext';
import { useData } from '../context/DataContext';
import { useToast } from '../context/ToastContext';
import { LoadingOverlay } from '../components/LoadingSpinner';
import { Profile, Settings } from '../components/ProfileSettings';
import * as api from '../services/api';

import Header from '../components/layout/Header';
import Sidebar from '../components/layout/Sidebar';
import Dashboard from '../components/Dashboard';
import ProcessTable from '../components/ProcessTable';
import AdminPanel from '../components/AdminPanel';
import ChatPanel from '../components/ChatPanel';
import ProcessModal from '../components/modals/ProcessModal';
import UserModal from '../components/modals/UserModal';
import AdvancedFilter from '../components/AdvancedFilter';
import ExportButton from '../components/ExportButton';
import KanbanBoard from '../components/KanbanBoard';

const MainLayout = () => {
    const { user, logout } = useAuth();
    const { data, loading, fetchData, addProcess, updateProcess, deleteProcess, addUser, editUser, removeUser, setData } = useData();
    
    // YENİ EKLENDİ: Hata ve başarı mesajları için gerekli hook
    const { success, error } = useToast();

    const { 
        processes = [], 
        users = [], 
        firmalar = {}, 
        kategoriler = {}, 
        logs = [], 
        unreadCounts = {} 
    } = data || {};

    const [activeTab, setActiveTab] = useState(() => {
        return localStorage.getItem('mainActiveTab') || 'dashboard';
    });

    const [isSidebarOpen, setSidebarOpen] = useState(false);
    const [isChatOpen, setChatOpen] = useState(false);
    const [theme, setTheme] = useState(localStorage.getItem('theme') || 'light');
    const isAdmin = user && (user.role === 'Admin' || user.role === 'SuperAdmin');

    const [processView, setProcessView] = useState('active');
    const [viewMode, setViewMode] = useState('table');
    const [sortConfig, setSortConfig] = useState({ key: 'baslangicTarihi', direction: 'descending' });
    
    const initialFilters = {
        searchTerm: '',
        firma: 'all',
        kategori: 'all',
        sorumlu: 'all',
        durum: 'all',
        oncelik: 'all',
        startDate: '',
        endDate: '',
        controlStartDate: '',
        controlEndDate: '',
        completionStartDate: '',
        completionEndDate: ''
    };
    const [filters, setFilters] = useState(initialFilters);

    const [isProcessModalOpen, setIsProcessModalOpen] = useState(false);
    const [isProcessEditMode, setIsProcessEditMode] = useState(false);
    const [currentProcessData, setCurrentProcessData] = useState(null);
    const [processModalFocusField, setProcessModalFocusField] = useState(null);
    const [isUserModalOpen, setIsUserModalOpen] = useState(false);
    const [isUserEditMode, setIsUserEditMode] = useState(false);
    const [currentUserData, setCurrentUserData] = useState(null);
    const [isExporting, setIsExporting] = useState(false);
    const [tableColumns, setTableColumns] = useState([]);
    const [systemOperationLoading, setSystemOperationLoading] = useState(false);

    useEffect(() => {
        localStorage.setItem('mainActiveTab', activeTab);
    }, [activeTab]);
    
    const filteredAndSortedRows = useMemo(() => {
        if (!processes) return [];
        let items = [...processes];

        if (filters.firma !== 'all') items = items.filter(p => p.firma === filters.firma);
        if (filters.kategori !== 'all') items = items.filter(p => p.kategori === filters.kategori);
        if (filters.sorumlu !== 'all') items = items.filter(p => p.sorumlular?.includes(filters.sorumlu));
        if (filters.durum !== 'all') items = items.filter(p => p.durum === filters.durum);
        if (filters.oncelik !== 'all') items = items.filter(p => p.oncelikDuzeyi === filters.oncelik);

        if (filters.startDate) items = items.filter(p => p.baslangicTarihi && new Date(p.baslangicTarihi) >= new Date(filters.startDate));
        if (filters.endDate) items = items.filter(p => p.baslangicTarihi && new Date(p.baslangicTarihi) <= new Date(filters.endDate));
        if (filters.controlStartDate) items = items.filter(p => p.sonrakiKontrolTarihi && new Date(p.sonrakiKontrolTarihi) >= new Date(filters.controlStartDate));
        if (filters.controlEndDate) items = items.filter(p => p.sonrakiKontrolTarihi && new Date(p.sonrakiKontrolTarihi) <= new Date(filters.controlEndDate));
        if (filters.completionStartDate) items = items.filter(p => p.tamamlanmaTarihi && new Date(p.tamamlanmaTarihi) >= new Date(filters.completionStartDate));
        if (filters.completionEndDate) items = items.filter(p => p.tamamlanmaTarihi && new Date(p.tamamlanmaTarihi) <= new Date(filters.completionEndDate));
        
        if (filters.searchTerm) {
            const term = filters.searchTerm.toLowerCase();
            items = items.filter(row => Object.values(row).some(value => String(value).toLowerCase().includes(term)));
        }

        if (sortConfig.key) {
            items.sort((a, b) => {
                const valA = a[sortConfig.key] || '';
                const valB = b[sortConfig.key] || '';
                if (valA < valB) return sortConfig.direction === 'ascending' ? -1 : 1;
                if (valA > valB) return sortConfig.direction === 'ascending' ? 1 : -1;
                return 0;
            });
        }
        return items;
    }, [processes, filters, sortConfig]);
    
    const activeRows = filteredAndSortedRows.filter(row => row.durum !== 'Tamamlandı');
    const completedRows = filteredAndSortedRows.filter(row => row.durum === 'Tamamlandı');
    const myProcesses = useMemo(() => filteredAndSortedRows.filter(p => p.sorumlular?.includes(user?.fullName)), [filteredAndSortedRows, user]);

    useEffect(() => {
        document.documentElement.classList.toggle('dark', theme === 'dark');
        localStorage.setItem('theme', theme);
    }, [theme]);

    useEffect(() => {
        const loadTableColumns = async () => {
            try {
                const response = await api.getUserSettings();
                const userSettings = response.data;
                if (userSettings && userSettings.tableColumns && userSettings.tableColumns.length > 0) {
                    setTableColumns(userSettings.tableColumns);
                } else {
                    setTableColumns([
                        { key: 'id', label: 'ID', required: true, customizable: false },
                        { key: 'baslik', label: 'Başlık', required: true, customizable: true },
                        { key: 'firma', label: 'Firma', required: false, customizable: true },
                        { key: 'durum', label: 'Durum', required: true, customizable: true },
                        { key: 'baslangicTarihi', label: 'Başlangıç Tarihi', required: false, customizable: true },
                        { key: 'sorumlular', label: 'Sorumlular', required: false, customizable: true }
                    ]);
                }
            } catch (err) {
                console.error("Sütun ayarları yüklenemedi, varsayılanlar kullanılıyor.", err);
            }
        };
        loadTableColumns();
    }, []);

    const handleDashboardFilterApply = (filterType, filterValue) => {
        setActiveTab('processTable');
        const resetedFilters = { ...initialFilters };
        
        const filterMappings = {
            'sorumlu': 'sorumlu', 'oncelik': 'oncelik', 'durum': 'durum',
            'kategori': 'kategori', 'firma': 'firma', 'processId': 'searchTerm'
        };
        const mappedFilterType = filterMappings[filterType];
        
        if (filterType === 'processId') {
            setFilters({ ...resetedFilters, searchTerm: filterValue });
            setProcessView('active');
        } else if (filterType === 'overdue') {
            const today = new Date();
            today.setDate(today.getDate() - 1);
            setFilters({ ...resetedFilters, controlEndDate: today.toISOString().slice(0, 10), durum: 'Aktif' });
            setProcessView('active');
        } else if (filterType === 'completed_this_week') {
            const today = new Date();
            const startOfWeek = new Date(today);
            startOfWeek.setDate(today.getDate() - today.getDay() + (today.getDay() === 0 ? -6 : 1));
            setFilters({ ...resetedFilters, completionStartDate: startOfWeek.toISOString().slice(0, 10), durum: 'Tamamlandı'});
            setProcessView('completed');
        } else if (mappedFilterType) {
            const newFilters = { ...resetedFilters, [mappedFilterType]: filterValue };
            setFilters(newFilters);
            setProcessView(filterValue === 'Tamamlandı' ? 'completed' : 'active');
        } else {
            setFilters(resetedFilters);
            setProcessView('active');
        }
        success(`Filtre uygulandı: ${filterType}`);
    };

    const requestSort = (key) => {
        let direction = 'ascending';
        if (sortConfig.key === key && sortConfig.direction === 'ascending') {
            direction = 'descending';
        }
        setSortConfig({ key, direction });
    };
    
    const handleOpenNewProcessModal = () => { setIsProcessEditMode(false); setCurrentProcessData(null); setProcessModalFocusField(null); setIsProcessModalOpen(true); };
    const handleOpenEditProcessModal = (process, focusField = null) => { setIsProcessEditMode(true); setCurrentProcessData(process); setProcessModalFocusField(focusField); setIsProcessModalOpen(true); };
    const handleProcessTableRowClick = (process, clickedField) => { handleOpenEditProcessModal(process, clickedField); };
    
    const handleProcessSubmit = async (formData) => {
        try {
            if (isProcessEditMode) {
                await updateProcess(formData.id, formData);
                success('Süreç başarıyla güncellendi');
            } else {
                await addProcess(formData);
                success('Yeni süreç başarıyla eklendi');
            }
            setIsProcessModalOpen(false);
        } catch (err) {
            error("Süreç işlemi hatası: " + (err.response?.data?.message || err.message));
        }
    };
    
    const handleDeleteProcess = async (processData) => {
        if (window.confirm("Bu süreci silmek istediğinizden emin misiniz?")) {
            try {
                await deleteProcess(processData.id);
                success('Süreç başarıyla silindi');
                setIsProcessModalOpen(false);
            } catch (err) {
                error("Silme hatası: " + (err.response?.data?.message || err.message));
            }
        }
    };

    const handleOpenNewUserModal = () => { setIsUserEditMode(false); setCurrentUserData(null); setIsUserModalOpen(true); };
    const handleOpenEditUserModal = (userToEdit) => { setIsUserEditMode(true); setCurrentUserData(userToEdit); setIsUserModalOpen(true); };
    
    const handleUserSubmit = async (formData) => {
        try {
            if (isUserEditMode) {
                await editUser(formData.id, formData);
                success('Kullanıcı başarıyla güncellendi');
            } else {
                await addUser(formData);
                success('Yeni kullanıcı başarıyla eklendi');
            }
            setIsUserModalOpen(false);
        } catch (err) {
            error("Kullanıcı işlemi hatası: " + (err.response?.data?.message || err.message));
        }
    };
    
    const handleUserDelete = async (userToDelete) => {
        if (window.confirm(`${userToDelete.fullName} adlı kullanıcıyı silmek istediğinizden emin misiniz?`)) {
            try {
                await removeUser(userToDelete.id);
                success('Kullanıcı başarıyla silindi');
            } catch (err) {
                error("Kullanıcı silme hatası: " + (err.response?.data?.message || err.message));
            }
        }
    };

    const handleStatusChange = async (processId, newStatus) => {
        try {
            const processToUpdate = processes.find(p => p.id === processId);
            if (processToUpdate) {
                const updatedData = { ...processToUpdate, durum: newStatus };
                if (newStatus === 'Tamamlandı' && !processToUpdate.tamamlanmaTarihi) {
                    updatedData.tamamlanmaTarihi = new Date().toISOString().slice(0, 10);
                }
                await updateProcess(processId, updatedData);
            }
        } catch (err) {
            error("Durum güncelleme hatası: " + (err.response?.data?.message || err.message));
            throw err;
        }
    };
    
    const handleSystemOperation = async (operation, successMsg, errorMsg) => {
        setSystemOperationLoading(true);
        try {
            const response = await operation();
            success(response.data.message || successMsg);
            await fetchData();
        } catch (err) {
            error(`${errorMsg}: ` + (err.response?.data?.message || err.message));
        } finally {
            setSystemOperationLoading(false);
        }
    };

    const handleDatabaseBackup = () => handleSystemOperation(api.createDatabaseBackup, 'Yedekleme başarılı', 'Yedekleme hatası');
    const handleCleanTempFiles = () => handleSystemOperation(api.cleanTempFiles, 'Dosya temizleme başarılı', 'Temizleme hatası');
    
    const handleGenerateSystemReport = async () => {
        setSystemOperationLoading(true);
        try {
            const response = await api.generateSystemReport();
            const reportData = response.data.report;
            const reportJson = JSON.stringify(reportData, null, 2);
            const blob = new Blob([reportJson], { type: 'application/json' });
            const url = URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.href = url;
            a.download = `sistem-raporu-${new Date().toISOString().slice(0, 10)}.json`;
            document.body.appendChild(a);
            a.click();
            document.body.removeChild(a);
            URL.revokeObjectURL(url);
            success('Sistem raporu oluşturuldu ve indiriliyor');
        } catch (err) {
            error('Rapor oluşturma işlemi sırasında hata oluştu: ' + (err.response?.data?.message || err.message));
        } finally {
            setSystemOperationLoading(false);
        }
    };
    
    const handleClearAllLogs = () => { if (window.confirm('TÜM logları silmek istediğinizden emin misiniz?')) handleSystemOperation(api.clearAllLogs, 'Loglar temizlendi', 'Log temizleme hatası'); };
    const handleFactoryReset = () => { if (window.confirm('DİKKAT! TÜM VERİLER SİLİNECEK! Emin misiniz?')) handleSystemOperation(api.factoryReset, 'Sistem sıfırlandı', 'Sıfırlama hatası').then(() => setTimeout(logout, 2000)); };

    const handleExportLogs = async () => {
        setIsExporting(true);
        try {
            const logsData = logs?.map(log => ({
                'Tarih': new Date(log.timestamp).toLocaleString('tr-TR'),
                'Kullanıcı': log.userName,
                'Süreç ID': log.processId,
                'Alan': log.field,
                'Eski Değer': log.oldValue,
                'Yeni Değer': log.newValue
            })) || [];
            const csvContent = [Object.keys(logsData[0] || {}).join(','), ...logsData.map(row => Object.values(row).map(val => `"${String(val).replace(/"/g, '""')}"`).join(','))].join('\n');
            const blob = new Blob(['\ufeff' + csvContent], { type: 'text/csv;charset=utf-8;' });
            const url = URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.href = url;
            a.download = `sistem-loglari-${new Date().toISOString().slice(0, 10)}.csv`;
            document.body.appendChild(a);
            a.click();
            document.body.removeChild(a);
            URL.revokeObjectURL(url);
            success('Sistem logları dışa aktarıldı');
        } catch (err) {
            error('Log dışa aktarma işlemi sırasında hata oluştu');
        } finally {
            setIsExporting(false);
        }
    };

    const handleDownloadUserData = async () => {
        setIsExporting(true);
        try {
            const userData = {
                profile: { id: user.id, fullName: user.fullName, email: user.email, role: user.role },
                processes: processes?.filter(p => p.sorumlular?.includes(user.fullName)) || [],
                exportDate: new Date().toISOString()
            };
            const dataJson = JSON.stringify(userData, null, 2);
            const blob = new Blob([dataJson], { type: 'application/json' });
            const url = URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.href = url;
            a.download = `benim-verilerim-${new Date().toISOString().slice(0, 10)}.json`;
            document.body.appendChild(a);
            a.click();
            document.body.removeChild(a);
            URL.revokeObjectURL(url);
            success('Verileriniz indiriliyor');
        } catch (err) {
            error('Veri indirme işlemi sırasında hata oluştu');
        } finally {
            setIsExporting(false);
        }
    };

    const handleDeleteAccount = async () => {
        if (window.confirm('Hesabınızı silmek istediğinizden emin misiniz? Bu işlem geri alınamaz.') && prompt('Onaylamak için "hesabımı sil" yazın:') === 'hesabımı sil') {
            try {
                await removeUser(user.id);
                success('Hesabınız silindi');
                setTimeout(logout, 1000);
            } catch (err) {
                error('Hesap silme işlemi sırasında hata oluştu');
            }
        } else {
            error('Onay metni yanlış girildi, işlem iptal edildi.');
        }
    };
    
    const handleTableColumnsUpdate = (newColumns) => {
        setTableColumns(newColumns);
    };

    return (
        <div className="min-h-screen bg-slate-100 dark:bg-slate-900">
            <LoadingOverlay 
                isVisible={loading || systemOperationLoading || isExporting} 
                text={systemOperationLoading ? "Sistem işlemi devam ediyor..." : isExporting ? "Dışa aktarılıyor..." : "Yükleniyor..."}
            />
            <Header
                onTabChange={setActiveTab}
                activeTab={activeTab}
                onToggleSidebar={() => setSidebarOpen(!isSidebarOpen)}
                onLogout={logout}
                theme={theme}
                handleThemeToggle={() => setTheme(theme === 'light' ? 'dark' : 'light')}
            />
            <Sidebar
                isOpen={isSidebarOpen}
                onClose={() => setSidebarOpen(false)}
                onTabChange={setActiveTab}
                activeTab={activeTab}
                isAdmin={isAdmin}
            />
            <div className="p-6">
                {activeTab === 'dashboard' && <Dashboard processes={processes} users={users} logs={logs} onFilterApply={handleDashboardFilterApply} />}

                {(activeTab === 'processTable' || activeTab === 'myProcesses') && (
                    <div className="space-y-6">
                        <div className="flex flex-wrap items-center justify-between gap-4">
                            <h2 className="text-2xl font-bold text-slate-800 dark:text-slate-200">{activeTab === 'myProcesses' ? 'Süreçlerim' : 'Tüm Süreçler'}</h2>
                            <div className="flex items-center gap-3">
                                <div className="flex items-center bg-slate-200 dark:bg-slate-700 rounded-lg p-1">
                                    <button onClick={() => setProcessView('active')} className={`px-4 py-2 rounded-md text-sm font-medium transition-colors ${processView === 'active' ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 shadow-sm' : 'text-slate-600 dark:text-slate-400'}`}>Aktif ({activeRows.length})</button>
                                    <button onClick={() => setProcessView('completed')} className={`px-4 py-2 rounded-md text-sm font-medium transition-colors ${processView === 'completed' ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 shadow-sm' : 'text-slate-600 dark:text-slate-400'}`}>Tamamlanan ({completedRows.length})</button>
                                </div>
                                <div className="flex items-center bg-slate-200 dark:bg-slate-700 rounded-lg p-1">
                                    <button onClick={() => setViewMode('table')} className={`px-3 py-2 rounded-md text-sm transition-colors ${viewMode === 'table' ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100' : 'text-slate-600 dark:text-slate-400'}`}>Tablo</button>
                                    <button onClick={() => setViewMode('kanban')} className={`px-3 py-2 rounded-md text-sm transition-colors ${viewMode === 'kanban' ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100' : 'text-slate-600 dark:text-slate-400'}`}>Kanban</button>
                                </div>
                                <ExportButton data={activeTab === 'myProcesses' ? myProcesses : (processView === 'active' ? activeRows : completedRows)} filename={activeTab === 'myProcesses' ? 'benim-sureclerim' : (processView === 'active' ? 'aktif-surecler' : 'tamamlanan-surecler')} />
                                <button onClick={handleOpenNewProcessModal} className="bg-blue-600 hover:bg-blue-700 text-white font-semibold py-2 px-4 rounded-lg transition-colors">Yeni Süreç</button>
                            </div>
                        </div>
                        <AdvancedFilter filters={filters} onFilterChange={setFilters} onReset={() => setFilters(initialFilters)} users={users} firmalar={firmalar} kategoriler={kategoriler} />
                        {viewMode === 'kanban' ? <KanbanBoard processes={activeTab === 'myProcesses' ? myProcesses : (processView === 'active' ? activeRows : completedRows)} onEdit={handleOpenEditProcessModal} onStatusChange={handleStatusChange} /> : <ProcessTable tableRows={activeTab === 'myProcesses' ? myProcesses : (processView === 'active' ? activeRows : completedRows)} onEdit={handleOpenEditProcessModal} onRowClick={handleProcessTableRowClick} sortConfig={sortConfig} handleSort={requestSort} userRole={user?.role} visibleColumns={tableColumns} />}
                    </div>
                )}
                {activeTab === 'admin' && isAdmin && <AdminPanel users={users} firmalar={firmalar} kategoriler={kategoriler} processes={processes} logs={logs} openUserModal={handleOpenEditUserModal} openNewUserModal={handleOpenNewUserModal} requestUserDelete={handleUserDelete} currentTableColumns={tableColumns} onTableColumnsUpdate={handleTableColumnsUpdate} onDataRefresh={fetchData} onDatabaseBackup={handleDatabaseBackup} onCleanTempFiles={handleCleanTempFiles} onGenerateSystemReport={handleGenerateSystemReport} onClearAllLogs={handleClearAllLogs} onFactoryReset={handleFactoryReset} onExportLogs={handleExportLogs} systemOperationLoading={systemOperationLoading} />}
                {activeTab === 'profile' && <Profile onDownloadData={handleDownloadUserData} onDeleteAccount={handleDeleteAccount} />}
                {activeTab === 'settings' && <Settings />}
            </div>
            <ProcessModal isOpen={isProcessModalOpen} onClose={() => setIsProcessModalOpen(false)} onSubmit={handleProcessSubmit} onDelete={handleDeleteProcess} isEditMode={isProcessEditMode} initialData={currentProcessData} focusField={processModalFocusField} />
            <UserModal isOpen={isUserModalOpen} onClose={() => setIsUserModalOpen(false)} onSubmit={handleUserSubmit} isEditMode={isUserEditMode} initialData={currentUserData} />
            {isChatOpen && <ChatPanel user={user} allUsers={users} onClose={() => setChatOpen(false)} />}
            <button onClick={() => setChatOpen(!isChatOpen)} data-chat-trigger="true" className="fixed bottom-6 right-6 bg-blue-600 hover:bg-blue-700 text-white p-4 rounded-full shadow-lg transition-all duration-300 hover:scale-110 z-30">
                <span className="text-2xl">💬</span>
                {unreadCounts && Object.values(unreadCounts).reduce((a, b) => a + b, 0) > 0 && <span className="absolute -top-2 -right-2 bg-red-500 text-white text-xs rounded-full w-6 h-6 flex items-center justify-center font-bold animate-pulse">{Object.values(unreadCounts).reduce((a, b) => a + b, 0)}</span>}
            </button>
        </div>
    );
};

export default MainLayout;