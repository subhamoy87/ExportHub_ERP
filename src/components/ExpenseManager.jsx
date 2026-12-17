import React, { useState } from 'react';
import { 
  Receipt, Landmark, Coins, CreditCard, Plus, Search, 
  Download, Edit2, Trash2, Calendar, FileText, CheckCircle,
  Clock, ArrowDownRight
} from 'lucide-react';

export default function ExpenseManager({
  expenses,
  onNew,
  onEdit,
  onDelete
}) {
  const [searchTerm, setSearchTerm] = useState('');
  const [showExportDropdown, setShowExportDropdown] = useState(false);

  const handleExport = (format) => {
    const headers = ['Voucher No', 'Title', 'Vendor/Recipient', 'Category', 'Mode', 'Amount', 'Date', 'Status'];
    const rows = expenses.map(e => [
      e.voucherNo || '',
      e.title || '',
      e.vendor || '',
      e.category || '',
      e.mode || '',
      e.amount || 0,
      e.date || '',
      e.status || 'Pending'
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
                  <x:Name>Expenses</x:Name>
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
      fileName = `Expenses_Export.xls`;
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
      fileName = `Expenses_Export.csv`;
    }
    
    const blob = new Blob(['\uFEFF' + fileContent], { type: mimeType });
    const link = document.createElement('a');
    link.href = URL.createObjectURL(blob);
    link.download = fileName;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  // Filter expenses based on search term
  const filteredExpenses = expenses.filter(e => {
    const searchLower = searchTerm.toLowerCase();
    return (
      (e.title || '').toLowerCase().includes(searchLower) ||
      (e.vendor || '').toLowerCase().includes(searchLower) ||
      (e.voucherNo || '').toLowerCase().includes(searchLower) ||
      (e.category || '').toLowerCase().includes(searchLower) ||
      (e.mode || '').toLowerCase().includes(searchLower)
    );
  });

  // Calculate statistics
  const totalAmount = expenses.reduce((sum, e) => sum + (e.amount || 0), 0);
  const approvedAmount = expenses.filter(e => e.status === 'Approved').reduce((sum, e) => sum + (e.amount || 0), 0);
  const pendingAmount = expenses.filter(e => e.status === 'Pending').reduce((sum, e) => sum + (e.amount || 0), 0);
  const vouchersCount = expenses.length;

  // Compute category totals
  const categoriesList = ['Rent', 'Utilities', 'Travel', 'Office', 'Logistics', 'Marketing', 'Others'];
  
  const categoryTotals = categoriesList.reduce((acc, cat) => {
    const sum = expenses.filter(e => e.category === cat).reduce((s, e) => s + e.amount, 0);
    acc[cat] = sum;
    return acc;
  }, {});

  const categoryColors = {
    Rent: '#8b5cf6',      // Purple
    Utilities: '#3b82f6', // Blue
    Travel: '#f59e0b',    // Orange/Amber
    Office: '#f43f5e',    // Rose
    Logistics: '#0d9488', // Teal
    Marketing: '#0ea5e9', // Cyan/Light Blue
    Others: '#64748b'     // Slate
  };

  // Format currency helper
  const formatCurrency = (amount) => {
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: 'USD',
      minimumFractionDigits: 2
    }).format(amount);
  };

  // Format date helper (e.g. 16 Jun 2026)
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

  // Payment mode icon resolver
  const getModeIcon = (mode) => {
    switch (mode) {
      case 'Cash':
        return <Coins className="h-3.5 w-3.5 text-slate-500" />;
      case 'Card':
        return <CreditCard className="h-3.5 w-3.5 text-slate-500" />;
      default: // Bank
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
      const endAngle = (accumulatedPercent * 360) / 100;
      
      // Donut segment stroke calculations
      const radius = 50;
      const strokeWidth = 14;
      const circumference = 2 * Math.PI * radius;
      const strokeDashoffset = circumference - (percentage * circumference) / 100;
      const strokeRotation = (startAngle - 90); // Rotate to start from top center
      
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
          <div className="h-10 w-10 bg-emerald-50 text-emerald-700 rounded-xl flex items-center justify-center">
            <Receipt className="h-5.5 w-5.5" />
          </div>
          <div>
            <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-slate-800">Expenses</h1>
            <p className="text-xs sm:text-sm text-slate-500 mt-0.5">Track business expenses, vouchers and payment modes.</p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <div className="relative">
            <button 
              type="button"
              onClick={() => setShowExportDropdown(!showExportDropdown)}
              className="inline-flex items-center gap-1 bg-white hover:bg-slate-50 text-slate-700 font-semibold text-xs px-3.5 py-2.5 rounded-lg border border-slate-200 shadow-3xs transition-colors cursor-pointer"
            >
              <Download className="h-3.5 w-3.5" />
              Export <span className="text-[10px] text-slate-400">⋎</span>
            </button>
            {showExportDropdown && (
              <div className="absolute right-0 mt-1.5 w-40 bg-white dark:bg-slate-900 border border-slate-200 dark:border-[#0c4a35] rounded-lg shadow-lg z-50 py-1 text-left text-xs">
                <button
                  type="button"
                  onClick={() => {
                    handleExport('excel');
                    setShowExportDropdown(false);
                  }}
                  className="w-full text-left px-3 py-2 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-[#072a1e] font-medium cursor-pointer"
                >
                  Export to Excel
                </button>
                <button
                  type="button"
                  onClick={() => {
                    handleExport('csv');
                    setShowExportDropdown(false);
                  }}
                  className="w-full text-left px-3 py-2 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-[#072a1e] font-medium border-t border-slate-100 dark:border-slate-800 cursor-pointer"
                >
                  Export to CSV
                </button>
              </div>
            )}
          </div>
          
          <button
            onClick={onNew}
            className="inline-flex items-center gap-1.5 bg-[#062e20] hover:bg-[#0f513b] text-white font-semibold text-xs px-4 py-2.5 rounded-lg shadow-sm transition-colors cursor-pointer"
          >
            <Plus className="h-4 w-4" />
            New Expense
          </button>
        </div>
      </div>

      {/* Row 1: Top Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
        
        {/* Total Expenses */}
        <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-2xs flex justify-between items-center">
          <div className="space-y-1">
            <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Total Expenses</p>
            <p className="text-2xl font-bold text-slate-800">{formatCurrency(totalAmount)}</p>
          </div>
          <div className="h-11 w-11 bg-rose-50 rounded-xl flex items-center justify-center text-rose-600">
            <Receipt className="h-5.5 w-5.5" />
          </div>
        </div>

        {/* Approved */}
        <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-2xs flex justify-between items-center">
          <div className="space-y-1">
            <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Approved</p>
            <p className="text-2xl font-bold text-slate-800">{formatCurrency(approvedAmount)}</p>
          </div>
          <div className="h-11 w-11 bg-emerald-50 rounded-xl flex items-center justify-center text-emerald-600">
            <CheckCircle className="h-5.5 w-5.5" />
          </div>
        </div>

        {/* Pending */}
        <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-2xs flex justify-between items-center">
          <div className="space-y-1">
            <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Pending</p>
            <p className="text-2xl font-bold text-slate-800">{formatCurrency(pendingAmount)}</p>
          </div>
          <div className="h-11 w-11 bg-orange-50 rounded-xl flex items-center justify-center text-orange-550">
            <Clock className="h-5.5 w-5.5" />
          </div>
        </div>

        {/* Vouchers */}
        <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-2xs flex justify-between items-center">
          <div className="space-y-1">
            <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Vouchers</p>
            <p className="text-2xl font-bold text-slate-800">{vouchersCount}</p>
          </div>
          <div className="h-11 w-11 bg-sky-50 rounded-xl flex items-center justify-center text-sky-500">
            <FileText className="h-5.5 w-5.5" />
          </div>
        </div>

      </div>

      {/* Split Layout: Records (Left 2 cols) & Donut Chart (Right 1 col) */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-start">
        
        {/* Left Column: Expense Records */}
        <div className="lg:col-span-2 bg-white border border-slate-200 rounded-xl shadow-2xs overflow-hidden flex flex-col justify-between">
          <div>
            {/* Header Title */}
            <div className="p-4 border-b border-slate-100 flex items-center justify-between bg-slate-50/50">
              <h3 className="text-xs font-bold text-slate-700 uppercase tracking-wider">Expense Records</h3>
            </div>

            {/* Search */}
            <div className="p-4 border-b border-slate-100">
              <div className="relative max-w-sm">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400 pointer-events-none" />
                <input
                  type="text"
                  placeholder="Search expenses..."
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  className="w-full pl-9 pr-4 py-2 bg-white border border-slate-200 rounded-lg text-xs focus:outline-none focus:ring-1 focus:ring-emerald-700 text-slate-700 placeholder-slate-400"
                />
              </div>
            </div>

            {/* Data Table */}
            <div className="overflow-x-auto">
              {filteredExpenses.length === 0 ? (
                <div className="p-12 text-center text-slate-400 space-y-2">
                  <Receipt className="h-8 w-8 mx-auto text-slate-300" />
                  <p className="text-xs font-medium">No expense records match your search criteria.</p>
                </div>
              ) : (
                <table className="w-full text-left text-xs border-collapse">
                  <thead>
                    <tr className="bg-slate-50 text-slate-400 font-bold border-b border-slate-150 uppercase tracking-wider">
                      <th className="py-3 px-5">Voucher</th>
                      <th className="py-3 px-5">Title</th>
                      <th className="py-3 px-5">Category</th>
                      <th className="py-3 px-5">Mode</th>
                      <th className="py-3 px-5">Amount</th>
                      <th className="py-3 px-5">Status</th>
                      <th className="py-3 px-5 text-right"></th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {filteredExpenses.map((e) => {
                      const isPending = e.status === 'Pending';
                      
                      return (
                        <tr key={e.voucherNo} className="hover:bg-slate-50/50 transition-colors">
                          {/* Voucher with Circular Icon */}
                          <td className="py-4.5 px-5">
                            <div className="flex items-center gap-3">
                              <div className="h-8 w-8 rounded-full bg-rose-50 text-rose-600 flex items-center justify-center shrink-0 border border-rose-100">
                                <Receipt className="h-3.5 w-3.5" />
                              </div>
                              <div className="flex flex-col">
                                <span className="font-bold text-slate-800 font-mono">{e.voucherNo}</span>
                                <span className="text-[9px] text-slate-400 font-semibold mt-0.5">{formatDate(e.date)}</span>
                              </div>
                            </div>
                          </td>

                          {/* Title and Paid To */}
                          <td className="py-4.5 px-5">
                            <div className="flex flex-col">
                              <span className="font-bold text-slate-800 text-sm leading-tight">{e.title}</span>
                              <span className="text-[10px] text-slate-405 mt-1">To: {e.vendor}</span>
                            </div>
                          </td>

                          {/* Category Badge */}
                          <td className="py-4.5 px-5">
                            <span className="inline-flex items-center px-2 py-0.5 rounded border text-[10px] font-bold text-slate-600 bg-slate-50 border-slate-200">
                              {e.category}
                            </span>
                          </td>

                          {/* Payment Mode Icon + Text */}
                          <td className="py-4.5 px-5">
                            <div className="flex items-center gap-1.5 font-semibold text-slate-600">
                              {getModeIcon(e.mode)}
                              <span>{e.mode}</span>
                            </div>
                          </td>

                          {/* Amount (Negative red) */}
                          <td className="py-4.5 px-5">
                            <span className="font-mono font-bold text-rose-600 text-sm">
                              -{formatCurrency(e.amount)}
                            </span>
                          </td>

                          {/* Approval Status */}
                          <td className="py-4.5 px-5">
                            <span className={`inline-flex items-center px-2.5 py-0.5 rounded text-[10px] font-bold border ${
                              isPending 
                                ? 'text-orange-700 bg-orange-50 border-orange-200' 
                                : 'text-emerald-700 bg-emerald-50 border-emerald-200'
                            }`}>
                              <span className={`w-1.5 h-1.5 rounded-full bg-current mr-1 ${isPending ? 'bg-orange-500' : 'bg-emerald-500'}`}></span>
                              {e.status}
                            </span>
                          </td>

                          {/* Actions */}
                          <td className="py-4.5 px-5 text-right">
                            <div className="inline-flex items-center gap-1">
                              <button
                                onClick={() => onEdit(e)}
                                className="p-1.5 hover:bg-amber-50 hover:text-amber-700 text-slate-400 rounded-md transition-colors"
                                title="Edit Expense"
                              >
                                <Edit2 className="h-4 w-4" />
                              </button>
                              <button
                                onClick={() => onDelete(e.voucherNo)}
                                className="p-1.5 hover:bg-rose-50 hover:text-rose-700 text-slate-400 rounded-md transition-colors"
                                title="Delete Expense"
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

          {/* Footer info counts */}
          <div className="px-5 py-3 border-t border-slate-100 flex items-center justify-between text-[10px] text-slate-400 font-bold uppercase shrink-0">
            <span>Showing {filteredExpenses.length} of {expenses.length} records</span>
            <span>Last updated: {new Date().toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit', hour12: false })}</span>
          </div>

        </div>

        {/* Right Column: Donut Chart Category Breakdown */}
        <div className="bg-white border border-slate-200 rounded-xl shadow-2xs p-5 space-y-6">
          <h3 className="text-xs font-bold text-slate-700 uppercase tracking-wider border-b border-slate-100 pb-2 flex items-center gap-1.5">
            <ArrowDownRight className="h-4 w-4 text-emerald-600 shrink-0" /> By Category
          </h3>

          {/* Visual Donut Chart */}
          <div className="flex items-center justify-center py-4 relative">
            {totalCatSum > 0 ? (
              <svg width="150" height="150" viewBox="0 0 120 120" className="transform -rotate-90">
                {/* Background Track circle */}
                <circle
                  cx="60"
                  cy="60"
                  r="50"
                  fill="transparent"
                  stroke="#f1f5f9"
                  strokeWidth="14"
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
              <div className="h-32 w-32 rounded-full border-8 border-slate-100 flex items-center justify-center text-slate-350 text-xs font-semibold">
                No Data
              </div>
            )}
            
            {/* Center label total */}
            <div className="absolute flex flex-col items-center justify-center">
              <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Total</span>
              <span className="text-sm font-bold text-slate-800 font-mono leading-none mt-1">
                {formatCurrency(totalCatSum).split('.')[0]}
              </span>
            </div>
          </div>

          {/* Categories Listing with percentages */}
          <div className="space-y-3.5 text-xs">
            {categoriesList.map(cat => {
              const value = categoryTotals[cat] || 0;
              const percent = totalCatSum > 0 ? (value / totalCatSum) * 100 : 0;
              const color = categoryColors[cat] || '#cbd5e1';
              
              return (
                <div key={cat} className="flex items-center justify-between text-slate-650 font-semibold">
                  <div className="flex items-center gap-2">
                    <span 
                      style={{ backgroundColor: color }}
                      className="h-2.5 w-2.5 rounded-full shrink-0" 
                    />
                    <span>{cat}</span>
                  </div>
                  <div className="flex items-center gap-3">
                    <span className="font-mono text-slate-800">{formatCurrency(value)}</span>
                    <span className="text-[10px] text-slate-400 font-medium w-8 text-right">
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
