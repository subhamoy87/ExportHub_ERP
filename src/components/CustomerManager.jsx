import React, { useState } from 'react';
import { 
  Users, Plus, Search, MapPin, Globe, Edit2, 
  Trash2, Mail, Phone, Download, Compass 
} from 'lucide-react';

export default function CustomerManager({
  customers,
  onNew,
  onEdit,
  onDelete
}) {
  const [searchTerm, setSearchTerm] = useState('');
  const [showExportDropdown, setShowExportDropdown] = useState(false);

  const handleExport = (format) => {
    const headers = ['Name', 'Code', 'Contact Person', 'Email', 'Mobile', 'City', 'Country', 'GST/Tax ID', 'Discharge Port', 'Final Destination', 'Status'];
    const rows = customers.map(c => [
      c.name || '',
      c.code || '',
      c.contactPerson || '',
      c.email || '',
      c.mobile || '',
      c.city || '',
      c.country || '',
      c.vatGstin || '',
      c.portDischarge || '',
      c.finalDestination || '',
      c.status || 'Active'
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
                  <x:Name>Customers</x:Name>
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
      fileName = `Customers_Export.xls`;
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
      fileName = `Customers_Export.csv`;
    }
    
    const blob = new Blob(['\uFEFF' + fileContent], { type: mimeType });
    const link = document.createElement('a');
    link.href = URL.createObjectURL(blob);
    link.download = fileName;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  // Filter customers based on search term
  const filteredCustomers = customers.filter(c => {
    const searchLower = searchTerm.toLowerCase();
    return (
      (c.name || '').toLowerCase().includes(searchLower) ||
      (c.code || '').toLowerCase().includes(searchLower) ||
      (c.contactPerson || '').toLowerCase().includes(searchLower) ||
      (c.email || '').toLowerCase().includes(searchLower) ||
      (c.mobile || '').toLowerCase().includes(searchLower) ||
      (c.city || '').toLowerCase().includes(searchLower) ||
      (c.country || '').toLowerCase().includes(searchLower)
    );
  });

  // Calculate statistics
  const totalCustomers = customers.length;
  const activeCustomers = customers.filter(c => c.status === 'Active').length;
  const exportBuyers = customers.filter(c => (c.country || '').toLowerCase() !== 'india').length;
  const domesticBuyers = customers.filter(c => (c.country || '').toLowerCase() === 'india').length;

  // Get initials for avatar
  const getInitials = (name) => {
    if (!name) return 'CU';
    const words = name.trim().split(' ');
    if (words.length >= 2) {
      return (words[0][0] + words[1][0]).toUpperCase();
    }
    return name.slice(0, 2).toUpperCase();
  };

  return (
    <div className="space-y-6 animate-fade-in">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="h-10 w-10 bg-emerald-50 text-emerald-700 rounded-xl flex items-center justify-center">
            <Users className="h-5.5 w-5.5" />
          </div>
          <div>
            <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-slate-800">Customers</h1>
            <p className="text-xs sm:text-sm text-slate-500 mt-0.5">Manage customer and buyer profile entities used on Invoices.</p>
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
            New Customer
          </button>
        </div>
      </div>

      {/* Row 1: Top Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
        
        {/* Total Customers */}
        <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-2xs flex justify-between items-center">
          <div className="space-y-1">
            <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Total Customers</p>
            <p className="text-2xl font-bold text-slate-800">{totalCustomers}</p>
          </div>
          <div className="h-11 w-11 bg-emerald-50 rounded-xl flex items-center justify-center text-emerald-600">
            <Users className="h-5.5 w-5.5" />
          </div>
        </div>

        {/* Active Customers */}
        <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-2xs flex justify-between items-center">
          <div className="space-y-1">
            <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Active Customers</p>
            <p className="text-2xl font-bold text-slate-800">{activeCustomers}</p>
          </div>
          <div className="h-11 w-11 bg-emerald-50 rounded-xl flex items-center justify-center text-emerald-600">
            <Users className="h-5.5 w-5.5" />
          </div>
        </div>

        {/* Export Buyers */}
        <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-2xs flex justify-between items-center">
          <div className="space-y-1">
            <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Export Buyers</p>
            <p className="text-2xl font-bold text-slate-800">{exportBuyers}</p>
          </div>
          <div className="h-11 w-11 bg-indigo-50 rounded-xl flex items-center justify-center text-indigo-500">
            <Globe className="h-5.5 w-5.5" />
          </div>
        </div>

        {/* Domestic Buyers */}
        <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-2xs flex justify-between items-center">
          <div className="space-y-1">
            <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Domestic Buyers</p>
            <p className="text-2xl font-bold text-slate-800">{domesticBuyers}</p>
          </div>
          <div className="h-11 w-11 bg-sky-50 rounded-xl flex items-center justify-center text-sky-500">
            <MapPin className="h-5.5 w-5.5" />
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
              placeholder="Search by buyer, code, location..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full pl-9 pr-4 py-2 bg-white border border-slate-200 rounded-lg text-xs focus:outline-none focus:ring-1 focus:ring-emerald-700 text-slate-700 placeholder-slate-400"
            />
          </div>
        </div>

        {/* Customers Data Table */}
        <div className="overflow-x-auto">
          {filteredCustomers.length === 0 ? (
            <div className="p-12 text-center text-slate-400 space-y-2">
              <Users className="h-8 w-8 mx-auto text-slate-300" />
              <p className="text-xs font-medium">No customer profiles match your search criteria.</p>
            </div>
          ) : (
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="bg-slate-50 text-slate-400 font-bold border-b border-slate-150 uppercase tracking-wider">
                  <th className="py-3 px-5">Buyer / Company</th>
                  <th className="py-3 px-5">Contact</th>
                  <th className="py-3 px-5">Location</th>
                  <th className="py-3 px-5">Tax Registration</th>
                  <th className="py-3 px-5">Logistics / Port Details</th>
                  <th className="py-3 px-5">Status</th>
                  <th className="py-3 px-5 text-right"></th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredCustomers.map((c) => {
                  const initials = getInitials(c.name);
                  const isInactive = c.status === 'Inactive';
                  
                  return (
                    <tr key={c.code} className="hover:bg-slate-50/50 transition-colors">
                      {/* Company name & code */}
                      <td className="py-4.5 px-5">
                        <div className="flex items-center gap-3">
                          <div className="h-9 w-9 rounded-full bg-emerald-50 text-emerald-700 flex items-center justify-center font-bold text-xs shrink-0 border border-emerald-100">
                            {initials}
                          </div>
                          <div className="flex flex-col">
                            <span className="font-bold text-slate-800 text-sm leading-tight">{c.name}</span>
                            <span className="text-[10px] text-slate-400 mt-1 font-mono font-semibold">{c.code}</span>
                          </div>
                        </div>
                      </td>

                      {/* Contact details */}
                      <td className="py-4.5 px-5">
                        <div className="flex flex-col gap-0.5">
                          <span className="font-semibold text-slate-700">{c.contactPerson || '—'}</span>
                          {c.email && (
                            <span className="text-[10px] text-slate-400 flex items-center gap-1">
                              <Mail className="h-3 w-3 text-slate-300" /> {c.email}
                            </span>
                          )}
                          {c.mobile && (
                            <span className="text-[10px] text-slate-400 flex items-center gap-1">
                              <Phone className="h-3 w-3 text-slate-300" /> {c.mobile}
                            </span>
                          )}
                        </div>
                      </td>

                      {/* Location */}
                      <td className="py-4.5 px-5">
                        <div className="flex items-center gap-1 text-slate-600 font-medium">
                          <MapPin className="h-3.5 w-3.5 text-slate-400 shrink-0" />
                          <span>{c.city ? `${c.city}, ${c.country || 'India'}` : '—'}</span>
                        </div>
                      </td>

                      {/* Tax Details */}
                      <td className="py-4.5 px-5">
                        <div className="flex flex-col gap-1 font-mono">
                          {c.vatGstin ? (
                            <span className="text-[9px] bg-slate-100 text-slate-600 font-bold px-1.5 py-0.5 rounded border border-slate-150 w-fit">
                              Tax ID: {c.vatGstin}
                            </span>
                          ) : (
                            <span className="text-slate-400">—</span>
                          )}
                          {c.stateCodeName && c.stateCodeName !== 'N/A' && (
                            <span className="text-[9px] text-slate-500">
                              State: <strong className="text-slate-600 font-semibold">{c.stateCodeName}</strong>
                            </span>
                          )}
                        </div>
                      </td>

                      {/* Port Details */}
                      <td className="py-4.5 px-5">
                        <div className="flex flex-col gap-0.5 text-slate-600 font-semibold">
                          {c.portDischarge ? (
                            <span className="text-[10px] flex items-center gap-1 text-slate-500">
                              <Compass className="h-3 w-3 text-indigo-500" /> Port: {c.portDischarge}
                            </span>
                          ) : (
                            <span className="text-slate-450 text-[10px] font-normal italic">No discharge port</span>
                          )}
                          {c.finalDestination && (
                            <span className="text-[10px] text-slate-400 ml-4 font-normal">
                              Dest: {c.finalDestination}
                            </span>
                          )}
                        </div>
                      </td>

                      {/* Status */}
                      <td className="py-4.5 px-5">
                        <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[10px] font-bold border ${
                          isInactive 
                            ? 'text-slate-500 bg-slate-50 border-slate-200' 
                            : 'text-emerald-700 bg-emerald-50 border-emerald-200'
                        }`}>
                          <span className={`w-1.5 h-1.5 rounded-full bg-current mr-1 ${isInactive ? 'bg-slate-400' : 'bg-emerald-500'}`}></span>
                          {c.status || 'Active'}
                        </span>
                      </td>

                      {/* Actions */}
                      <td className="py-4.5 px-5 text-right">
                        <div className="inline-flex items-center gap-1">
                          <button
                            onClick={() => onEdit(c)}
                            className="p-1.5 hover:bg-amber-50 hover:text-amber-700 text-slate-400 rounded-md transition-colors"
                            title="Edit Profile"
                          >
                            <Edit2 className="h-4 w-4" />
                          </button>
                          <button
                            onClick={() => onDelete(c.code)}
                            className="p-1.5 hover:bg-rose-50 hover:text-rose-700 text-slate-400 rounded-md transition-colors"
                            title="Delete Profile"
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
          <span>Showing {filteredCustomers.length} of {customers.length} records</span>
          <span>Last updated: {new Date().toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit', hour12: false })}</span>
        </div>

      </div>
    </div>
  );
}
