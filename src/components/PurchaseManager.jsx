import React, { useState } from 'react';
import {
  ShoppingBag, CheckCircle, Clock, FileText, Search, Plus,
  Download, Edit2, Trash2, Calendar, Paperclip, CreditCard,
  Coins, Landmark, AlertCircle, ArrowDownRight
} from 'lucide-react';

export default function PurchaseManager({
  purchases = [],
  onNew,
  onEdit,
  onDelete
}) {
  const [searchTerm, setSearchTerm] = useState('');
  const [showExportDropdown, setShowExportDropdown] = useState(false);

  // Export to Excel / CSV
  const handleExport = (format) => {
    const headers = ['Purchase Code', 'Date', 'Supplier', 'Category', 'Mode', 'Amount', 'Status', 'Remarks', 'Has Bill'];
    const rows = purchases.map(p => [
      p.purchaseCode || '',
      p.date || '',
      p.supplier || '',
      p.category || '',
      p.paymentMode || '',
      p.amount || 0,
      p.status || 'Paid',
      p.remarks || '',
      p.billAttachment ? 'Yes' : 'No'
    ]);

    let fileContent;
    let fileName;
    let mimeType;

    if (format === 'excel') {
      fileContent = `
        <html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:x="urn:schemas-microsoft-com:office:excel" xmlns="http://www.w3.org/TR/REC-html40">
        <head>
          <!--[if gte mso 9]>
          <xml>
            <x:ExcelWorkbook>
              <x:ExcelWorksheets>
                <x:ExcelWorksheet>
                  <x:Name>Purchases</x:Name>
                  <x:WorksheetOptions>
                    <x:DisplayGridlines/>
                  </x:WorksheetOptions>
                </x:ExcelWorksheet>
              </x:ExcelWorksheets>
            </x:ExcelWorkbook>
          </xml>
          <![endif]-->
          <meta http-equiv="content-type" content="application/vnd.ms-excel; charset=UTF-8"/>
          <style>
            table { border-collapse: collapse; }
            th { background-color: #f1f5f9; font-weight: bold; border: 1px solid #cbd5e1; padding: 6px; text-align: left; }
            td { border: 1px solid #cbd5e1; padding: 6px; text-align: left; }
          </style>
        </head>
        <body>
          <table>
            <thead>
              <tr>
                ${headers.map(h => `<th>${h}</th>`).join('')}
              </tr>
            </thead>
            <tbody>
              ${rows.map(row => `
                <tr>
                  ${row.map(val => `<td>${val === null || val === undefined ? '' : String(val).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')}</td>`).join('')}
                </tr>
              `).join('')}
            </tbody>
          </table>
        </body>
        </html>
      `;
      mimeType = 'application/vnd.ms-excel;charset=utf-8;';
      fileName = `Purchases_Export.xls`;
    } else {
      fileContent = [
        headers.join(','),
        ...rows.map(row =>
          row.map(val => {
            const strVal = val === null || val === undefined ? '' : String(val);
            if (strVal.includes(',') || strVal.includes('"') || strVal.includes('\n') || strVal.includes('\r')) {
              return `"${strVal.replace(/"/g, '""')}"`;
            }
            return strVal;
          }).join(',')
        )
      ].join('\r\n');
      mimeType = 'text/csv;charset=utf-8;';
      fileName = `Purchases_Export.csv`;
    }

    const blob = new Blob(['\uFEFF' + fileContent], { type: mimeType });
    const link = document.createElement('a');
    link.href = URL.createObjectURL(blob);
    link.download = fileName;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  // Filter purchases based on search term
  const filteredPurchases = purchases.filter(p => {
    const searchLower = searchTerm.toLowerCase();
    const matchesItems = p.items?.some(item =>
      (item.name || '').toLowerCase().includes(searchLower)
    ) || false;

    return (
      (p.supplier || '').toLowerCase().includes(searchLower) ||
      (p.purchaseCode || '').toLowerCase().includes(searchLower) ||
      (p.category || '').toLowerCase().includes(searchLower) ||
      (p.paymentMode || '').toLowerCase().includes(searchLower) ||
      (p.status || '').toLowerCase().includes(searchLower) ||
      matchesItems
    );
  });

  // Calculate statistics
  const totalAmount = purchases.reduce((sum, p) => sum + (p.amount || 0), 0);
  const paidAmount = purchases.filter(p => p.status === 'Paid').reduce((sum, p) => sum + (p.amount || 0), 0);
  const pendingAmount = purchases.filter(p => p.status !== 'Paid').reduce((sum, p) => sum + (p.amount || 0), 0);
  const transactionCount = purchases.length;

  // Compute category totals
  const categoriesList = ['Inventory', 'Raw Materials', 'Equipment', 'Software', 'Services', 'Office Supplies', 'Packaging Materials', 'Others'];

  const categoryTotals = categoriesList.reduce((acc, cat) => {
    const sum = purchases.filter(p => p.category === cat).reduce((s, p) => s + (p.amount || 0), 0);
    acc[cat] = sum;
    return acc;
  }, {});

  const categoryColors = {
    'Inventory': '#059669',          // Emerald
    'Raw Materials': '#0ea5e9',      // Cyan
    'Equipment': '#8b5cf6',          // Purple
    'Software': '#3b82f6',           // Blue
    'Services': '#f59e0b',           // Amber/Orange
    'Office Supplies': '#f43f5e',     // Rose
    'Packaging Materials': '#14b8a6', // Teal
    'Others': '#64748b'              // Slate
  };

  // Format currency helper (INR)
  const formatCurrency = (amount) => {
    return new Intl.NumberFormat('en-IN', {
      style: 'currency',
      currency: 'INR',
      minimumFractionDigits: 2
    }).format(amount);
  };

  // Format date helper
  const formatDate = (dateStr) => {
    if (!dateStr) return '—';
    const d = new Date(dateStr);
    if (isNaN(d.getTime())) return dateStr;

    const day = d.getDate();
    const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    const month = months[d.getMonth()];
    const year = d.getFullYear();

    return `${day} ${month} ${year}`;
  };

  // Payment mode helper
  const getModeIcon = (mode) => {
    switch (mode) {
      case 'Cash':
        return <Coins className="h-3.5 w-3.5 text-slate-500" />;
      case 'Card':
        return <CreditCard className="h-3.5 w-3.5 text-slate-500" />;
      default: // Bank or Credit
        return <Landmark className="h-3.5 w-3.5 text-slate-500" />;
    }
  };

  // SVG Donut Chart Calculation
  const totalCatSum = Object.values(categoryTotals).reduce((sum, v) => sum + v, 0);
  let accumulatedPercent = 0;
  const donutSegments = Object.entries(categoryTotals)
    .filter(([_, val]) => val > 0)
    .map(([cat, val]) => {
      const percentage = totalCatSum > 0 ? (val / totalCatSum) * 100 : 0;
      const startAngle = (accumulatedPercent * 360) / 100;
      accumulatedPercent += percentage;

      const radius = 50;
      const circumference = 2 * Math.PI * radius;
      const strokeDashoffset = circumference - (percentage * circumference) / 100;
      const strokeRotation = (startAngle - 90);

      return {
        category: cat,
        value: val,
        color: categoryColors[cat] || '#cbd5e1',
        strokeDasharray: circumference,
        strokeDashoffset,
        strokeRotation
      };
    });

  return (
    <div className="space-y-6 animate-fade-in">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="h-10 w-10 bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-450 rounded-xl flex items-center justify-center">
            <ShoppingBag className="h-5.5 w-5.5" />
          </div>
          <div>
            <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-slate-800 dark:text-slate-100">Purchases</h1>
            <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-0.5">Manage inventory acquisitions, vendor invoices, and reference bills.</p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <div className="relative">
            <button
              type="button"
              onClick={() => setShowExportDropdown(!showExportDropdown)}
              className="inline-flex items-center gap-1 bg-white dark:bg-slate-800 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700 text-slate-700 font-semibold text-xs px-3.5 py-2.5 rounded-lg border border-slate-200 dark:border-slate-700 shadow-3xs transition-colors cursor-pointer"
            >
              <Download className="h-3.5 w-3.5" />
              Export <span className="text-[10px] text-slate-400">⋎</span>
            </button>
            {showExportDropdown && (
              <div className="absolute right-0 mt-1.5 w-40 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg shadow-lg z-50 py-1 text-left text-xs">
                <button
                  type="button"
                  onClick={() => {
                    handleExport('excel');
                    setShowExportDropdown(false);
                  }}
                  className="w-full text-left px-3 py-2 text-slate-700 dark:text-slate-250 hover:bg-slate-50 dark:hover:bg-slate-850 font-medium cursor-pointer"
                >
                  Export to Excel
                </button>
                <button
                  type="button"
                  onClick={() => {
                    handleExport('csv');
                    setShowExportDropdown(false);
                  }}
                  className="w-full text-left px-3 py-2 text-slate-700 dark:text-slate-250 hover:bg-slate-50 dark:hover:bg-slate-850 font-medium border-t border-slate-100 dark:border-slate-800 cursor-pointer"
                >
                  Export to CSV
                </button>
              </div>
            )}
          </div>

          <button
            onClick={onNew}
            className="inline-flex items-center gap-1.5 bg-[#062e20] hover:bg-[#0f513b] dark:bg-emerald-600 dark:hover:bg-emerald-700 text-white font-semibold text-xs px-4 py-2.5 rounded-lg shadow-sm transition-colors cursor-pointer"
          >
            <Plus className="h-4 w-4" />
            New Purchase
          </button>
        </div>
      </div>

      {/* Row 1: Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
        {/* Total Purchases */}
        <div className="bg-white dark:bg-slate-900 p-5 rounded-xl border border-slate-200 dark:border-slate-800 shadow-2xs flex justify-between items-center">
          <div className="space-y-1">
            <p className="text-[10px] font-bold text-slate-400 dark:text-slate-500 uppercase tracking-wider">Total Purchases</p>
            <p className="text-2xl font-bold text-slate-800 dark:text-slate-100">{formatCurrency(totalAmount)}</p>
          </div>
          <div className="h-11 w-11 bg-rose-50 dark:bg-rose-950/20 rounded-xl flex items-center justify-center text-rose-600 dark:text-rose-400">
            <ShoppingBag className="h-5.5 w-5.5" />
          </div>
        </div>

        {/* Paid Purchases */}
        <div className="bg-white dark:bg-slate-900 p-5 rounded-xl border border-slate-200 dark:border-slate-800 shadow-2xs flex justify-between items-center">
          <div className="space-y-1">
            <p className="text-[10px] font-bold text-slate-400 dark:text-slate-500 uppercase tracking-wider">Paid Amount</p>
            <p className="text-2xl font-bold text-slate-800 dark:text-slate-100">{formatCurrency(paidAmount)}</p>
          </div>
          <div className="h-11 w-11 bg-emerald-50 dark:bg-emerald-950/20 rounded-xl flex items-center justify-center text-emerald-600 dark:text-emerald-450">
            <CheckCircle className="h-5.5 w-5.5" />
          </div>
        </div>

        {/* Pending Amount */}
        <div className="bg-white dark:bg-slate-900 p-5 rounded-xl border border-slate-200 dark:border-slate-800 shadow-2xs flex justify-between items-center">
          <div className="space-y-1">
            <p className="text-[10px] font-bold text-slate-400 dark:text-slate-500 uppercase tracking-wider">Pending Amount</p>
            <p className="text-2xl font-bold text-slate-800 dark:text-slate-100">{formatCurrency(pendingAmount)}</p>
          </div>
          <div className="h-11 w-11 bg-orange-50 dark:bg-orange-950/20 rounded-xl flex items-center justify-center text-orange-600 dark:text-orange-450">
            <Clock className="h-5.5 w-5.5" />
          </div>
        </div>

        {/* Vouchers/Transactions */}
        <div className="bg-white dark:bg-slate-900 p-5 rounded-xl border border-slate-200 dark:border-slate-800 shadow-2xs flex justify-between items-center">
          <div className="space-y-1">
            <p className="text-[10px] font-bold text-slate-400 dark:text-slate-500 uppercase tracking-wider">Transactions</p>
            <p className="text-2xl font-bold text-slate-800 dark:text-slate-100">{transactionCount}</p>
          </div>
          <div className="h-11 w-11 bg-sky-50 dark:bg-sky-950/20 rounded-xl flex items-center justify-center text-sky-500 dark:text-sky-400">
            <FileText className="h-5.5 w-5.5" />
          </div>
        </div>
      </div>

      {/* Split Layout: Records & Donut Chart */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-start">
        {/* Left Column: Purchase Records */}
        <div className="lg:col-span-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl shadow-2xs overflow-hidden flex flex-col justify-between">
          <div>
            <div className="p-4 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between bg-slate-50/50 dark:bg-slate-900/60">
              <h3 className="text-xs font-bold text-slate-700 dark:text-slate-350 uppercase tracking-wider">Purchase Records</h3>
            </div>

            {/* Search Filter */}
            <div className="p-4 border-b border-slate-100 dark:border-slate-800">
              <div className="relative max-w-sm">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400 pointer-events-none" />
                <input
                  type="text"
                  placeholder="Search purchases, suppliers, items..."
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  className="w-full pl-9 pr-4 py-2 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-xs focus:outline-none focus:ring-1 focus:ring-emerald-700 text-slate-700 dark:text-slate-200 placeholder-slate-400"
                />
              </div>
            </div>

            {/* Table */}
            <div className="overflow-x-auto">
              {filteredPurchases.length === 0 ? (
                <div className="p-12 text-center text-slate-400 space-y-2">
                  <ShoppingBag className="h-8 w-8 mx-auto text-slate-350 dark:text-slate-700" />
                  <p className="text-xs font-medium">No purchase records found.</p>
                </div>
              ) : (
                <table className="w-full text-left text-xs border-collapse">
                  <thead>
                    <tr className="bg-slate-50 dark:bg-slate-900/40 text-slate-400 dark:text-slate-500 font-bold border-b border-slate-150 dark:border-slate-800 uppercase tracking-wider">
                      <th className="py-3 px-5">Purchase Code</th>
                      <th className="py-3 px-5">Supplier</th>
                      <th className="py-3 px-5">Category</th>
                      <th className="py-3 px-5">Mode</th>
                      <th className="py-3 px-5">Amount</th>
                      <th className="py-3 px-5">Status</th>
                      <th className="py-3 px-5">Reference Bill</th>
                      <th className="py-3 px-5 text-right"></th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
                    {filteredPurchases.map((p) => {
                      const isPaid = p.status === 'Paid';
                      const isPending = p.status === 'Pending';

                      return (
                        <tr key={p.id} className="hover:bg-slate-50/50 dark:hover:bg-slate-850/40 transition-colors">
                          {/* Code and Date */}
                          <td className="py-4.5 px-5">
                            <div className="flex items-center gap-3">
                              <div className="h-8 w-8 rounded-full bg-emerald-50 dark:bg-emerald-950/20 text-emerald-600 dark:text-emerald-450 flex items-center justify-center shrink-0 border border-emerald-100 dark:border-emerald-900/30">
                                <ShoppingBag className="h-3.5 w-3.5" />
                              </div>
                              <div className="flex flex-col">
                                <span className="font-bold text-slate-800 dark:text-slate-200 font-mono text-xs">{p.purchaseCode}</span>
                                <span className="text-[9px] text-slate-400 dark:text-slate-500 font-semibold mt-0.5">{formatDate(p.date)}</span>
                              </div>
                            </div>
                          </td>

                          {/* Supplier */}
                          <td className="py-4.5 px-5">
                            <div className="flex flex-col">
                              <span className="font-bold text-slate-800 dark:text-slate-200 text-sm leading-tight">{p.supplier}</span>
                              {p.items && p.items.length > 0 && (
                                <span className="text-[9px] text-slate-450 dark:text-slate-500 mt-1 font-semibold">
                                  Items: {p.items.map(i => {
                                    if (i.rawMaterialCode && i.baseUnit) {
                                      const baseAmt = i.baseQty ?? (Number(i.qty || 0) * Number(i.conversionFactor || 1));
                                      return `${i.name} (${i.qty} ${i.purchaseUnit || 'ROLL'} → +${baseAmt} ${i.baseUnit})`;
                                    }
                                    return `${i.name} (x${i.qty})`;
                                  }).join(', ')}
                                </span>
                              )}
                            </div>
                          </td>

                          {/* Category & Stock Status */}
                          <td className="py-4.5 px-5">
                            <div className="flex flex-col items-start gap-1">
                              <span className="inline-flex items-center px-2 py-0.5 rounded border text-[10px] font-bold text-slate-600 dark:text-slate-350 bg-slate-50 dark:bg-slate-800/80 border-slate-200 dark:border-slate-700">
                                {p.category}
                              </span>
                              {p.stockStatus === 'Received' && p.items?.some(i => i.rawMaterialCode || i.productSku) && (
                                <span className="inline-flex items-center px-1.5 py-0.5 rounded text-[9px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200 dark:bg-emerald-950/30 dark:text-emerald-400 dark:border-emerald-900/40">
                                  Stock Credited
                                </span>
                              )}
                            </div>
                          </td>

                          {/* Payment Mode */}
                          <td className="py-4.5 px-5">
                            <div className="flex items-center gap-1.5 font-semibold text-slate-600 dark:text-slate-400">
                              {getModeIcon(p.paymentMode)}
                              <span>{p.paymentMode}</span>
                            </div>
                          </td>

                          {/* Amount */}
                          <td className="py-4.5 px-5">
                            <span className="font-mono font-bold text-slate-800 dark:text-slate-200 text-sm">
                              {formatCurrency(p.amount)}
                            </span>
                          </td>

                          {/* Payment Status */}
                          <td className="py-4.5 px-5">
                            <span className={`inline-flex items-center px-2.5 py-0.5 rounded text-[10px] font-bold border ${isPaid
                                ? 'text-emerald-700 bg-emerald-50 border-emerald-200 dark:text-emerald-450 dark:bg-emerald-950/20 dark:border-emerald-900/30'
                                : isPending
                                  ? 'text-rose-700 bg-rose-50 border-rose-200 dark:text-rose-450 dark:bg-rose-950/20 dark:border-rose-900/30'
                                  : 'text-orange-705 bg-orange-50 border-orange-200 dark:text-orange-450 dark:bg-orange-950/20 dark:border-orange-900/30'
                              }`}>
                              <span className={`w-1.5 h-1.5 rounded-full bg-current mr-1 ${isPaid
                                  ? 'bg-emerald-500'
                                  : isPending
                                    ? 'bg-rose-500'
                                    : 'bg-orange-500'
                                }`}></span>
                              {p.status}
                            </span>
                          </td>

                          {/* Attached Reference Bill */}
                          <td className="py-4.5 px-5">
                            {p.billAttachment ? (
                              <a
                                href={p.billAttachment.data}
                                download={p.billAttachment.name}
                                className="inline-flex items-center gap-1.5 px-2.5 py-1 bg-slate-50 dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-600 dark:text-slate-300 font-bold text-[10px] rounded-lg border border-slate-200 dark:border-slate-700 transition-colors cursor-pointer"
                                title={`Download: ${p.billAttachment.name}`}
                              >
                                <Paperclip className="h-3 w-3 text-emerald-600" />
                                <span className="max-w-[70px] truncate">{p.billAttachment.name}</span>
                              </a>
                            ) : (
                              <span className="text-[10px] text-slate-400 dark:text-slate-500 font-medium uppercase font-mono">— No File —</span>
                            )}
                          </td>

                          {/* Actions */}
                          <td className="py-4.5 px-5 text-right">
                            <div className="inline-flex items-center gap-1">
                              <button
                                onClick={() => onEdit(p)}
                                className="p-1.5 hover:bg-amber-50 dark:hover:bg-amber-955/20 hover:text-amber-700 dark:hover:text-amber-450 text-slate-400 rounded-md transition-colors"
                                title="Edit Purchase"
                              >
                                <Edit2 className="h-4 w-4" />
                              </button>
                              <button
                                onClick={() => onDelete(p.id)}
                                className="p-1.5 hover:bg-rose-50 dark:hover:bg-rose-955/20 hover:text-rose-700 dark:hover:text-rose-450 text-slate-400 rounded-md transition-colors"
                                title="Delete Purchase"
                              >
                                <Trash2 className="h-4 w-4" />
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              )}
            </div>
          </div>

          {/* Table Footer */}
          <div className="px-5 py-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between text-[10px] text-slate-400 font-bold uppercase shrink-0">
            <span>Showing {filteredPurchases.length} of {purchases.length} transactions</span>
            <span>Last updated: {new Date().toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit', hour12: false })}</span>
          </div>
        </div>

        {/* Right Column: Donut Chart Category Breakdown */}
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl shadow-2xs p-5 space-y-6">
          <h3 className="text-xs font-bold text-slate-700 dark:text-slate-350 uppercase tracking-wider border-b border-slate-100 dark:border-slate-800 pb-2 flex items-center gap-1.5">
            <ArrowDownRight className="h-4 w-4 text-emerald-600 shrink-0" /> By Category
          </h3>

          {/* Visual Donut Chart */}
          <div className="flex items-center justify-center py-4 relative">
            {totalCatSum > 0 ? (
              <svg width="150" height="150" viewBox="0 0 120 120" className="transform -rotate-90">
                {/* Background circle */}
                <circle
                  cx="60"
                  cy="60"
                  r="50"
                  fill="transparent"
                  stroke="#f1f5f9"
                  strokeWidth="14"
                  className="dark:stroke-slate-800"
                />
                {donutSegments.map((seg, idx) => (
                  <circle
                    key={idx}
                    cx="60"
                    cy="60"
                    r="50"
                    fill="transparent"
                    stroke={seg.color}
                    strokeWidth="14"
                    strokeDasharray={seg.strokeDasharray}
                    strokeDashoffset={seg.strokeDashoffset}
                    transform={`rotate(${seg.strokeRotation} 60 60)`}
                    strokeLinecap="round"
                    className="transition-all duration-500 ease-in-out"
                  />
                ))}
              </svg>
            ) : (
              <div className="h-32 w-32 rounded-full border-8 border-slate-100 dark:border-slate-800 flex items-center justify-center text-slate-350 text-xs font-semibold">
                No Data
              </div>
            )}

            {/* Center total */}
            <div className="absolute flex flex-col items-center justify-center">
              <span className="text-[10px] font-bold text-slate-400 dark:text-slate-500 uppercase tracking-wider">Total</span>
              <span className="text-sm font-bold text-slate-850 dark:text-slate-200 font-mono leading-none mt-1">
                {formatCurrency(totalCatSum).split('.')[0]}
              </span>
            </div>
          </div>

          {/* Category List */}
          <div className="space-y-3.5 text-xs">
            {categoriesList.map(cat => {
              const value = categoryTotals[cat] || 0;
              const percent = totalCatSum > 0 ? (value / totalCatSum) * 100 : 0;
              const color = categoryColors[cat] || '#cbd5e1';

              return (
                <div key={cat} className="flex items-center justify-between text-slate-650 dark:text-slate-400 font-semibold">
                  <div className="flex items-center gap-2">
                    <span
                      style={{ backgroundColor: color }}
                      className="h-2.5 w-2.5 rounded-full shrink-0"
                    />
                    <span>{cat}</span>
                  </div>
                  <div className="flex items-center gap-3">
                    <span className="font-mono text-slate-800 dark:text-slate-250">{formatCurrency(value)}</span>
                    <span className="text-[10px] text-slate-400 dark:text-slate-500 font-medium w-8 text-right">
                      {percent.toFixed(0)}%
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
