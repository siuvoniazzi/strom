import React, { useState, useEffect } from 'react';
import { Trash2, FileText, Check, Plus } from 'lucide-react';
import { useTranslation } from '../contexts/LanguageContext';
import { FileUpload } from './FileUpload';
import { saveFileToDB, getAllFilesFromDB, deleteFileFromDB } from '../lib/storage';

export const FileManagement = ({ onDataChange }) => {
    const { t } = useTranslation();
    const [files, setFiles] = useState([]);
    const [selectedIds, setSelectedIds] = useState([]);
    const [isUploading, setIsUploading] = useState(false);

    // Load files on mount
    useEffect(() => {
        loadFiles();
    }, []);

    // Notify parent of data change whenever selection or files change
    useEffect(() => {
        const selectedFiles = files.filter(f => selectedIds.includes(f.id));

        // Merge data from all selected files
        // Assuming data structure: { meterId: [readings] }
        const mergedData = {};

        selectedFiles.forEach(file => {
            const fileData = file.data;
            Object.keys(fileData).forEach(meterId => {
                if (!mergedData[meterId]) {
                    mergedData[meterId] = [];
                }
                // Append readings
                // Note: Ideally we should handle duplicates or sorting here, 
                // but calculator usually handles sorting.
                mergedData[meterId] = [...mergedData[meterId], ...fileData[meterId]];
            });
        });

        onDataChange(mergedData, selectedFiles.length > 0 ? `${selectedFiles.length} files` : '');
    }, [files, selectedIds, onDataChange]);

    const loadFiles = async () => {
        try {
            const loadedFiles = await getAllFilesFromDB();
            // Sort by latest first
            loadedFiles.sort((a, b) => b.timestamp - a.timestamp);
            setFiles(loadedFiles);

            // Auto-select all if it's the first load and nothing selected? 
            if (selectedIds.length === 0 && loadedFiles.length > 0) {
                // No auto-select logic for now
            }
        } catch (error) {
            console.error("Failed to load files", error);
        }
    };

    const handleNewData = async (newFilesArray) => {
        // newFilesArray is [{ name, data }, ...]
        const addedFiles = [];
        const addedIds = [];

        for (const fileObj of newFilesArray) {
            // Extract Metadata
            // Meter IDs are keys like "CH123... (1.8.0)". We just want "CH123..."
            const meterIds = Object.keys(fileObj.data)
                .map(k => k.split(' ')[0])
                .filter((v, i, a) => a.indexOf(v) === i)
                .join(', ');

            let allDates = [];
            Object.values(fileObj.data).forEach(arr => {
                arr.forEach(entry => allDates.push(entry.date));
            });

            // Basic date sort (DD.MM.YYYY)
            const parseDate = (d) => {
                if (!d) return 0;
                const parts = d.split('.');
                if (parts.length !== 3) return 0;
                return new Date(parts[2], parts[1] - 1, parts[0]).getTime();
            };

            let startDate = '', endDate = '';
            if (allDates.length > 0) {
                // remove duplicates for sorting efficiency? Not critical for small files.
                allDates.sort((a, b) => parseDate(a) - parseDate(b));
                startDate = allDates[0];
                endDate = allDates[allDates.length - 1];
            }

            const newFile = {
                name: fileObj.name,
                data: fileObj.data,
                meta: {
                    meterIds,
                    startDate,
                    endDate
                },
                timestamp: Date.now()
            };
            const id = await saveFileToDB(newFile);
            newFile.id = id;

            addedFiles.push(newFile);
            addedIds.push(id);
        }

        setFiles(prev => [...addedFiles, ...prev]);
        setSelectedIds(prev => [...prev, ...addedIds]); // Auto-select new files
        setIsUploading(false);
    };

    const toggleSelection = (id) => {
        setSelectedIds(prev =>
            prev.includes(id) ? prev.filter(i => i !== id) : [...prev, id]
        );
    };

    const handleDelete = async (e, id) => {
        e.stopPropagation();
        if (window.confirm('Are you sure you want to remove this file?')) {
            await deleteFileFromDB(id);
            setFiles(prev => prev.filter(f => f.id !== id));
            setSelectedIds(prev => prev.filter(i => i !== id));
        }
    };

    const handleSelectAll = () => {
        setSelectedIds(files.map(f => f.id));
    };

    const handleDeselectAll = () => {
        setSelectedIds([]);
    };

    const formatDate = (ts) => new Date(ts).toLocaleString();

    return (
        <div className="bg-white p-6 rounded-lg shadow-md mb-8">
            <div className="flex flex-col sm:flex-row justify-between items-center mb-4 space-y-3 sm:space-y-0">
                <h2 className="text-xl font-semibold text-gray-800">Dateien & Datenquellen</h2>
                <div className="flex flex-wrap gap-2 justify-center sm:justify-end">
                    {files.length > 0 && (
                        <>
                            <button
                                onClick={handleSelectAll}
                                className="text-sm bg-gray-100 text-gray-700 px-3 py-1 rounded hover:bg-gray-200"
                            >
                                {t('selectAll')}
                            </button>
                            <button
                                onClick={handleDeselectAll}
                                className="text-sm bg-gray-100 text-gray-700 px-3 py-1 rounded hover:bg-gray-200"
                            >
                                {t('deselectAll')}
                            </button>
                        </>
                    )}
                    <button
                        onClick={() => setIsUploading(!isUploading)}
                        className="flex items-center space-x-2 text-sm bg-blue-50 text-blue-600 px-3 py-1 rounded hover:bg-blue-100"
                    >
                        {isUploading ? 'Abbrechen' : <><Plus className="w-4 h-4" /> <span>Datei hinzufügen</span></>}
                    </button>
                </div>
            </div>

            {isUploading && (
                <div className="mb-6 p-4 border border-blue-100 rounded-lg bg-blue-50">
                    <FileUpload onDataLoaded={handleNewData} />
                </div>
            )}

            {files.length === 0 ? (
                <p className="text-gray-500 text-center py-4">Keine Dateien gespeichert. Bitte laden Sie Daten hoch.</p>
            ) : (
                <div className="space-y-6">
                    {(() => {
                        // Helper to parse DD.MM.YYYY
                        const parseDateParts = (d) => {
                            if (!d) return { year: 0, month: 0 };
                            const parts = d.split('.');
                            if (parts.length !== 3) return { year: 0, month: 0 };
                            return { year: parseInt(parts[2]), month: parseInt(parts[1]) - 1 };
                        }

                        // Group files by Month Year
                        const validFiles = files.filter(f => f.meta?.startDate);
                        const otherFiles = files.filter(f => !f.meta?.startDate); // Files without metadata (legacy)

                        const groups = {};
                        validFiles.forEach(file => {
                            const { year, month } = parseDateParts(file.meta.startDate);
                            // Key for sorting: "YYYY-MM" (Month is 0-indexed here)
                            const key = `${year}-${String(month + 1).padStart(2, '0')}`;
                            if (!groups[key]) groups[key] = [];
                            groups[key].push(file);
                        });

                        // Sort groups chronologically
                        const sortedKeys = Object.keys(groups).sort();

                        // Add "Other" group if needed
                        if (otherFiles.length > 0) {
                            groups['others'] = otherFiles;
                            sortedKeys.push('others');
                        }

                        return sortedKeys.map(key => {
                            const groupFiles = groups[key];
                            const groupIds = groupFiles.map(f => f.id);

                            // Check selection state
                            const allSelected = groupIds.every(id => selectedIds.includes(id));
                            const someSelected = groupIds.some(id => selectedIds.includes(id));

                            const toggleGroup = () => {
                                if (allSelected) {
                                    // Deselect all
                                    setSelectedIds(prev => prev.filter(id => !groupIds.includes(id)));
                                } else {
                                    // Select all (merge existing with new)
                                    setSelectedIds(prev => [...new Set([...prev, ...groupIds])]);
                                }
                            };

                            // Sort files by Meter ID
                            groupFiles.sort((a, b) => {
                                const idA = a.meta?.meterIds || a.name;
                                const idB = b.meta?.meterIds || b.name;
                                // Simple alphanumeric sort
                                return idA.localeCompare(idB, undefined, { numeric: true });
                            });

                            // Format Header
                            let header = 'Andere';
                            if (key !== 'others') {
                                const [year, month] = key.split('-').map(Number);
                                const date = new Date(year, month - 1); // Month is 0-indexed in Date constructor
                                header = date.toLocaleString('default', { month: 'long', year: 'numeric' });
                                // Capitalize first letter just in case
                                header = header.charAt(0).toUpperCase() + header.slice(1);
                            }

                            return (
                                <div key={key}>
                                    <div className="flex items-center mb-2 ml-1 cursor-pointer group" onClick={toggleGroup}>
                                        <div className={`w-4 h-4 mr-2 rounded border flex items-center justify-center transition-colors ${allSelected
                                                ? 'bg-blue-500 border-blue-500'
                                                : someSelected
                                                    ? 'bg-blue-100 border-blue-300'
                                                    : 'border-gray-400 group-hover:border-blue-400'
                                            }`}>
                                            {allSelected && <Check className="w-3 h-3 text-white" />}
                                            {!allSelected && someSelected && <div className="w-2 h-2 bg-blue-500 rounded-sm" />}
                                        </div>
                                        <h3 className="text-sm font-semibold text-gray-500 uppercase tracking-wider select-none">
                                            {header}
                                        </h3>
                                    </div>

                                    <div className="space-y-2">
                                        {groupFiles.map(file => (
                                            <div
                                                key={file.id}
                                                onClick={(e) => { e.stopPropagation(); toggleSelection(file.id); }}
                                                className={`flex items-center justify-between p-3 rounded-lg border cursor-pointer transition-colors ${selectedIds.includes(file.id)
                                                        ? 'bg-blue-50 border-blue-200'
                                                        : 'hover:bg-gray-50 border-gray-200'
                                                    }`}
                                            >
                                                <div className="flex items-center space-x-3 w-full">
                                                    <div className={`w-5 h-5 flex-shrink-0 rounded border flex items-center justify-center ${selectedIds.includes(file.id) ? 'bg-blue-500 border-blue-500' : 'border-gray-300'
                                                        }`}>
                                                        {selectedIds.includes(file.id) && <Check className="w-3 h-3 text-white" />}
                                                    </div>
                                                    <div className="flex-grow min-w-0">
                                                        <div className="flex justify-between items-start">
                                                            <p className="font-medium text-gray-800 truncate">{file.name}</p>
                                                            <span className="text-xs text-gray-400 whitespace-nowrap ml-2">{formatDate(file.timestamp)}</span>
                                                        </div>
                                                        <div className="flex flex-col sm:flex-row sm:space-x-4 text-xs text-gray-500 mt-1">
                                                            {file.meta?.meterIds && (
                                                                <span className="truncate" title={file.meta.meterIds}>
                                                                    Zähler: {file.meta.meterIds}
                                                                </span>
                                                            )}
                                                            {file.meta?.startDate && (
                                                                <span className="whitespace-nowrap">
                                                                    {file.meta.startDate} - {file.meta.endDate}
                                                                </span>
                                                            )}
                                                        </div>
                                                    </div>
                                                </div>
                                                <button
                                                    onClick={(e) => handleDelete(e, file.id)}
                                                    className="p-2 ml-2 text-gray-400 hover:text-red-500 rounded-full hover:bg-red-50 flex-shrink-0"
                                                >
                                                    <Trash2 className="w-4 h-4" />
                                                </button>
                                            </div>
                                        ))}
                                    </div>
                                </div>
                            );
                        });
                    })()}
                </div>
            )}
        </div>
    );
};
