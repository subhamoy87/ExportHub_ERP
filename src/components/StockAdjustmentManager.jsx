import React, { useState } from 'react';
import {
  Warehouse, ArrowUpCircle, ArrowDownCircle, AlertTriangle, Search,
  Download, Plus, Edit2, Trash2, Calendar, ClipboardList, CheckCircle, Clock
} from 'lucide-react';

export default function StockAdjustmentManager({
  adjustments = [],
  products = [],
  rawMaterials = [],
  onNew,
  onEdit,
  onDelete
}) {
  const [searchTerm, setSearchTerm] = useState('');
  const [inventoryFilter, setInventoryFilter] = useState('All');
  const [typeFilter, setTypeFilter] = useState('All');
  const [statusFilter, setStatusFilter] = useState('All');
  const [showExportDropdown, setShowExportDropdown] = useState(false);

  const handleExport = (format) => {
    const headers = [
      'Adj Code', 'Date', 'Product', 'SKU', 'Type', 'Quantity', 'Unit',
      'Prev Stock', 'New Stock', 'Reason', 'Warehouse', 'Reference', 'Status', 'Notes'
    ];
    const rows = adjustments.map(a => [
      a.adjCode || '',
      a.date || '',
      a.productName || '',
      a.productSku || '',
      a.type || '',
      a.quantity || 0,
      a.unit || 'PCS',
      a.previousStock ?? '',
      a.newStock ?? '',
      a.reason || '',
      a.warehouse || '',
      a.reference || '',
      a.status || 'Applied',
      a.notes || ''
    ]);

    let fileContent;
    let fileName;
    let mimeType;

    if (format === 'excel') {
      fileContent = `
        <html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:x="urn:schemas-microsoft-com:office:excel" xmlns="http://www.w3.org/TR/REC-html40">
        <head>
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
      fileName = 'Stock_Adjustments_Export.xls';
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
      fileName = 'Stock_Adjustments_Export.csv';
    }

    const blob = new Blob(['\uFEFF' + fileContent], { type: mimeType });
    const link = document.createElement('a');
    link.href = URL.createObjectURL(blob);
    link.download = fileName;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const filteredAdjustments = adjustments.filter(a => {
    const resolvedTarget = a.targetType || (String(a.productSku || '').startsWith('RM-') ? 'raw' : 'finished');
    const matchesInventory = inventoryFilter === 'All' || resolvedTarget === inventoryFilter;
    const matchesType = typeFilter === 'All' || a.type === typeFilter;
    const matchesStatus = statusFilter === 'All' || (a.status || 'Applied') === statusFilter;
    if (!matchesInventory || !matchesType || !matchesStatus) return false;

    const searchLower = searchTerm.toLowerCase();
    return (
      (a.adjCode || '').toLowerCase().includes(searchLower) ||
      (a.productName || '').toLowerCase().includes(searchLower) ||
      (a.productSku || '').toLowerCase().includes(searchLower) ||
      (a.reason || '').toLowerCase().includes(searchLower) ||
      (a.warehouse || '').toLowerCase().includes(searchLower) ||
      (a.reference || '').toLowerCase().includes(searchLower)
    );
  });

  // Statistics
  const totalCount = adjustments.length;
  const unitsAdded = adjustments
    .filter(a => a.status !== 'Draft' && a.type === 'Addition')
    .reduce((sum, a) => sum + (Number(a.quantity) || 0), 0);
  const unitsReduced = adjustments
    .filter(a => a.status !== 'Draft' && a.type === 'Reduction')
    .reduce((sum, a) => sum + (Number(a.quantity) || 0), 0);
  const lowStockCount =
    products.filter(p => (p.stock || 0) < (p.lowStockThreshold || 10)).length +
    rawMaterials.filter(m => (Number(m.warehouseStock) || 0) < (Number(m.lowStockThreshold) || 0)).length;

  const formatDate = (dateStr) => {
    if (!dateStr) return '—';
    const parts = dateStr.split('-');
    if (parts.length === 3) {
      const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
      const m = months[parseInt(parts[1], 10) - 1] || parts[1];
      return `${parseInt(parts[2], 10)} ${m} ${parts[0]}`;
    }
    return dateStr;
  };

  return (
    <div className="space-y-6 animate-fade-in">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="h-10 w-10 bg-emerald-50 text-emerald-700 rounded-xl flex items-center justify-center">
            <Warehouse className="h-5.5 w-5.5" />
          </div>
          <div>
            <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-slate-800">Stock Adjustments</h1>
            <p className="text-xs sm:text-sm text-slate-500 mt-0.5">
              Track inventory additions, reductions, damage write-offs, and physical count audits.
            </p>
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
            className="inline-flex items-center gap-1.5 bg-sidebar hover:bg-sidebar-accent text-white font-semibold text-xs px-4 py-2.5 rounded-lg shadow-sm transition-colors cursor-pointer"
          >
            <Plus className="h-4 w-4" />
            New Adjustment
          </button>
        </div>
      </div>

      {/* Row 1: KPI Stats Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
        <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-2xs flex justify-between items-center">
          <div className="space-y-1">
            <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Total Adjustments</p>
            <p className="text-2xl font-bold text-slate-800">{totalCount}</p>
          </div>
          <div className="h-11 w-11 bg-sky-50 rounded-xl flex items-center justify-center text-sky-500">
            <ClipboardList className="h-5.5 w-5.5" />
          </div>
        </div>

        <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-2xs flex justify-between items-center">
          <div className="space-y-1">
            <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Units Added (+)</p>
            <p className="text-2xl font-bold text-emerald-700">+{unitsAdded}</p>
          </div>
          <div className="h-11 w-11 bg-emerald-50 rounded-xl flex items-center justify-center text-emerald-600">
            <ArrowUpCircle className="h-5.5 w-5.5" />
          </div>
        </div>

        <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-2xs flex justify-between items-center">
          <div className="space-y-1">
            <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Units Reduced (-)</p>
            <p className="text-2xl font-bold text-rose-600">-{unitsReduced}</p>
          </div>
          <div className="h-11 w-11 bg-rose-50 rounded-xl flex items-center justify-center text-rose-600">
            <ArrowDownCircle className="h-5.5 w-5.5" />
          </div>
        </div>

        <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-2xs flex justify-between items-center">
          <div className="space-y-1">
            <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Low Stock Products</p>
            <p className="text-2xl font-bold text-slate-800">{lowStockCount}</p>
          </div>
          <div className="h-11 w-11 bg-amber-50 rounded-xl flex items-center justify-center text-amber-500">
            <AlertTriangle className="h-5.5 w-5.5" />
          </div>
        </div>
      </div>

      {/* Row 2: Search, Filter & Data Table */}
      <div className="bg-white border border-slate-200 rounded-xl shadow-2xs overflow-hidden">
        {/* Search & Filter Toolbar */}
        <div className="p-4 border-b border-slate-100 bg-slate-50/50 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="relative flex-1 max-w-sm">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400 pointer-events-none" />
            <input
              type="text"
              placeholder="Search code, product, SKU, reason..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full pl-9 pr-4 py-2 bg-white border border-slate-200 rounded-lg text-xs focus:outline-none focus:ring-1 focus:ring-emerald-700 text-slate-700 placeholder-slate-400"
            />
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            <select
              value={inventoryFilter}
              onChange={(e) => setInventoryFilter(e.target.value)}
              className="px-3 py-2 bg-white border border-slate-200 rounded-lg text-xs font-medium text-slate-700 focus:outline-none focus:ring-1 focus:ring-emerald-700"
            >
              <option value="All">All Inventories</option>
              <option value="raw">Raw Materials</option>
              <option value="finished">Finished Products</option>
            </select>

            <select
              value={typeFilter}
              onChange={(e) => setTypeFilter(e.target.value)}
              className="px-3 py-2 bg-white border border-slate-200 rounded-lg text-xs font-medium text-slate-700 focus:outline-none focus:ring-1 focus:ring-emerald-700"
            >
              <option value="All">All Types</option>
              <option value="Addition">Stock In (+)</option>
              <option value="Reduction">Stock Out (-)</option>
            </select>

            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="px-3 py-2 bg-white border border-slate-200 rounded-lg text-xs font-medium text-slate-700 focus:outline-none focus:ring-1 focus:ring-emerald-700"
            >
              <option value="All">All Statuses</option>
              <option value="Applied">Applied</option>
              <option value="Draft">Draft</option>
            </select>
          </div>
        </div>

        {/* Table */}
        <div className="overflow-x-auto">
          {filteredAdjustments.length === 0 ? (
            <div className="p-12 text-center text-slate-400 space-y-2">
              <Warehouse className="h-8 w-8 mx-auto text-slate-300" />
              <p className="text-xs font-medium">No stock adjustment records match your search criteria.</p>
            </div>
          ) : (
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="bg-slate-50 text-slate-400 font-bold border-b border-slate-150 uppercase tracking-wider">
                  <th className="py-3 px-5">Adj. Code &amp; Date</th>
                  <th className="py-3 px-5">Product &amp; SKU</th>
                  <th className="py-3 px-5">Type</th>
                  <th className="py-3 px-5">Qty Change</th>
                  <th className="py-3 px-5">Stock Level</th>
                  <th className="py-3 px-5">Reason &amp; Warehouse</th>
                  <th className="py-3 px-5">Status</th>
                  <th className="py-3 px-5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredAdjustments.map((adj) => {
                  const isAddition = adj.type === 'Addition';
                  const isDraft = adj.status === 'Draft';
                  const isRaw = (adj.targetType || (String(adj.productSku || '').startsWith('RM-') ? 'raw' : 'finished')) === 'raw';

                  return (
                    <tr key={adj.id || adj.adjCode} className="hover:bg-slate-50/50 transition-colors">
                      {/* Code & Date */}
                      <td className="py-4 px-5">
                        <div className="flex flex-col">
                          <span className="font-mono font-bold text-slate-800">{adj.adjCode}</span>
                          <span className="text-[10px] text-slate-400 mt-1 flex items-center gap-1">
                            <Calendar className="h-3 w-3 shrink-0" />
                            {formatDate(adj.date)}
                          </span>
                        </div>
                      </td>

                      {/* Product & SKU */}
                      <td className="py-4 px-5">
                        <div className="flex flex-col">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <span className="font-bold text-slate-800 text-sm leading-tight">{adj.productName}</span>
                            <span className={`px-1.5 py-0.5 rounded text-[9px] font-bold uppercase border ${
                              isRaw
                                ? 'bg-sky-50 text-sky-700 border-sky-200'
                                : 'bg-emerald-50 text-emerald-700 border-emerald-200'
                            }`}>
                              {isRaw ? 'Raw' : 'Finished'}
                            </span>
                          </div>
                          <span className="text-[10px] text-slate-400 mt-1 font-mono font-semibold">
                            {adj.productSku}
                            {adj.reference && <span className="text-slate-300 mx-1">·</span>}
                            {adj.reference && <span>Ref: {adj.reference}</span>}
                          </span>
                        </div>
                      </td>

                      {/* Type Badge */}
                      <td className="py-4 px-5">
                        <span className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold border ${
                          isAddition
                            ? 'text-emerald-700 bg-emerald-50 border-emerald-200'
                            : 'text-rose-700 bg-rose-50 border-rose-200'
                        }`}>
                          {isAddition ? <ArrowUpCircle className="h-3 w-3" /> : <ArrowDownCircle className="h-3 w-3" />}
                          {isAddition ? 'Addition' : 'Reduction'}
                        </span>
                      </td>

                      {/* Qty Change */}
                      <td className="py-4 px-5">
                        <span className={`font-mono font-bold text-sm ${
                          isAddition ? 'text-emerald-700' : 'text-rose-600'
                        }`}>
                          {isAddition ? '+' : '-'}{adj.quantity} {adj.unit || 'PCS'}
                        </span>
                      </td>

                      {/* Stock Before -> After */}
                      <td className="py-4 px-5 font-mono text-slate-600">
                        {adj.previousStock !== undefined && adj.newStock !== undefined ? (
                          <span>
                            {adj.previousStock} <span className="text-slate-400 mx-0.5">→</span>{' '}
                            <strong className="text-slate-800">{adj.newStock}</strong>
                          </span>
                        ) : (
                          '—'
                        )}
                      </td>

                      {/* Reason & Warehouse */}
                      <td className="py-4 px-5">
                        <div className="flex flex-col">
                          <span className="font-semibold text-slate-700">{adj.reason}</span>
                          <span className="text-[10px] text-slate-400 mt-0.5">
                            {adj.warehouse || 'Main Warehouse'}
                            {adj.notes ? ` · ${adj.notes}` : ''}
                          </span>
                        </div>
                      </td>

                      {/* Status */}
                      <td className="py-4 px-5">
                        <span className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold border ${
                          isDraft
                            ? 'text-amber-700 bg-amber-50 border-amber-200'
                            : 'text-emerald-700 bg-emerald-50 border-emerald-200'
                        }`}>
                          {isDraft ? <Clock className="h-3 w-3" /> : <CheckCircle className="h-3 w-3" />}
                          {adj.status || 'Applied'}
                        </span>
                      </td>

                      {/* Actions */}
                      <td className="py-4 px-5 text-right">
                        <div className="inline-flex items-center gap-1">
                          <button
                            onClick={() => onEdit(adj)}
                            className="p-1.5 hover:bg-amber-50 hover:text-amber-700 text-slate-400 rounded-md transition-colors cursor-pointer"
                            title="Edit Adjustment"
                          >
                            <Edit2 className="h-4 w-4" />
                          </button>
                          <button
                            onClick={() => onDelete(adj.id)}
                            className="p-1.5 hover:bg-rose-50 hover:text-rose-700 text-slate-400 rounded-md transition-colors cursor-pointer"
                            title="Delete Adjustment"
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

        {/* Footer */}
        <div className="px-5 py-3 border-t border-slate-100 flex items-center justify-between text-[10px] text-slate-400 font-bold uppercase">
          <span>Showing {filteredAdjustments.length} of {adjustments.length} records</span>
          <span>Last updated: {new Date().toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit', hour12: false })}</span>
        </div>
      </div>
    </div>
  );
}
