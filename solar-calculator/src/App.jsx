import React, { useState, useMemo, useCallback } from 'react';
import { FileManagement } from './components/FileManagement';
import { ConfigurationForm } from './components/ConfigurationForm';
import { Dashboard } from './components/Dashboard';
import { NeighborBill } from './components/NeighborBill';
import { calculateSolarStats } from './lib/calculator';
import { Sun, Globe, LayoutDashboard, FileText } from 'lucide-react';
import { useTranslation } from './contexts/LanguageContext';
import { languages } from './translations';

function App() {
    const { t, language, setLanguage } = useTranslation();
    const [parsedData, setParsedData] = useState(null);
    const [fileName, setFileName] = useState('');
    const [config, setConfig] = useState(null);
    const [viewMode, setViewMode] = useState('dashboard'); // 'dashboard' or 'neighbor-bill'

    const availableMeters = useMemo(() => {
        if (!parsedData) return [];
        return Object.keys(parsedData);
    }, [parsedData]);

    const results = useMemo(() => {
        if (!parsedData || !config || !config.productionMeter || !config.ownerMeter || !config.neighborMeter) {
            return null;
        }

        const data = {
            production: parsedData[config.productionMeter],
            ownerUsage: parsedData[config.ownerMeter],
            neighborUsage: parsedData[config.neighborMeter]
        };

        // If any data is missing, we can't calculate properly
        if (!data.production || !data.ownerUsage || !data.neighborUsage) return null;

        return calculateSolarStats(data, config);
    }, [parsedData, config]);

    const handleDataChange = useCallback((data, info) => {
        setParsedData(data && Object.keys(data).length > 0 ? data : null);
        setFileName(info);
    }, []);

    return (
        <div className="min-h-screen bg-gray-100 font-sans text-gray-900">
            {/* Header */}
            <header className="bg-white shadow-sm sticky top-0 z-10">
                <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4 flex items-center justify-between">
                    <div className="flex items-center space-x-3">
                        <div className="bg-yellow-400 p-2 rounded-full">
                            <Sun className="w-6 h-6 text-white" />
                        </div>
                        <h1 className="text-2xl font-bold text-gray-800 tracking-tight">{t('appTitle')}</h1>
                    </div>
                    <div className="flex items-center space-x-4">
                        {fileName && (
                            <span className="text-sm text-gray-500 bg-gray-100 px-3 py-1 rounded-full">
                                {fileName}
                            </span>
                        )}
                        <div className="relative">
                            <select
                                value={language}
                                onChange={(e) => setLanguage(e.target.value)}
                                className="appearance-none bg-white border border-gray-300 rounded-md pl-3 pr-10 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500 cursor-pointer"
                            >
                                {languages.map(lang => (
                                    <option key={lang.code} value={lang.code}>
                                        {lang.flag} {lang.name}
                                    </option>
                                ))}
                            </select>
                            <Globe className="absolute right-3 top-1/2 transform -translate-y-1/2 w-4 h-4 text-gray-400 pointer-events-none" />
                        </div>
                    </div>
                </div>
            </header>

            <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
                <div className="space-y-8">
                    {/* File Management Section */}
                    <FileManagement onDataChange={handleDataChange} />

                    {parsedData ? (
                        <>
                            <ConfigurationForm
                                availableMeters={availableMeters}
                                onConfigChange={setConfig}
                            />

                            {results ? (
                                <div className="space-y-6">
                                    {/* View Toggle */}
                                    <div className="flex justify-center space-x-4">
                                        <button
                                            onClick={() => setViewMode('dashboard')}
                                            className={`flex items-center space-x-2 px-4 py-2 rounded-lg transition-colors ${viewMode === 'dashboard'
                                                ? 'bg-blue-600 text-white shadow-md'
                                                : 'bg-white text-gray-600 hover:bg-gray-50'
                                                }`}
                                        >
                                            <LayoutDashboard className="w-4 h-4" />
                                            <span>{t('viewDashboard')}</span>
                                        </button>
                                        <button
                                            onClick={() => setViewMode('neighbor-bill')}
                                            className={`flex items-center space-x-2 px-4 py-2 rounded-lg transition-colors ${viewMode === 'neighbor-bill'
                                                ? 'bg-blue-600 text-white shadow-md'
                                                : 'bg-white text-gray-600 hover:bg-gray-50'
                                                }`}
                                        >
                                            <FileText className="w-4 h-4" />
                                            <span>{t('viewNeighborBill')}</span>
                                        </button>
                                    </div>

                                    {viewMode === 'dashboard' ? (
                                        <Dashboard results={results} />
                                    ) : (
                                        <NeighborBill results={results} config={config} />
                                    )}
                                </div>
                            ) : (
                                <div className="text-center py-12 bg-white rounded-lg shadow-sm">
                                    <p className="text-gray-500">{t('selectAllMeters')}</p>
                                </div>
                            )}
                        </>
                    ) : (
                        <div className="text-center py-12 bg-gray-50 rounded-lg border-2 border-dashed border-gray-300">
                            <p className="text-gray-500">Bitte wählen Sie Dateien aus oder laden Sie neue hoch.</p>
                        </div>
                    )}
                </div>
            </main>
        </div>
    );
}

export default App;
