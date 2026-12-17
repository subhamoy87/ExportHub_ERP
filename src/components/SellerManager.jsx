import React, { useState } from 'react';
import { 
  Building2, Plus, Search, MapPin, CreditCard, Edit2, 
  Trash2, ShieldCheck, Mail, Phone, Download, HelpCircle 
} from 'lucide-react';

export default function SellerManager({
  sellers,
  onNew,
  onEdit,
  onDelete
}) {
  const [searchTerm, setSearchTerm] = useState('');
  const [showExportDropdown, setShowExportDropdown] = useState(false);

  const handleExport = (format) => {
    const headers = ['Company Name', 'Code', 'Contact Person', 'Email', 'Mobile', 'City', 'Country', 'GSTIN', 'IEC', 'AD Code', 'LUT ARN No', 'REX Code', 'Bank Name', 'Bank Branch', 'Account No', 'IFSC Code', 'SWIFT Code', 'Status'];
    const rows = sellers.map(s => [
      s.name || '',
      s.code || '',
      s.contactPerson || '',
      s.email || '',
      s.mobile || '',
      s.city || '',
      s.country || '',
      s.gstin || '',
      s.iec || '',
      s.adCode || '',
      s.lutArn || '',
      s.rexCode || '',
      s.bankName || '',
      s.branchName || '',
      s.accountNo || s.accNo || '',
      s.ifscCode || s.ifsc || '',
      s.swiftCode || s.swift || '',
      s.status || 'Active'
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
                  <x:Name>Sellers</x:Name>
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
      fileName = `Sellers_Export.xls`;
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
      fileName = `Sellers_Export.csv`;
    }
    
    const blob = new Blob(['\uFEFF' + fileContent], { type: mimeType });
    const link = document.createElement('a');
    link.href = URL.createObjectURL(blob);
    link.download = fileName;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  // Filter sellers based on search term
  const filteredSellers = sellers.filter(s => {
    const searchLower = searchTerm.toLowerCase();
    return (
      (s.name || '').toLowerCase().includes(searchLower) ||
      (s.code || '').toLowerCase().includes(searchLower) ||
      (s.contactPerson || '').toLowerCase().includes(searchLower) ||
      (s.email || '').toLowerCase().includes(searchLower) ||
      (s.mobile || '').toLowerCase().includes(searchLower) ||
      (s.ifscCode || '').toLowerCase().includes(searchLower) ||
      (s.swiftCode || '').toLowerCase().includes(searchLower)
    );
  });

  // Calculate statistics
  const totalSellers = sellers.length;
  const activeSellers = sellers.filter(s => s.status === 'Active').length;
  const withBankSellers = sellers.filter(s => s.bankName && s.accountNo).length;

  // Mask account number to match screenshot (e.g. HDFC BANK ••5678)
  const maskAccountNo = (bankName, accountNo) => {
    if (!bankName || !accountNo) return '—';
    const cleanNum = accountNo.toString().trim();
    const lastFour = cleanNum.slice(-4);
    return `${bankName} ••${lastFour}`;
  };

  // Get first letters of company name for initial avatar
  const getInitials = (name) => {
    if (!name) return 'SE';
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
            <Building2 className="h-5.5 w-5.5" />
          </div>
          <div>
            <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-slate-800">Sellers</h1>
            <p className="text-xs sm:text-sm text-slate-500 mt-0.5">Manage your company/seller entities used as the 'From' party on Invoices.</p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {/* Export button */}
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
            New Seller
          </button>
        </div>
      </div>

      {/* Row 1: Top Widgets */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
        
        {/* Total Sellers */}
        <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-2xs flex justify-between items-center">
          <div className="space-y-1">
            <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Total Sellers</p>
            <p className="text-2xl font-bold text-slate-800">{totalSellers}</p>
          </div>
          <div className="h-11 w-11 bg-emerald-50 rounded-xl flex items-center justify-center text-emerald-600">
            <Building2 className="h-5.5 w-5.5" />
          </div>
        </div>

        {/* Active Sellers */}
        <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-2xs flex justify-between items-center">
          <div className="space-y-1">
            <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Active</p>
            <p className="text-2xl font-bold text-slate-800">{activeSellers}</p>
          </div>
          <div className="h-11 w-11 bg-emerald-50 rounded-xl flex items-center justify-center text-emerald-600">
            <Building2 className="h-5.5 w-5.5" />
          </div>
        </div>

        {/* With Bank Details */}
        <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-2xs flex justify-between items-center">
          <div className="space-y-1">
            <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">With Bank Details</p>
            <p className="text-2xl font-bold text-slate-800">{withBankSellers}</p>
          </div>
          <div className="h-11 w-11 bg-sky-50 rounded-xl flex items-center justify-center text-sky-500">
            <CreditCard className="h-5.5 w-5.5" />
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
              placeholder="Search by company, code, contact..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full pl-9 pr-4 py-2 bg-white border border-slate-200 rounded-lg text-xs focus:outline-none focus:ring-1 focus:ring-emerald-700 text-slate-700 placeholder-slate-400"
            />
          </div>
        </div>

        {/* Sellers Data Table */}
        <div className="overflow-x-auto">
          {filteredSellers.length === 0 ? (
            <div className="p-12 text-center text-slate-400 space-y-2">
              <Building2 className="h-8 w-8 mx-auto text-slate-300" />
              <p className="text-xs font-medium">No company profiles match your search criteria.</p>
            </div>
          ) : (
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="bg-slate-50 text-slate-400 font-bold border-b border-slate-150 uppercase tracking-wider">
                  <th className="py-3 px-5">Company</th>
                  <th className="py-3 px-5">Contact</th>
                  <th className="py-3 px-5">Location</th>
                  <th className="py-3 px-5">Tax / Export Info</th>
                  <th className="py-3 px-5">Bank Details</th>
                  <th className="py-3 px-5">Status</th>
                  <th className="py-3 px-5 text-right"></th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredSellers.map((s) => {
                  const companyInitials = getInitials(s.name);
                  const isInactive = s.status === 'Inactive';
                  
                  return (
                    <tr key={s.code} className="hover:bg-slate-50/50 transition-colors">
                      {/* Company name & code */}
                      <td className="py-4.5 px-5">
                        <div className="flex items-center gap-3">
                          <div className="h-9 w-9 rounded-full bg-emerald-50 text-emerald-700 flex items-center justify-center font-bold text-xs shrink-0 border border-emerald-100">
                            {companyInitials}
                          </div>
                          <div className="flex flex-col">
                            <span className="font-bold text-slate-800 text-sm leading-tight">{s.name}</span>
                            <span className="text-[10px] text-slate-400 mt-1 font-mono font-semibold">{s.code}</span>
                          </div>
                        </div>
                      </td>

                      {/* Contact details */}
                      <td className="py-4.5 px-5">
                        <div className="flex flex-col gap-0.5">
                          <span className="font-semibold text-slate-700">{s.contactPerson || '—'}</span>
                          {s.email && (
                            <span className="text-[10px] text-slate-400 flex items-center gap-1">
                              <Mail className="h-3 w-3 text-slate-300" /> {s.email}
                            </span>
                          )}
                          {s.mobile && (
                            <span className="text-[10px] text-slate-400 flex items-center gap-1">
                              <Phone className="h-3 w-3 text-slate-300" /> {s.mobile}
                            </span>
                          )}
                        </div>
                      </td>

                      {/* Location */}
                      <td className="py-4.5 px-5">
                        <div className="flex items-center gap-1 text-slate-600 font-medium">
                          <MapPin className="h-3.5 w-3.5 text-slate-400 shrink-0" />
                          <span>{s.city ? `${s.city}, ${s.country || 'India'}` : '—'}</span>
                        </div>
                      </td>

                      {/* Tax info */}
                      <td className="py-4.5 px-5">
                        <div className="flex flex-col gap-1 font-mono">
                          {s.gstin ? (
                            <span className="text-[9px] bg-slate-100 text-slate-600 font-bold px-1.5 py-0.5 rounded border border-slate-150 w-fit">
                              GST: {s.gstin}
                            </span>
                          ) : (
                            <span className="text-slate-400">—</span>
                          )}
                          {s.iec && (
                            <span className="text-[9px] text-slate-500">
                              IEC: <strong className="text-slate-600 font-semibold">{s.iec}</strong>
                            </span>
                          )}
                          {s.adCode && (
                            <span className="text-[9px] text-slate-500">
                              AD: <strong className="text-slate-600 font-semibold">{s.adCode}</strong>
                            </span>
                          )}
                        </div>
                      </td>

                      {/* Bank Details */}
                      <td className="py-4.5 px-5">
                        <div className="flex items-center gap-1.5 text-slate-600 font-semibold">
                          <CreditCard className="h-3.5 w-3.5 text-slate-400 shrink-0" />
                          <span>{maskAccountNo(s.bankName, s.accountNo)}</span>
                        </div>
                        {(s.ifscCode || s.swiftCode) && (
                          <div className="text-[10px] text-slate-400 font-mono mt-0.5 ml-5 flex flex-wrap gap-x-2">
                            {s.ifscCode && <span>IFSC: {s.ifscCode}</span>}
                            {s.swiftCode && <span>SWIFT: {s.swiftCode}</span>}
                          </div>
                        )}
                      </td>

                      {/* Status */}
                      <td className="py-4.5 px-5">
                        <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[10px] font-bold border ${
                          isInactive 
                            ? 'text-slate-500 bg-slate-50 border-slate-200' 
                            : 'text-emerald-700 bg-emerald-50 border-emerald-200'
                        }`}>
                          <span className={`w-1.5 h-1.5 rounded-full bg-current mr-1 ${isInactive ? 'bg-slate-400' : 'bg-emerald-500'}`}></span>
                          {s.status || 'Active'}
                        </span>
                      </td>

                      {/* Actions */}
                      <td className="py-4.5 px-5 text-right">
                        <div className="inline-flex items-center gap-1">
                          <button
                            onClick={() => onEdit(s)}
                            className="p-1.5 hover:bg-amber-50 hover:text-amber-700 text-slate-400 rounded-md transition-colors"
                            title="Edit Profile"
                          >
                            <Edit2 className="h-4 w-4" />
                          </button>
                          <button
                            onClick={() => onDelete(s.code)}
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
          <span>Showing {filteredSellers.length} of {sellers.length} records</span>
          <span>Last updated: {new Date().toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit', hour12: false })}</span>
        </div>

      </div>
    </div>
  );
}
