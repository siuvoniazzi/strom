import React, { useRef } from 'react';
import { useTranslation } from '../contexts/LanguageContext';
import { Download, User, Zap, Sun } from 'lucide-react';
import jsPDF from 'jspdf';
import html2canvas from 'html2canvas';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer } from 'recharts';
import { CustomBarLabel } from './CustomBarLabel';

export const NeighborBill = ({ results, config }) => {
    const { t } = useTranslation();
    const containerRef = useRef(null);

    if (!results) return null;

    const { totals } = results;
    const {
        priceA,
        priceC,
        meterRentalFee = 0,
        processingFee = 0,
        iban,
        paymentAddress
    } = config;

    const formatCurrency = (val) => `${t('currency')} ${(val || 0).toFixed(2)}`;
    const formatPriceRate = (val) => `${t('currency')} ${(val || 0).toFixed(4)}`;
    const formatEnergy = (val) => `${(val || 0).toFixed(3)} kWh`;

    const handleDownloadPdf = async () => {
        const container = containerRef.current;
        if (!container) return;

        const pages = container.querySelectorAll('.bill-page');
        const pdf = new jsPDF({
            orientation: 'portrait',
            unit: 'mm',
            format: 'a4'
        });

        for (let i = 0; i < pages.length; i++) {
            const page = pages[i];

            // If not the first page, add a new page to the PDF
            if (i > 0) {
                pdf.addPage();
            }

            const canvas = await html2canvas(page, {
                scale: 2.5, // High resolution to prevent pixelation
                logging: false,
                useCORS: true,
                backgroundColor: '#ffffff',
                windowWidth: 1200 // Force desktop width to ensure A4 layout (md: styles)
            });

            // Use JPEG with high quality
            const imgData = canvas.toDataURL('image/jpeg', 0.9);
            const imgWidth = 210; // A4 width in mm
            const imgHeight = (canvas.height * imgWidth) / canvas.width;

            pdf.addImage(imgData, 'JPEG', 0, 0, imgWidth, imgHeight);
        }

        pdf.save(`neighbor-bill-${new Date().toISOString().split('T')[0]}.pdf`);
    };

    const solarCost = totals.soldToNeighbor * priceA;
    // Calculate consistent grid usage: Total - Solar
    const consistentGridUsage = totals.neighborUsage - totals.soldToNeighbor;
    const gridCost = consistentGridUsage * priceC;
    const energyCost = solarCost + gridCost;
    const totalCost = energyCost + meterRentalFee + processingFee;

    // Savings: (Grid Price - Solar Price) * Solar Consumed
    // Be careful if Grid Price < Solar Price (unlikely but possible), savings would be negative. 
    // Usually savings implicitly means "compared to if I bought everything from grid".
    const savings = totals.soldToNeighbor * (priceC - priceA);

    const summaryData = [
        {
            name: t('totalConsumption'),
            solar: totals.soldToNeighbor,
            grid: consistentGridUsage,
            total: totals.neighborUsage
        }
    ];

    return (
        <div className="space-y-6">
            <div className="flex justify-end">
                <button
                    onClick={handleDownloadPdf}
                    className="flex items-center space-x-2 bg-blue-600 text-white px-4 py-2 rounded-lg hover:bg-blue-700 transition-colors"
                >
                    <Download className="w-4 h-4" />
                    <span>{t('downloadPdf')}</span>
                </button>
            </div>

            <div ref={containerRef} className="flex flex-col items-center space-y-8">
                {/* Page 1: Summary */}
                <div
                    className="bill-page bg-white p-4 md:p-12 shadow-lg text-gray-900 w-full md:w-[210mm] mx-auto"
                    style={{ minHeight: '297mm', boxSizing: 'border-box' }}
                >
                    {/* Header */}
                    <div className="border-b border-gray-200 pb-6 mb-8">
                        <div className="flex flex-col md:flex-row justify-between items-start gap-6">
                            <div>
                                <h1 className="text-3xl md:text-4xl font-bold text-gray-900 mb-2">{t('electricityBill')}</h1>
                                <p className="text-gray-500 text-lg">{new Date().toLocaleDateString()}</p>
                            </div>
                            <div className="text-left md:text-right w-full md:w-auto">
                                <h2 className="text-xl md:text-2xl font-semibold text-gray-800">{t('neighborBillTitle')}</h2>
                                {(iban || paymentAddress) && (
                                    <div className="mt-4 text-sm text-gray-600 bg-gray-50 p-4 rounded-lg text-left">
                                        <p className="font-semibold mb-1">{t('paymentInfo')}</p>
                                        {paymentAddress && (
                                            <div className="mb-2">
                                                <span className="text-gray-500 block text-xs uppercase">{t('recipient')}</span>
                                                <span className="whitespace-pre-wrap">{paymentAddress}</span>
                                            </div>
                                        )}
                                        {iban && (
                                            <div>
                                                <span className="text-gray-500 block text-xs uppercase">IBAN</span>
                                                <span className="font-mono">{iban}</span>
                                            </div>
                                        )}
                                    </div>
                                )}
                            </div>
                        </div>
                    </div>

                    {/* Summary Section */}
                    <div className="bg-gray-50 rounded-xl p-8 mb-10">
                        <h3 className="text-xl font-semibold mb-6 text-gray-700">{t('billSummary')}</h3>
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                            <div>
                                <p className="text-sm text-gray-500 uppercase tracking-wide mb-1">{t('totalConsumption')}</p>
                                <p className="text-3xl font-bold text-gray-900">{formatEnergy(totals.neighborUsage)}</p>
                            </div>
                            <div>
                                <p className="text-sm text-gray-500 uppercase tracking-wide mb-1">{t('totalCost')}</p>
                                <p className="text-3xl font-bold text-blue-600">{formatCurrency(totalCost)}</p>
                            </div>
                        </div>
                    </div>

                    {/* Detailed Breakdown */}
                    <div className="space-y-4 mb-12">
                        <h3 className="text-xl font-semibold text-gray-700 mb-4">{t('costBreakdown')}</h3>

                        {/* Solar Component */}
                        <div className="flex items-center justify-between p-4 border border-gray-200 rounded-lg">
                            <div className="flex items-center space-x-4">
                                <div className="p-2 bg-yellow-100 rounded-full">
                                    <Sun className="w-6 h-6 text-yellow-600" />
                                </div>
                                <div>
                                    <p className="font-medium text-gray-900">{t('solarEnergy')}</p>
                                    <p className="text-sm text-gray-500">
                                        {formatEnergy(totals.soldToNeighbor)} @ {formatPriceRate(Number(priceA))} / kWh
                                    </p>
                                </div>
                            </div>
                            <p className="font-bold text-gray-900">{formatCurrency(solarCost)}</p>
                        </div>

                        {/* Grid Component */}
                        <div className="flex items-center justify-between p-4 border border-gray-200 rounded-lg">
                            <div className="flex items-center space-x-4">
                                <div className="p-2 bg-gray-100 rounded-full">
                                    <Zap className="w-6 h-6 text-gray-600" />
                                </div>
                                <div>
                                    <p className="font-medium text-gray-900">{t('gridEnergy')}</p>
                                    <p className="text-sm text-gray-500">
                                        {formatEnergy(consistentGridUsage)} @ {formatPriceRate(Number(priceC))} / kWh
                                    </p>
                                </div>
                            </div>
                            <p className="font-bold text-gray-900">{formatCurrency(gridCost)}</p>
                        </div>

                        {/* Fees */}
                        {(meterRentalFee > 0 || processingFee > 0) && (
                            <>
                                {meterRentalFee > 0 && (
                                    <div className="flex items-center justify-between p-4 border border-gray-200 rounded-lg bg-gray-50">
                                        <div className="flex items-center space-x-4">
                                            <div>
                                                <p className="font-medium text-gray-900">{t('meterRentalLabel')}</p>
                                            </div>
                                        </div>
                                        <p className="font-bold text-gray-900">{formatCurrency(meterRentalFee)}</p>
                                    </div>
                                )}
                                {processingFee > 0 && (
                                    <div className="flex items-center justify-between p-4 border border-gray-200 rounded-lg bg-gray-50">
                                        <div className="flex items-center space-x-4">
                                            <div>
                                                <p className="font-medium text-gray-900">{t('processingFeeLabel')}</p>
                                            </div>
                                        </div>
                                        <p className="font-bold text-gray-900">{formatCurrency(processingFee)}</p>
                                    </div>
                                )}
                            </>
                        )}

                        {/* Total Line */}
                        <div className="flex items-center justify-between p-4 bg-gray-900 rounded-lg mt-4 text-white">
                            <p className="font-bold text-lg">{t('totalCost')}</p>
                            <p className="font-bold text-lg">{formatCurrency(totalCost)}</p>
                        </div>

                        {/* Savings Highlight */}
                        {savings > 0 && (
                            <div className="mt-8 p-4 bg-green-50 border border-green-200 rounded-lg text-center">
                                <p className="text-green-800 font-medium">
                                    {t('savingsMessage')} <span className="font-bold text-xl ml-2">{formatCurrency(savings)}</span>
                                </p>
                            </div>
                        )}
                    </div>

                    {/* Footer */}
                    <div className="mt-auto pt-8 border-t border-gray-200 text-center">
                        <p className="text-gray-400 text-sm">
                            {t('billFooter')}
                        </p>
                    </div>
                </div>

                {/* Page 2: Summary Chart */}
                <div
                    className="bill-page bg-white p-4 md:p-12 shadow-lg text-gray-900 w-full md:w-[210mm] mx-auto"
                    style={{ minHeight: '297mm', boxSizing: 'border-box' }}
                >
                    <div className="border-b border-gray-200 pb-6 mb-8">
                        <div className="flex justify-between items-center">
                            <h2 className="text-2xl font-bold text-gray-900">{t('consumptionOverview')}</h2>
                            <span className="text-gray-500">{t('neighborBillTitle')} - {t('page')} 2</span>
                        </div>
                    </div>

                    <div className="space-y-12">
                        {/* Chart: Total Consumption Source */}
                        <div className="h-96">
                            <h3 className="text-lg font-semibold mb-4 text-gray-700">{t('totalConsumption')}</h3>
                            <ResponsiveContainer width="100%" height="100%">
                                <BarChart data={summaryData} barSize={80}>
                                    <CartesianGrid strokeDasharray="3 3" vertical={false} />
                                    <XAxis dataKey="name" />
                                    <YAxis />
                                    <Tooltip formatter={(value) => `${(value || 0).toFixed(3)} kWh`} />
                                    <Legend />
                                    <Bar
                                        dataKey="grid"
                                        stackId="a"
                                        name={t('gridEnergy')}
                                        fill="#9ca3af"
                                        label={<CustomBarLabel customValue={consistentGridUsage} />}
                                    />
                                    <Bar
                                        dataKey="solar"
                                        stackId="a"
                                        name={t('solarEnergy')}
                                        fill="#fbbf24"
                                        label={<CustomBarLabel customValue={totals.soldToNeighbor} />}
                                    />
                                </BarChart>
                            </ResponsiveContainer>
                            <div className="text-center mt-4">
                                <p className="text-sm text-gray-500">{t('totalConsumption')}: {formatEnergy(totals.neighborUsage)}</p>
                            </div>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );
};
