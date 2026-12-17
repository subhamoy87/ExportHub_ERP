import React, { useState } from 'react';
import {
  Layers, Warehouse, AlertTriangle, Users, Search,
  Download, Plus, Edit2, Trash2, Scale, BookOpen
} from 'lucide-react';

export default function RawMaterialManager({
  rawMaterials = [],
  onNew,
  onEdit,
  onDelete,
  onViewLedger
}) {
  const [searchTerm, setSearchTerm] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('All');
  const [statusFilter, setStatusFilter] = useState('All');
  const [showExportDropdown, setShowExportDropdown] = useState(false);

  const handleExport = (format) => {
    const headers = [
      'Code', 'Material Name', 'Category', 'Purchase Unit', 'Base Unit',
      'Conversion Factor', 'Warehouse Stock', 'With Vendors (WIP)', 'Total Owned',
      'Reorder Level', 'Cost / Purchase Unit', 'Cost / Base Unit', 'Supplier', 'Status'
    ];
    const rows = rawMaterials.map(m => {
      const wh = Number(m.warehouseStock) || 0;
      const wip = Number(m.vendorStock) || 0;
      return [
        m.code || '',
        m.name || '',
        m.category || '',
        m.purchaseUnit || 'ROLL',
        m.baseUnit || 'METERS',
        m.conversionFactor || 1,
        wh,
        wip,
        wh + wip,
        m.lowStockThreshold || 0,
        m.costPerPurchaseUnit || 0,
        m.costPerBaseUnit || 0,
        m.defaultSupplier || '',
        m.status || 'Active'
      ];
    });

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
      fileName = 'Raw_Materials_Export.xls';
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
      fileName = 'Raw_Materials_Export.csv';
    }

    const blob = new Blob(['\uFEFF' + fileContent], { type: mimeType });
    const link = document.createElement('a');
    link.href = URL.createObjectURL(blob);
    link.download = fileName;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const categories = ['All', ...Array.from(new Set(rawMaterials.map(m => m.category).filter(Boolean)))];

  const filteredMaterials = rawMaterials.filter(m => {
    const matchesCategory = categoryFilter === 'All' || m.category === categoryFilter;
    const matchesStatus = statusFilter === 'All' || (m.status || 'Active') === statusFilter;
    if (!matchesCategory || !matchesStatus) return false;

    const searchLower = searchTerm.toLowerCase();
    return (
      (m.name || '').toLowerCase().includes(searchLower) ||
      (m.code || '').toLowerCase().includes(searchLower) ||
      (m.category || '').toLowerCase().includes(searchLower) ||
      (m.defaultSupplier || '').toLowerCase().includes(searchLower) ||
      (m.notes || '').toLowerCase().includes(searchLower)
    );
  });

  // KPI metrics
  const totalMaterials = rawMaterials.length;
  const warehouseValue = rawMaterials.reduce((sum, m) => {
    const stock = Number(m.warehouseStock) || 0;
    const factor = Math.max(0.0001, Number(m.conversionFactor) || 1);
    const unitCost = m.costPerBaseUnit !== undefined
      ? Number(m.costPerBaseUnit) || 0
      : (Number(m.costPerPurchaseUnit) || 0) / factor;
    return sum + stock * unitCost;
  }, 0);
  const vendorWipValue = rawMaterials.reduce((sum, m) => {
    const wip = Number(m.vendorStock) || 0;
    const factor = Math.max(0.0001, Number(m.conversionFactor) || 1);
    const unitCost = m.costPerBaseUnit !== undefined
      ? Number(m.costPerBaseUnit) || 0
      : (Number(m.costPerPurchaseUnit) || 0) / factor;
    return sum + wip * unitCost;
  }, 0);
  const lowStockCount = rawMaterials.filter(m => (Number(m.warehouseStock) || 0) < (Number(m.lowStockThreshold) || 0)).length;

  const formatCurrency = (amount) => {
    return new Intl.NumberFormat('en-IN', {
      style: 'currency',
      currency: 'INR',
      minimumFractionDigits: 2
    }).format(amount);
  };

  return (
    <div className="space-y-6 animate-fade-in">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="h-10 w-10 bg-emerald-50 text-emerald-700 rounded-xl flex items-center justify-center">
            <Layers className="h-5.5 w-5.5" />
          </div>
          <div>
            <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-slate-800">Raw Materials</h1>
            <p className="text-xs sm:text-sm text-slate-500 mt-0.5">
              Manage raw material stock, dual-unit conversions (Rolls to Meters), warehouse balance, and vendor WIP.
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
            New Raw Material
          </button>
        </div>
      </div>

      {/* Row 1: KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
        <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-2xs flex justify-between items-center">
          <div className="space-y-1">
            <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Total Raw Materials</p>
            <p className="text-2xl font-bold text-slate-800">{totalMaterials}</p>
          </div>
          <div className="h-11 w-11 bg-sky-50 rounded-xl flex items-center justify-center text-sky-500">
            <Layers className="h-5.5 w-5.5" />
          </div>
        </div>

        <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-2xs flex justify-between items-center">
          <div className="space-y-1">
            <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Warehouse Value</p>
            <p className="text-2xl font-bold text-emerald-700">{formatCurrency(warehouseValue)}</p>
          </div>
          <div className="h-11 w-11 bg-emerald-50 rounded-xl flex items-center justify-center text-emerald-600">
            <Warehouse className="h-5.5 w-5.5" />
          </div>
        </div>

        <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-2xs flex justify-between items-center">
          <div className="space-y-1">
            <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">With Vendors (WIP)</p>
            <p className="text-2xl font-bold text-slate-800">{formatCurrency(vendorWipValue)}</p>
          </div>
          <div className="h-11 w-11 bg-amber-50 rounded-xl flex items-center justify-center text-amber-500">
            <Users className="h-5.5 w-5.5" />
          </div>
        </div>

        <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-2xs flex justify-between items-center">
          <div className="space-y-1">
            <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Low Stock Alerts</p>
            <p className="text-2xl font-bold text-slate-800">{lowStockCount}</p>
          </div>
          <div className="h-11 w-11 bg-rose-50 rounded-xl flex items-center justify-center text-rose-600">
            <AlertTriangle className="h-5.5 w-5.5" />
          </div>
        </div>
      </div>

      {/* Row 2: Search, Filter & Table */}
      <div className="bg-white border border-slate-200 rounded-xl shadow-2xs overflow-hidden">
        <div className="p-4 border-b border-slate-100 bg-slate-50/50 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="relative flex-1 max-w-sm">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400 pointer-events-none" />
            <input
              type="text"
              placeholder="Search material name, code, supplier..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full pl-9 pr-4 py-2 bg-white border border-slate-200 rounded-lg text-xs focus:outline-none focus:ring-1 focus:ring-emerald-700 text-slate-700 placeholder-slate-400"
            />
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            <select
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
              className="px-3 py-2 bg-white border border-slate-200 rounded-lg text-xs font-medium text-slate-700 focus:outline-none focus:ring-1 focus:ring-emerald-700"
            >
              {categories.map(cat => (
                <option key={cat} value={cat}>{cat === 'All' ? 'All Categories' : cat}</option>
              ))}
            </select>

            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="px-3 py-2 bg-white border border-slate-200 rounded-lg text-xs font-medium text-slate-700 focus:outline-none focus:ring-1 focus:ring-emerald-700"
            >
              <option value="All">All Statuses</option>
              <option value="Active">Active</option>
              <option value="Inactive">Inactive</option>
            </select>
          </div>
        </div>

        <div className="overflow-x-auto">
          {filteredMaterials.length === 0 ? (
            <div className="p-12 text-center text-slate-400 space-y-2">
              <Layers className="h-8 w-8 mx-auto text-slate-300" />
              <p className="text-xs font-medium">No raw material records match your search criteria.</p>
            </div>
          ) : (
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="bg-slate-50 text-slate-400 font-bold border-b border-slate-150 uppercase tracking-wider">
                  <th className="py-3 px-5">Material &amp; Code</th>
                  <th className="py-3 px-5">Category</th>
                  <th className="py-3 px-5">Unit Conversion</th>
                  <th className="py-3 px-5">Warehouse Stock</th>
                  <th className="py-3 px-5">With Vendors (WIP)</th>
                  <th className="py-3 px-5">Unit Cost</th>
                  <th className="py-3 px-5">Status</th>
                  <th className="py-3 px-5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredMaterials.map((m) => {
                  const wh = Number(m.warehouseStock) || 0;
                  const wip = Number(m.vendorStock) || 0;
                  const threshold = Number(m.lowStockThreshold) || 0;
                  const factor = Math.max(0.0001, Number(m.conversionFactor) || 1);
                  const equivPurchase = wh / factor;
                  const unitCost = m.costPerBaseUnit !== undefined
                    ? Number(m.costPerBaseUnit) || 0
                    : (Number(m.costPerPurchaseUnit) || 0) / factor;
                  const isLow = wh < threshold;
                  const isInactive = m.status === 'Inactive';
                  const barScaleMax = Math.max(threshold * 3, factor * 5, 100);
                  const progressWidth = Math.min(100, (wh / barScaleMax) * 100);

                  return (
                    <tr key={m.id || m.code} className="hover:bg-slate-50/50 transition-colors">
                      {/* Material Name & Code */}
                      <td className="py-4 px-5">
                        <div className="flex items-center gap-3">
                          <div className="h-9 w-9 rounded-lg bg-emerald-50/70 text-emerald-700 flex items-center justify-center shrink-0 border border-emerald-100/50">
                            <Layers className="h-4 w-4" />
                          </div>
                          <div className="flex flex-col">
                            <span className="font-bold text-slate-800 text-sm leading-tight">{m.name}</span>
                            <span className="text-[10px] text-slate-400 mt-1 font-mono font-semibold">
                              {m.code}
                              {m.defaultSupplier && (
                                <>
                                  <span className="text-slate-300 mx-1">·</span>
                                  <span>{m.defaultSupplier}</span>
                                </>
                              )}
                            </span>
                          </div>
                        </div>
                      </td>

                      {/* Category */}
                      <td className="py-4 px-5">
                        <span className="inline-flex items-center px-2 py-0.5 rounded border text-[10px] font-bold text-slate-600 bg-slate-50 border-slate-200">
                          {m.category}
                        </span>
                      </td>

                      {/* Dual UOM */}
                      <td className="py-4 px-5">
                        <span className="inline-flex items-center gap-1 font-mono font-semibold text-slate-600 bg-slate-50 px-2 py-1 rounded border border-slate-200 text-[11px]">
                          <Scale className="h-3 w-3 text-emerald-600 shrink-0" />
                          1 {m.purchaseUnit || 'ROLL'} = {factor} {m.baseUnit || 'METERS'}
                        </span>
                      </td>

                      {/* Warehouse Stock */}
                      <td className="py-4 px-5">
                        <div className="flex flex-col gap-1 w-40 shrink-0">
                          <div className="flex items-center justify-between font-bold text-slate-700 font-mono">
                            <span>{wh.toFixed(2)} {m.baseUnit || 'METERS'}</span>
                            {isLow && (
                              <span className="inline-flex items-center text-[10px] text-amber-600 font-sans font-bold gap-0.5">
                                <AlertTriangle className="h-3 w-3 shrink-0" /> Low
                              </span>
                            )}
                          </div>
                          <div className="h-1 w-full bg-slate-100 rounded-full overflow-hidden">
                            <div
                              style={{ width: `${progressWidth}%` }}
                              className={`h-full rounded-full transition-all duration-300 ${
                                isLow ? 'bg-amber-500' : 'bg-emerald-600'
                              }`}
                            />
                          </div>
                          <span className="text-[10px] text-slate-400 font-mono">
                            ≈ {equivPurchase.toFixed(2)} {m.purchaseUnit || 'ROLL'}
                          </span>
                        </div>
                      </td>

                      {/* Vendor WIP */}
                      <td className="py-4 px-5">
                        <span className={`font-mono font-bold ${wip > 0 ? 'text-amber-700' : 'text-slate-400'}`}>
                          {wip.toFixed(2)} {m.baseUnit || 'METERS'}
                        </span>
                      </td>

                      {/* Unit Cost */}
                      <td className="py-4 px-5">
                        <div className="flex flex-col font-mono">
                          <span className="font-bold text-slate-800">
                            ₹{unitCost.toFixed(2)} / {m.baseUnit || 'METERS'}
                          </span>
                          <span className="text-[10px] text-slate-400">
                            ₹{(Number(m.costPerPurchaseUnit) || 0).toFixed(2)} / {m.purchaseUnit || 'ROLL'}
                          </span>
                        </div>
                      </td>

                      {/* Status */}
                      <td className="py-4 px-5">
                        <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[10px] font-bold border ${
                          isInactive
                            ? 'text-slate-500 bg-slate-50 border-slate-200'
                            : 'text-emerald-700 bg-emerald-50 border-emerald-200'
                        }`}>
                          <span className={`w-1.5 h-1.5 rounded-full mr-1 ${isInactive ? 'bg-slate-400' : 'bg-emerald-500'}`}></span>
                          {m.status || 'Active'}
                        </span>
                      </td>

                      {/* Actions */}
                      <td className="py-4 px-5 text-right">
                        <div className="inline-flex items-center gap-1">
                          {onViewLedger && (
                            <button
                              onClick={() => onViewLedger(m)}
                              className="p-1.5 hover:bg-emerald-50 hover:text-emerald-700 text-slate-400 rounded-md transition-colors cursor-pointer"
                              title="View Stock Movement Ledger"
                            >
                              <BookOpen className="h-4 w-4" />
                            </button>
                          )}
                          <button
                            onClick={() => onEdit(m)}
                            className="p-1.5 hover:bg-amber-50 hover:text-amber-700 text-slate-400 rounded-md transition-colors cursor-pointer"
                            title="Edit Raw Material"
                          >
                            <Edit2 className="h-4 w-4" />
                          </button>
                          <button
                            onClick={() => onDelete(m.id || m.code)}
                            className="p-1.5 hover:bg-rose-50 hover:text-rose-700 text-slate-400 rounded-md transition-colors cursor-pointer"
                            title="Delete Raw Material"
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
          <span>Showing {filteredMaterials.length} of {rawMaterials.length} raw materials</span>
          <span>Last updated: {new Date().toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit', hour12: false })}</span>
        </div>
      </div>
    </div>
  );
}
