import React, { useState } from 'react';
import { 
  Package, Boxes, AlertTriangle, TrendingUp, Search, 
  Download, Plus, Edit2, Trash2, Tag, ShieldCheck 
} from 'lucide-react';

export default function ProductManager({
  products,
  onNew,
  onEdit,
  onDelete
}) {
  const [searchTerm, setSearchTerm] = useState('');
  const [showExportDropdown, setShowExportDropdown] = useState(false);

  const handleExport = (format) => {
    const headers = ['Product Name', 'SKU', 'HS Code', 'Category', 'Stock', 'Unit', 'Cost', 'Sale Price', 'Status'];
    const rows = products.map(p => [
      p.name || '',
      p.sku || '',
      p.hsCode || '',
      p.category || '',
      p.stock || 0,
      p.unit || 'PCS',
      p.cost || 0,
      p.salePrice || 0,
      p.status || 'Active'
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
                  <x:Name>Products</x:Name>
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
      fileName = `Products_Export.xls`;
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
      fileName = `Products_Export.csv`;
    }
    
    const blob = new Blob(['\uFEFF' + fileContent], { type: mimeType });
    const link = document.createElement('a');
    link.href = URL.createObjectURL(blob);
    link.download = fileName;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  // Filter products based on search term
  const filteredProducts = products.filter(p => {
    const searchLower = searchTerm.toLowerCase();
    return (
      (p.name || '').toLowerCase().includes(searchLower) ||
      (p.sku || '').toLowerCase().includes(searchLower) ||
      (p.hsCode || '').toLowerCase().includes(searchLower) ||
      (p.category || '').toLowerCase().includes(searchLower)
    );
  });

  // Calculate statistics
  const totalProducts = products.length;
  
  // Stock Value = Sum of (stock * cost)
  const stockValue = products.reduce((sum, p) => sum + (p.stock || 0) * (p.cost || 0), 0);
  
  // Low Stock Items count
  const lowStockCount = products.filter(p => (p.stock || 0) < (p.lowStockThreshold || 10)).length;

  // Average Margin = Average of individual margins
  const activeProductsWithPrice = products.filter(p => p.salePrice > 0);
  const avgMargin = activeProductsWithPrice.length > 0
    ? activeProductsWithPrice.reduce((sum, p) => {
        const margin = ((p.salePrice - p.cost) / p.salePrice) * 100;
        return sum + margin;
      }, 0) / activeProductsWithPrice.length
    : 0;

  // Format currency helper
  const formatCurrency = (amount) => {
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: 'USD',
      minimumFractionDigits: 2
    }).format(amount);
  };

  return (
    <div className="space-y-6 animate-fade-in">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="h-10 w-10 bg-emerald-50 text-emerald-700 rounded-xl flex items-center justify-center">
            <Package className="h-5.5 w-5.5" />
          </div>
          <div>
            <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-slate-800">Finished Products</h1>
            <p className="text-xs sm:text-sm text-slate-500 mt-0.5">Manage your finished export product catalog, pricing, HS codes and ready stock levels.</p>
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
            New Product
          </button>
        </div>
      </div>

      {/* Row 1: Top Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
        
        {/* Total Products */}
        <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-2xs flex justify-between items-center">
          <div className="space-y-1">
            <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Total Products</p>
            <p className="text-2xl font-bold text-slate-800">{totalProducts}</p>
          </div>
          <div className="h-11 w-11 bg-emerald-50 rounded-xl flex items-center justify-center text-emerald-600">
            <Package className="h-5.5 w-5.5" />
          </div>
        </div>

        {/* Stock Value */}
        <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-2xs flex justify-between items-center">
          <div className="space-y-1">
            <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Stock Value</p>
            <p className="text-2xl font-bold text-slate-800">{formatCurrency(stockValue)}</p>
          </div>
          <div className="h-11 w-11 bg-emerald-50 rounded-xl flex items-center justify-center text-emerald-600">
            <Boxes className="h-5.5 w-5.5" />
          </div>
        </div>

        {/* Low Stock Items */}
        <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-2xs flex justify-between items-center">
          <div className="space-y-1">
            <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Low Stock Items</p>
            <p className="text-2xl font-bold text-slate-800">{lowStockCount}</p>
          </div>
          <div className="h-11 w-11 bg-orange-50 rounded-xl flex items-center justify-center text-orange-550">
            <AlertTriangle className="h-5.5 w-5.5" />
          </div>
        </div>

        {/* Avg Margin */}
        <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-2xs flex justify-between items-center">
          <div className="space-y-1">
            <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Avg Margin</p>
            <p className="text-2xl font-bold text-slate-800">{avgMargin.toFixed(1)}%</p>
          </div>
          <div className="h-11 w-11 bg-sky-50 rounded-xl flex items-center justify-center text-sky-500">
            <TrendingUp className="h-5.5 w-5.5" />
          </div>
        </div>

      </div>

      {/* Row 2: Search & Table */}
      <div className="bg-white border border-slate-200 rounded-xl shadow-2xs overflow-hidden">
        
        {/* Search Header */}
        <div className="p-4 border-b border-slate-100 bg-slate-50/50">
          <div className="relative max-w-sm">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400 pointer-events-none" />
            <input
              type="text"
              placeholder="Search by name, SKU, HS code..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full pl-9 pr-4 py-2 bg-white border border-slate-200 rounded-lg text-xs focus:outline-none focus:ring-1 focus:ring-emerald-700 text-slate-700 placeholder-slate-400"
            />
          </div>
        </div>

        {/* Products Data Table */}
        <div className="overflow-x-auto">
          {filteredProducts.length === 0 ? (
            <div className="p-12 text-center text-slate-400 space-y-2">
              <Package className="h-8 w-8 mx-auto text-slate-300" />
              <p className="text-xs font-medium">No product records match your search criteria.</p>
            </div>
          ) : (
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="bg-slate-50 text-slate-400 font-bold border-b border-slate-150 uppercase tracking-wider">
                  <th className="py-3 px-5">Product</th>
                  <th className="py-3 px-5">Category</th>
                  <th className="py-3 px-5">Stock</th>
                  <th className="py-3 px-5">Cost</th>
                  <th className="py-3 px-5">Sale Price</th>
                  <th className="py-3 px-5">Margin</th>
                  <th className="py-3 px-5">Status</th>
                  <th className="py-3 px-5 text-right"></th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredProducts.map((p) => {
                  const isLow = (p.stock || 0) < (p.lowStockThreshold || 10);
                  const marginPercent = p.salePrice > 0 
                    ? ((p.salePrice - p.cost) / p.salePrice) * 100 
                    : 0;
                  const isInactive = p.status === 'Inactive';
                  
                  // Compute progress bar width (relative to standard max of 500 units for layout visual styling)
                  const progressWidth = Math.min(100, ((p.stock || 0) / 500) * 100);

                  return (
                    <tr key={p.sku} className="hover:bg-slate-50/50 transition-colors">
                      {/* Name, SKU, HS code */}
                      <td className="py-4 px-5">
                        <div className="flex items-center gap-3">
                          <div className="h-9 w-9 rounded-lg bg-emerald-50/70 text-emerald-700 flex items-center justify-center font-bold text-xs shrink-0 border border-emerald-100/50">
                            <Package className="h-4 w-4" />
                          </div>
                          <div className="flex flex-col">
                            <span className="font-bold text-slate-800 text-sm leading-tight">{p.name}</span>
                            <span className="text-[10px] text-slate-400 mt-1 font-mono font-semibold">
                              {p.sku} <span className="text-slate-300 mx-1">·</span> HS {p.hsCode}
                            </span>
                          </div>
                        </div>
                      </td>

                      {/* Category Badge */}
                      <td className="py-4 px-5">
                        <span className="inline-flex items-center px-2 py-0.5 rounded border text-[10px] font-bold text-slate-600 bg-slate-50 border-slate-200">
                          {p.category}
                        </span>
                      </td>

                      {/* Stock Progress with Alert */}
                      <td className="py-4 px-5">
                        <div className="flex flex-col gap-1.5 w-32 shrink-0">
                          <div className="flex items-center justify-between font-bold text-slate-700">
                            <span>{p.stock} {p.unit || 'PCS'}</span>
                            {isLow && (
                              <span className="inline-flex items-center text-[10px] text-amber-600 font-bold gap-0.5">
                                <AlertTriangle className="h-3 w-3 shrink-0" /> Low
                              </span>
                            )}
                          </div>
                          {/* Progress Line bar */}
                          <div className="h-1 w-full bg-slate-100 rounded-full overflow-hidden">
                            <div 
                              style={{ width: `${progressWidth}%` }}
                              className={`h-full rounded-full transition-all duration-300 ${
                                isLow ? 'bg-amber-500' : 'bg-emerald-600'
                              }`}
                            />
                          </div>
                        </div>
                      </td>

                      {/* Cost */}
                      <td className="py-4 px-5">
                        <span className="font-mono font-bold text-slate-650">
                          {formatCurrency(p.cost || 0)}
                        </span>
                      </td>

                      {/* Sale Price */}
                      <td className="py-4 px-5">
                        <span className="font-mono font-bold text-slate-800 text-sm">
                          {formatCurrency(p.salePrice || 0)}
                        </span>
                      </td>

                      {/* Margin */}
                      <td className="py-4 px-5 font-bold">
                        <span className="text-emerald-700 font-mono">
                          {marginPercent.toFixed(1)}%
                        </span>
                      </td>

                      {/* Status */}
                      <td className="py-4 px-5">
                        <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[10px] font-bold border ${
                          isInactive 
                            ? 'text-slate-500 bg-slate-50 border-slate-200' 
                            : 'text-emerald-700 bg-emerald-50 border-emerald-200'
                        }`}>
                          <span className={`w-1.5 h-1.5 rounded-full bg-current mr-1 ${isInactive ? 'bg-slate-400' : 'bg-emerald-500'}`}></span>
                          {p.status || 'Active'}
                        </span>
                      </td>

                      {/* Actions */}
                      <td className="py-4 px-5 text-right">
                        <div className="inline-flex items-center gap-1">
                          <button
                            onClick={() => onEdit(p)}
                            className="p-1.5 hover:bg-amber-50 hover:text-amber-700 text-slate-400 rounded-md transition-colors"
                            title="Edit Product"
                          >
                            <Edit2 className="h-4 w-4" />
                          </button>
                          <button
                            onClick={() => onDelete(p.sku)}
                            className="p-1.5 hover:bg-rose-50 hover:text-rose-700 text-slate-400 rounded-md transition-colors"
                            title="Delete Product"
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

        {/* Footer info counts */}
        <div className="px-5 py-3 border-t border-slate-100 flex items-center justify-between text-[10px] text-slate-400 font-bold uppercase">
          <span>Showing {filteredProducts.length} of {products.length} records</span>
          <span>Last updated: {new Date().toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit', hour12: false })}</span>
        </div>

      </div>
    </div>
  );
}
