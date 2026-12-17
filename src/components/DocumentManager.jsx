import React, { useState } from 'react';
import { Plus, Search, Eye, Edit2, Trash2, Calendar, FileText, Download, FileDown, Printer, Mail, Banknote, FileCheck, FileSignature } from 'lucide-react';

export default function DocumentManager({
  type,
  title,
  subtitle,
  documents,
  onNew,
  onEdit,
  onDelete,
  onGeneratePDF,
  onOpenPdfEditor
}) {
  const [searchTerm, setSearchTerm] = useState('');
  const [showExportDropdown, setShowExportDropdown] = useState(false);

  // Filter documents based on type and search query
  const filteredDocs = documents.filter(doc => {
    if (doc.docType !== type) return false;
    
    const searchLower = searchTerm.toLowerCase();
    
    // Check document number
    const docNo = (doc.docNumber || doc.inv_number || doc.ci_inv_number || doc.po_number || '').toLowerCase();
    if (docNo.includes(searchLower)) return true;
    
    // Check customer name
    const customer = (doc.buyerName || doc.b_name || doc.ci_b_name || doc.po_v_name || doc.pl_b_name || '').toLowerCase();
    if (customer.includes(searchLower)) return true;

    return false;
  });

  const getStatusColor = (status) => {
    switch (status?.toLowerCase()) {
      case 'completed':
      case 'paid':
        return 'bg-emerald-500/10 text-emerald-500 border-emerald-500/20 dark:bg-emerald-500/10 dark:text-emerald-400 dark:border-emerald-500/25';
      case 'pending':
      case 'sent':
        return 'bg-blue-500/10 text-blue-500 border-blue-500/20 dark:bg-blue-500/10 dark:text-blue-400 dark:border-blue-500/25';
      default: // Draft
        return 'bg-amber-500/10 text-amber-500 border-amber-500/20 dark:bg-amber-500/10 dark:text-amber-400 dark:border-amber-500/25';
    }
  };

  const getDocDateRaw = (doc) => {
    return doc.date || doc.inv_date || doc.ci_inv_date || doc.po_date || doc.pl_inv_date || '';
  };

  const formatDateStr = (dateStr) => {
    if (!dateStr) return '—';
    const parts = dateStr.split('-');
    if (parts.length === 3) {
      const year = parts[0];
      const monthIndex = parseInt(parts[1], 10) - 1;
      const day = parseInt(parts[2], 10);
      
      const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
      if (monthIndex >= 0 && monthIndex < 12) {
        return `${day} ${months[monthIndex]} ${year}`;
      }
    }
    return dateStr;
  };

  const getDocNo = (doc) => {
    return doc.docNumber || doc.inv_number || doc.ci_inv_number || doc.po_number || 'N/A';
  };

  const getCustomerInfo = (doc) => {
    const name = doc.buyerName || doc.b_name || doc.ci_b_name || doc.po_v_name || doc.pl_b_name || 'N/A';
    const contact = doc.b_contact || doc.ci_s_contact || doc.po_v_contact || doc.pl_s_contact || '';
    const address = doc.b_address || doc.ci_b_address || doc.po_v_address || doc.pl_b_address || '';
    return { name, contact, address };
  };

  const getShipmentInfo = (doc) => {
    const method = doc.dispatch || doc.po_ship_method || doc.pl_pre_carriage || doc.pl_vessel || 'Sea';
    const detail = doc.port_load || doc.po_ship_term || doc.pl_port_load || '';
    return { method, detail };
  };

  const handleExport = (format) => {
    const headers = type === 'packing' 
      ? ['Document #', 'Date', 'Customer', 'Address', 'Packages', 'Net Weight (kg)', 'Gross Weight (kg)', 'Shipment Method', 'Shipment Detail', 'Status']
      : ['Document #', 'Date', 'Customer/Vendor', 'Address', 'Amount', 'Due Date', 'Shipment Method', 'Shipment Detail', 'Status'];
    
    const allDocs = documents.filter(doc => doc.docType === type);
    const rows = allDocs.map(doc => {
      const cust = getCustomerInfo(doc);
      const shipment = getShipmentInfo(doc);
      const docNo = getDocNo(doc);
      const date = getDocDateRaw(doc);
      const status = doc.status || 'Draft';
      
      if (type === 'packing') {
        return [
          docNo,
          date,
          cust.name,
          cust.address,
          `${doc.totalPackages || 0} pkgs`,
          doc.totalNetWeight || 0,
          doc.totalGrossWeight || 0,
          doc.pl_pre_carriage || doc.pl_vessel || 'Road',
          doc.pl_port_load || 'Mumbai Port',
          status
        ];
      } else {
        const amount = Number(doc.grandTotal || doc.po_grandTotal || doc.ci_grandTotal || doc.grid_grandTotal || 0);
        const dueDate = doc.del_date || doc.po_del_date || doc.ci_del_date || '';
        return [
          docNo,
          date,
          cust.name,
          cust.address,
          amount,
          dueDate,
          shipment.method,
          shipment.detail,
          status
        ];
      }
    });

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
                  <x:Name>${title.slice(0, 30).replace(/[:\\\?\*\/\[\]]/g, '')}</x:Name>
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
      fileName = `${title.replace(/\s+/g, '_')}_Export.xls`;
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
      fileName = `${title.replace(/\s+/g, '_')}_Export.csv`;
    }
    
    const blob = new Blob(['\uFEFF' + fileContent], { type: mimeType });
    const link = document.createElement('a');
    link.href = URL.createObjectURL(blob);
    link.download = fileName;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  // Card math
  const totalValue = filteredDocs.reduce((sum, d) => sum + (parseFloat(d.grandTotal || d.po_grandTotal || d.ci_grandTotal || d.grid_grandTotal || 0) || 0), 0);
  const completedCount = filteredDocs.filter(d => d.status === 'Paid' || d.status === 'Completed').length;
  const pendingCount = filteredDocs.filter(d => !d.status || d.status === 'Draft' || d.status === 'Pending' || d.status === 'Sent').length;
  const defaultCurrencySymbol = filteredDocs[0]?.currencySymbol || '$';
  const formattedTotalValue = defaultCurrencySymbol + totalValue.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 });

  return (
    <div className="space-y-6 animate-fade-in">
      {/* Header section */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-slate-800 dark:text-slate-100 flex items-center gap-2">
            <span className="p-1.5 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-600 dark:text-emerald-400 rounded-lg"><FileText className="h-5 w-5" /></span>
            {title}
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">{subtitle}</p>
        </div>
        <div className="flex items-center gap-2">
          <div className="relative">
            <button
              onClick={() => setShowExportDropdown(!showExportDropdown)}
              className="inline-flex items-center justify-center gap-2 border border-slate-200 dark:border-[#0c4a35] bg-white dark:bg-[#072a1e]/40 hover:bg-slate-50 dark:hover:bg-[#072a1e]/60 text-slate-700 dark:text-slate-200 font-medium text-sm px-4 py-2.5 rounded-lg shadow-xs transition-colors cursor-pointer"
            >
              <Download className="h-4 w-4" />
              Export
              <span className="text-[10px] opacity-70">▼</span>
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
            className="inline-flex items-center justify-center gap-2 bg-emerald-700 hover:bg-emerald-800 text-white font-medium text-sm px-4 py-2.5 rounded-lg shadow-xs transition-colors"
          >
            <Plus className="h-4 w-4" />
            New {title}
          </button>
        </div>
      </div>

      {/* Stats Quick Info */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        {/* Card 1: Total Documents */}
        <div className="bg-white dark:bg-[#072a1e]/30 p-4.5 rounded-xl border border-slate-150 dark:border-[#0c4a35] shadow-2xs flex items-center justify-between transition-all">
          <div className="space-y-1 text-left min-w-0">
            <p className="text-[10px] font-bold text-slate-400 dark:text-emerald-400/50 uppercase tracking-wider truncate">Total Documents</p>
            <p className="text-xl sm:text-2xl font-bold text-slate-700 dark:text-white mt-1 leading-none">{filteredDocs.length}</p>
          </div>
          <div className="p-2.5 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-600 dark:text-emerald-400 border border-emerald-100 dark:border-emerald-900/30 rounded-lg flex items-center justify-center shrink-0">
            <FileText className="h-5 w-5" />
          </div>
        </div>

        {/* Card 2: Total Value */}
        <div className="bg-white dark:bg-[#072a1e]/30 p-4.5 rounded-xl border border-slate-150 dark:border-[#0c4a35] shadow-2xs flex items-center justify-between transition-all">
          <div className="space-y-1 text-left min-w-0">
            <p className="text-[10px] font-bold text-slate-400 dark:text-emerald-400/50 uppercase tracking-wider truncate">Total Value</p>
            <p className="text-xl sm:text-2xl font-bold text-slate-700 dark:text-white mt-1 leading-none truncate">{formattedTotalValue}</p>
          </div>
          <div className="p-2.5 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-600 dark:text-emerald-400 border border-emerald-100 dark:border-emerald-900/30 rounded-lg flex items-center justify-center shrink-0">
            <Banknote className="h-5 w-5" />
          </div>
        </div>

        {/* Card 3: Paid / Completed */}
        <div className="bg-white dark:bg-[#072a1e]/30 p-4.5 rounded-xl border border-slate-150 dark:border-[#0c4a35] shadow-2xs flex items-center justify-between transition-all">
          <div className="space-y-1 text-left min-w-0">
            <p className="text-[10px] font-bold text-slate-400 dark:text-emerald-400/50 uppercase tracking-wider truncate">Paid / Completed</p>
            <p className="text-xl sm:text-2xl font-bold text-slate-700 dark:text-white mt-1 leading-none">{completedCount}</p>
          </div>
          <div className="p-2.5 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-600 dark:text-emerald-400 border border-emerald-100 dark:border-emerald-900/30 rounded-lg flex items-center justify-center shrink-0">
            <FileCheck className="h-5 w-5" />
          </div>
        </div>

        {/* Card 4: Pending */}
        <div className="bg-white dark:bg-[#072a1e]/30 p-4.5 rounded-xl border border-slate-150 dark:border-[#0c4a35] shadow-2xs flex items-center justify-between transition-all">
          <div className="space-y-1 text-left min-w-0">
            <p className="text-[10px] font-bold text-slate-400 dark:text-emerald-400/50 uppercase tracking-wider truncate">Pending</p>
            <p className="text-xl sm:text-2xl font-bold text-slate-700 dark:text-white mt-1 leading-none">{pendingCount}</p>
          </div>
          <div className="p-2.5 bg-amber-50 dark:bg-amber-950/40 text-amber-600 dark:text-amber-400 border border-amber-100 dark:border-amber-900/30 rounded-lg flex items-center justify-center shrink-0">
            <Calendar className="h-5 w-5" />
          </div>
        </div>
      </div>

      {/* Main Table Card */}
      <div className="bg-white dark:bg-[#05251a]/30 border border-slate-200 dark:border-[#0c4a35] rounded-xl shadow-xs overflow-hidden w-full">
        {/* Table Filter Header */}
        <div className="p-4 border-b border-slate-100 dark:border-[#0c4a35] flex flex-col md:flex-row md:items-center gap-4 bg-slate-50/50 dark:bg-[#072a1e]/20">
          <div className="relative flex-1 max-w-md">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
            <input
              type="text"
              placeholder={`Search ${title.toLowerCase()}s...`}
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full pl-9 pr-4 py-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-[#0c4a35] rounded-lg text-sm text-slate-700 dark:text-slate-200 placeholder-slate-400 focus:outline-none focus:ring-1 focus:ring-emerald-600 focus:border-emerald-600 shadow-3xs"
            />
          </div>
        </div>

        {/* Table Content - w-full overflow-hidden prevents horizontal scrollbars */}
        <div className="w-full overflow-hidden">
          {filteredDocs.length === 0 ? (
            <div className="p-12 text-center flex flex-col items-center justify-center">
              <div className="h-12 w-12 bg-slate-50 dark:bg-[#072a1e]/40 text-slate-400 dark:text-emerald-400/50 rounded-full flex items-center justify-center mb-4">
                <FileText className="h-6 w-6" />
              </div>
              <p className="text-sm font-semibold text-slate-700 dark:text-slate-350">No {title.toLowerCase()}s found</p>
              <p className="text-xs text-slate-400 dark:text-slate-505 mt-1">Get started by creating a new document above.</p>
            </div>
          ) : (
            <table className="w-full text-left border-collapse table-auto">
              <thead>
                <tr className="bg-slate-50 dark:bg-[#072a1e]/40 border-b border-slate-100 dark:border-[#0c4a35] text-[10px] font-bold text-slate-400 dark:text-emerald-400/50 uppercase tracking-wider">
                  <th className="py-3 px-3 w-8 text-center">
                    <input 
                      type="checkbox" 
                      className="rounded border-slate-300 dark:border-slate-700 text-emerald-600 focus:ring-emerald-500 bg-white dark:bg-slate-900 h-3.5 w-3.5 cursor-pointer"
                      readOnly
                    />
                  </th>
                  <th className="py-3 px-3 w-[18%]">Document #</th>
                  <th className="py-3 px-3 w-[26%]">{type === 'purchase' ? 'Vendor' : 'Customer'}</th>
                  {type === 'packing' ? (
                    <>
                      <th className="py-3 px-3 w-[12%]">Packages</th>
                      <th className="py-3 px-3 w-[16%]">Net / Gross Weight</th>
                      <th className="py-3 px-3 w-[16%]">Shipment</th>
                    </>
                  ) : (
                    <>
                      <th className="py-3 px-3 w-[13%]">Amount</th>
                      <th className="py-3 px-3 w-[13%]">Due Date</th>
                      <th className="py-3 px-3 w-[18%]">Shipment</th>
                    </>
                  )}
                  <th className="py-3 px-3 w-[10%]">Status</th>
                  <th className={`py-3 px-3 ${type === 'local' ? 'w-[215px]' : 'w-[185px]'} text-right`}>Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-[#0c4a35]/40 text-sm">
                {filteredDocs.map((doc) => {
                  const docNo = getDocNo(doc);
                  const cust = getCustomerInfo(doc);
                  const status = doc.status || 'Draft';
                  const rawDate = getDocDateRaw(doc);
                  const dueDate = doc.del_date || doc.po_del_date || doc.ci_del_date || doc.pl_del_date || '';
                  const shipment = getShipmentInfo(doc);
                  
                  return (
                    <tr key={doc.id} className="hover:bg-slate-50/50 dark:hover:bg-[#0c4a35]/20 border-b border-slate-100 dark:border-[#0c4a35]/50 transition-colors">
                      <td className="py-3 px-3 w-8 text-center">
                        <input 
                          type="checkbox" 
                          className="rounded border-slate-305 dark:border-slate-700 text-emerald-600 focus:ring-emerald-500 bg-white dark:bg-slate-900 h-3.5 w-3.5 cursor-pointer"
                          readOnly
                        />
                      </td>
                      <td className="py-3 px-3 w-[18%] font-medium text-slate-800 dark:text-slate-200">
                        <div className="flex items-center gap-2 min-w-0">
                          <div className="p-1.5 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-600 dark:text-emerald-400 rounded-lg shrink-0">
                            <FileText className="h-4 w-4" />
                          </div>
                          <div className="flex flex-col min-w-0">
                            <span className="font-semibold text-slate-700 dark:text-slate-100 truncate block">{docNo}</span>
                            <span className="text-[10px] text-slate-400 dark:text-slate-500 truncate block mt-0.5">
                              {formatDateStr(rawDate)}
                            </span>
                          </div>
                        </div>
                      </td>
                      <td className="py-3 px-3 w-[26%]">
                        <div className="flex flex-col min-w-0">
                          <span className="font-medium text-slate-700 dark:text-slate-200 leading-tight truncate block max-w-[150px] sm:max-w-[200px] md:max-w-[240px]">{cust.name}</span>
                          {cust.address && (
                            <span className="text-xs text-slate-400 dark:text-slate-500 truncate block max-w-[150px] sm:max-w-[200px] md:max-w-[240px] mt-0.5">{cust.address}</span>
                          )}
                        </div>
                      </td>
                      {type === 'packing' ? (
                        <>
                          <td className="py-3 px-3 w-[12%] font-medium text-slate-600 dark:text-slate-300 truncate">
                            {doc.totalPackages || 0} pkgs
                          </td>
                          <td className="py-3 px-3 w-[16%] text-slate-600 dark:text-slate-300 truncate">
                            {Number(doc.totalNetWeight || 0).toFixed(0)} / {Number(doc.totalGrossWeight || 0).toFixed(0)} kg
                          </td>
                          <td className="py-3 px-3 w-[16%] text-slate-500 dark:text-slate-400">
                            <div className="flex flex-col text-xs min-w-0">
                              <span className="truncate">{doc.pl_pre_carriage || doc.pl_vessel || 'Road'}</span>
                              <span className="text-slate-400 dark:text-slate-505 truncate">{doc.pl_port_load || 'Mumbai Port'}</span>
                            </div>
                          </td>
                        </>
                      ) : (
                        <>
                          <td className="py-3 px-3 w-[13%] font-semibold text-slate-700 dark:text-slate-200 truncate">
                            {doc.currencySymbol || doc.currency?.split('|')[1] || '$'}
                            {Number(doc.grandTotal || doc.po_grandTotal || doc.ci_grandTotal || doc.grid_grandTotal || 0).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                          </td>
                          <td className="py-3 px-3 w-[13%] text-slate-600 dark:text-slate-300 truncate">
                            {dueDate ? formatDateStr(dueDate) : '—'}
                          </td>
                          <td className="py-3 px-3 w-[18%] text-slate-500 dark:text-slate-400">
                            <div className="flex flex-col text-xs min-w-0">
                              <span className="truncate">{shipment.method || 'Sea'}</span>
                              {shipment.detail && (
                                <span className="text-slate-400 dark:text-slate-550 truncate">{shipment.detail}</span>
                              )}
                            </div>
                          </td>
                        </>
                      )}
                      <td className="py-3 px-3 w-[10%]">
                        <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-semibold border shrink-0 ${getStatusColor(status)}`}>
                          <span className="w-1.5 h-1.5 rounded-full bg-current mr-1.5 shrink-0"></span>
                          {status}
                        </span>
                      </td>
                      <td className={`py-3 px-3 ${type === 'local' ? 'w-[215px]' : 'w-[185px]'} text-right`}>
                        <div className="flex items-center justify-end gap-0.5 shrink-0">
                          <button
                            onClick={() => onGeneratePDF(doc, 'preview')}
                            className="p-1 text-slate-400 hover:text-slate-600 dark:text-slate-400 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-md transition-colors"
                            title="View Print Preview"
                          >
                            <Eye className="h-4 w-4" />
                          </button>
                          <button
                            onClick={() => onGeneratePDF(doc, 'download')}
                            className="p-1 text-emerald-500 hover:text-emerald-600 dark:text-emerald-400 dark:hover:text-emerald-300 hover:bg-emerald-50 dark:hover:bg-emerald-950/30 rounded-md transition-colors"
                            title={type === 'local' ? 'Download Classic Tax Invoice PDF' : 'Download PDF'}
                          >
                            <Download className="h-4 w-4" />
                          </button>
                          {type === 'local' && (
                            <button
                              onClick={() => onGeneratePDF(doc, 'download-modern')}
                              className="p-1 text-blue-600 hover:text-blue-700 dark:text-blue-400 dark:hover:text-blue-300 hover:bg-blue-50 dark:hover:bg-blue-950/30 rounded-md transition-colors"
                              title="Download Modern Tax Invoice PDF"
                            >
                              <FileDown className="h-4 w-4" />
                            </button>
                          )}
                          <button
                            onClick={() => onGeneratePDF(doc, 'print')}
                            className="p-1 text-slate-400 hover:text-slate-600 dark:text-slate-400 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-md transition-colors"
                            title="Print Document"
                          >
                            <Printer className="h-4 w-4" />
                          </button>
                          <button
                            onClick={() => onOpenPdfEditor && onOpenPdfEditor(doc)}
                            className="p-1 text-indigo-500 hover:text-indigo-600 dark:text-indigo-400 dark:hover:text-indigo-300 hover:bg-indigo-50 dark:hover:bg-indigo-950/30 rounded-md transition-colors"
                            title="Open in PDF Editor (Add Floating Signature)"
                          >
                            <FileSignature className="h-4 w-4" />
                          </button>
                          <button
                            onClick={() => onGeneratePDF(doc, 'email')}
                            className="p-1 text-cyan-500 hover:text-cyan-600 dark:text-cyan-400 dark:hover:text-cyan-300 hover:bg-cyan-50 dark:hover:bg-cyan-950/30 rounded-md transition-colors"
                            title="Send via Email"
                          >
                            <Mail className="h-4 w-4" />
                          </button>
                          <button
                            onClick={() => onEdit(doc)}
                            className="p-1 text-slate-400 hover:text-slate-600 dark:text-slate-400 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-md transition-colors"
                            title="Edit Document"
                          >
                            <Edit2 className="h-4 w-4" />
                          </button>
                          <button
                            onClick={() => onDelete(doc.id)}
                            className="p-1 text-rose-500 hover:text-rose-600 dark:text-rose-400 dark:hover:text-rose-300 hover:bg-rose-50 dark:hover:bg-rose-950/30 rounded-md transition-colors"
                            title="Delete Document"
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
        <div className="px-5 py-3 border-t border-slate-100 dark:border-[#0c4a35] flex items-center justify-between text-[10px] text-slate-400 dark:text-emerald-400/55 font-bold uppercase">
          <span>Showing {filteredDocs.length} of {documents.filter(d => d.docType === type).length} records</span>
          <span>Last updated: {new Date().toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit', hour12: false })}</span>
        </div>
      </div>
    </div>
  );
}
