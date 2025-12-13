import React, { useState, useEffect } from 'react';
import { useTranslation } from '../contexts/LanguageContext';

export const ConfigurationForm = ({ availableMeters, onConfigChange }) => {
    const { t } = useTranslation();
    const [config, setConfig] = useState(() => {
        const savedPrices = localStorage.getItem('solarShareConfig_prices');
        const initialPrices = savedPrices ? JSON.parse(savedPrices) : {};

        return {
            priceA: initialPrices.priceA !== undefined ? initialPrices.priceA : 0.10, // Solar to Neighbor
            priceB: initialPrices.priceB !== undefined ? initialPrices.priceB : 0.08, // Solar to Grid
            priceC: initialPrices.priceC !== undefined ? initialPrices.priceC : 0.30, // Grid Price
            meterRentalFee: initialPrices.meterRentalFee !== undefined ? initialPrices.meterRentalFee : 0.00,
            processingFee: initialPrices.processingFee !== undefined ? initialPrices.processingFee : 0.00,
            iban: initialPrices.iban || '',
            paymentAddress: initialPrices.paymentAddress || '',
            productionMeter: '',
            ownerMeter: '',
            neighborMeter: ''
        };
    });

    useEffect(() => {
        // Auto-select distinct meters if available
        if (availableMeters.length > 0) {
            setConfig(prev => {
                // Helper to extract ID
                const getMeterId = (m) => {
                    if (!m) return '';
                    const match = m.match(/^(\S+)\s+(.*)$/);
                    return match ? match[1] : m;
                };

                // 1. Select Production Meter
                // Priority: Contains "1-1:2" (Export), otherwise first available
                let prod = prev.productionMeter;
                if (!prod) {
                    const exportMeter = availableMeters.find(m => m.includes('1-1:2'));
                    prod = exportMeter || availableMeters[0];
                }

                // 2. Select Owner Meter
                // Priority: Same ID as Production Meter (but different OBIS/string), otherwise first distinct
                let owner = prev.ownerMeter;
                if (!owner) {
                    const prodId = getMeterId(prod);
                    // Find meter with same ID but different full string (different OBIS)
                    const sameIdMeter = availableMeters.find(m => m !== prod && getMeterId(m) === prodId);

                    if (sameIdMeter) {
                        owner = sameIdMeter;
                    } else {
                        const distinct = availableMeters.find(m => m !== prod);
                        owner = distinct || availableMeters[0];
                    }
                }

                // 3. Select Neighbor Meter
                // Priority: First meter that is NOT production AND NOT owner
                let neighbor = prev.neighborMeter;
                if (!neighbor) {
                    const distinct = availableMeters.find(m => m !== prod && m !== owner);
                    neighbor = distinct || (availableMeters.find(m => m !== prod) || availableMeters[0]);
                }

                return {
                    ...prev,
                    productionMeter: prod,
                    ownerMeter: owner,
                    neighborMeter: neighbor
                };
            });
        }
    }, [availableMeters]);

    useEffect(() => {
        onConfigChange(config);
    }, [config, onConfigChange]);

    // Persist prices to localStorage
    useEffect(() => {
        const pricesToSave = {
            priceA: config.priceA,
            priceB: config.priceB,
            priceC: config.priceC,
            meterRentalFee: config.meterRentalFee,
            processingFee: config.processingFee,
            iban: config.iban,
            paymentAddress: config.paymentAddress
        };
        localStorage.setItem('solarShareConfig_prices', JSON.stringify(pricesToSave));
    }, [config.priceA, config.priceB, config.priceC, config.meterRentalFee, config.processingFee, config.iban, config.paymentAddress]);

    const isValidIBAN = (iban) => {
        if (!iban) return true; // allow empty
        // Remove spaces and uppercase
        const s = iban.replace(/[\s]+/g, '').toUpperCase();

        // Minimal length check (Country Code + Check Digits + Bank Code + Account) - usually > 15
        if (s.length < 15 || s.length > 34) return false;

        // Move the first 4 characters to the end
        const moved = s.substring(4) + s.substring(0, 4);

        // Replace letters with numbers (A=10, B=11, ..., Z=35)
        let numeric = '';
        for (let i = 0; i < moved.length; i++) {
            const code = moved.charCodeAt(i);
            if (code >= 65 && code <= 90) {
                numeric += (code - 55).toString();
            } else if (code >= 48 && code <= 57) {
                numeric += moved[i];
            } else {
                return false; // Invalid character
            }
        }

        // Modulo 97 check
        try {
            return BigInt(numeric) % 97n === 1n;
        } catch (e) {
            return false;
        }
    };

    const handleChange = (e) => {
        const { name, value } = e.target;
        setConfig(prev => ({
            ...prev,
            [name]: (name.startsWith('price') || name.endsWith('Fee')) ? parseFloat(value) : value
        }));
    };

    const formatMeterLabel = (meterString) => {
        // Expected format: "MeterID (OBISCode)"
        // Example: "CH1035501234500000000000000000859 (1-1:1.29.0*255)"
        try {
            const match = meterString.match(/^(\S+)\s+(.*)$/);
            if (match) {
                const [_, id, obis] = match;
                // Take last 10 chars of ID
                const shortId = id.length > 10 ? '...' + id.slice(-10) : id;
                return `${shortId} ${obis}`;
            }
            return meterString;
        } catch (e) {
            return meterString;
        }
    };

    return (
        <div className="bg-white p-6 rounded-lg shadow-md mb-8">
            <h2 className="text-xl font-semibold mb-4 text-gray-800">{t('configTitle')}</h2>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-6">
                <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">{t('priceALabel')}</label>
                    <div className="relative rounded-md shadow-sm">
                        <input
                            type="number"
                            name="priceA"
                            step="0.01"
                            value={config.priceA}
                            onChange={handleChange}
                            className="block w-full rounded-md border-gray-300 pl-3 pr-12 focus:border-blue-500 focus:ring-blue-500 sm:text-sm py-2 border"
                        />
                        <div className="absolute inset-y-0 right-0 flex items-center pr-3">
                            <span className="text-gray-500 sm:text-sm">{t('currency')}</span>
                        </div>
                    </div>
                </div>

                <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">{t('priceBLabel')}</label>
                    <div className="relative rounded-md shadow-sm">
                        <input
                            type="number"
                            name="priceB"
                            step="0.01"
                            value={config.priceB}
                            onChange={handleChange}
                            className="block w-full rounded-md border-gray-300 pl-3 pr-12 focus:border-blue-500 focus:ring-blue-500 sm:text-sm py-2 border"
                        />
                        <div className="absolute inset-y-0 right-0 flex items-center pr-3">
                            <span className="text-gray-500 sm:text-sm">{t('currency')}</span>
                        </div>
                    </div>
                </div>

                <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">{t('priceCLabel')}</label>
                    <div className="relative rounded-md shadow-sm">
                        <input
                            type="number"
                            name="priceC"
                            step="0.01"
                            value={config.priceC}
                            onChange={handleChange}
                            className="block w-full rounded-md border-gray-300 pl-3 pr-12 focus:border-blue-500 focus:ring-blue-500 sm:text-sm py-2 border"
                        />
                        <div className="absolute inset-y-0 right-0 flex items-center pr-3">
                            <span className="text-gray-500 sm:text-sm">{t('currency')}</span>
                        </div>
                    </div>
                </div>

                <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">{t('meterRentalLabel')}</label>
                    <div className="relative rounded-md shadow-sm">
                        <input
                            type="number"
                            name="meterRentalFee"
                            step="0.01"
                            value={config.meterRentalFee}
                            onChange={handleChange}
                            className="block w-full rounded-md border-gray-300 pl-3 pr-12 focus:border-blue-500 focus:ring-blue-500 sm:text-sm py-2 border"
                        />
                        <div className="absolute inset-y-0 right-0 flex items-center pr-3">
                            <span className="text-gray-500 sm:text-sm">{t('currency')}</span>
                        </div>
                    </div>
                </div>

                <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">{t('processingFeeLabel')}</label>
                    <div className="relative rounded-md shadow-sm">
                        <input
                            type="number"
                            name="processingFee"
                            step="0.01"
                            value={config.processingFee}
                            onChange={handleChange}
                            className="block w-full rounded-md border-gray-300 pl-3 pr-12 focus:border-blue-500 focus:ring-blue-500 sm:text-sm py-2 border"
                        />
                        <div className="absolute inset-y-0 right-0 flex items-center pr-3">
                            <span className="text-gray-500 sm:text-sm">{t('currency')}</span>
                        </div>
                    </div>
                </div>

                <div className="md:col-span-3">
                    <label className="block text-sm font-medium text-gray-700 mb-1">{t('ibanLabel')}</label>
                    <div className="relative rounded-md shadow-sm">
                        <input
                            type="text"
                            name="iban"
                            value={config.iban}
                            onChange={handleChange}
                            className={`block w-full rounded-md pl-3 pr-3 focus:ring-blue-500 sm:text-sm py-2 border ${config.iban && !isValidIBAN(config.iban)
                                ? 'border-red-300 text-red-900 focus:border-red-500'
                                : 'border-gray-300 focus:border-blue-500'
                                }`}
                            placeholder="CH..."
                        />
                    </div>
                    {config.iban && !isValidIBAN(config.iban) && (
                        <p className="mt-1 text-sm text-red-600">
                            {t('invalidIban')}
                        </p>
                    )}
                </div>

                <div className="md:col-span-3">
                    <label className="block text-sm font-medium text-gray-700 mb-1">{t('paymentAddressLabel')}</label>
                    <textarea
                        name="paymentAddress"
                        value={config.paymentAddress}
                        onChange={handleChange}
                        className="block w-full rounded-md border-gray-300 focus:border-blue-500 focus:ring-blue-500 sm:text-sm py-2 border"
                        rows="3"
                        placeholder="Name, Straße, PLZ Ort"
                    />
                </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">{t('productionMeterLabel')}</label>
                    <select
                        name="productionMeter"
                        value={config.productionMeter}
                        onChange={handleChange}
                        className="block w-full rounded-md border-gray-300 focus:border-blue-500 focus:ring-blue-500 sm:text-sm py-2 border"
                    >
                        <option value="">{t('selectMeter')}</option>
                        {availableMeters.map(m => (
                            <option key={m} value={m}>{formatMeterLabel(m)}</option>
                        ))}
                    </select>
                </div>

                <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">{t('ownerMeterLabel')}</label>
                    <select
                        name="ownerMeter"
                        value={config.ownerMeter}
                        onChange={handleChange}
                        className="block w-full rounded-md border-gray-300 focus:border-blue-500 focus:ring-blue-500 sm:text-sm py-2 border"
                    >
                        <option value="">{t('selectMeter')}</option>
                        {availableMeters.map(m => (
                            <option key={m} value={m}>{formatMeterLabel(m)}</option>
                        ))}
                    </select>
                </div>

                <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">{t('neighborMeterLabel')}</label>
                    <select
                        name="neighborMeter"
                        value={config.neighborMeter}
                        onChange={handleChange}
                        className="block w-full rounded-md border-gray-300 focus:border-blue-500 focus:ring-blue-500 sm:text-sm py-2 border"
                    >
                        <option value="">{t('selectMeter')}</option>
                        {availableMeters.map(m => (
                            <option key={m} value={m}>{formatMeterLabel(m)}</option>
                        ))}
                    </select>
                </div>
            </div>
        </div>
    );
};
