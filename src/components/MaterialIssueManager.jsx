import React, { useState } from 'react';
import {
  ArrowLeftRight, Users, IndianRupee, ClipboardList, Search,
  Download, Plus, Edit2, Trash2, Calendar, Printer, CheckCircle,
  Clock, Layers, PackageCheck
} from 'lucide-react';

export default function MaterialIssueManager({
  issues = [],
  onNew,
  onEdit,
  onDelete,
  onPrintSlip,
  onSettle
}) {
  const [activeSubTab, setActiveSubTab] = useState('challans'); // 'challans' | 'vendor-wip'
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState('All');
  const [showExportDropdown, setShowExportDropdown] = useState(false);

  const handleExport = (format) => {
    const headers = [
      'Issue Code', 'Date', 'Vendor', 'Vendor Phone', 'Target Product',
      'Expected Output', 'Materials Issued', 'Total Value (INR)', 'Status', 'Notes'
    ];
    const rows = issues.map(iss => [
      iss.issueCode || '',
      iss.date || '',
      iss.vendorName || '',
      iss.vendorPhone || '',
      iss.targetProductName || 'General Job Work',
      iss.expectedOutputQty ? `${iss.expectedOutputQty} ${iss.targetProductUnit || 'PCS'}` : '—',
      (iss.items || []).map(i => `${i.materialName} (${i.qty} ${i.baseUnit})`).join('; '),
      Number(iss.totalValue || 0).toFixed(2),
      iss.status || 'Issued',
      iss.notes || ''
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
            <thead><tr>${headers.map(h => `<th>${h}</th>`).join('')}</tr></thead>
            <tbody>
              ${rows.map(r => `<tr>${r.map(v => `<td>${String(v ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')}</td>`).join('')}</tr>`).join('')}
            </tbody>
          </table>
        </body>
        </html>
      `;
      mimeType = 'application/vnd.ms-excel;charset=utf-8;';
      fileName = 'Material_Issues_Export.xls';
    } else {
      fileContent = [
        headers.join(','),
        ...rows.map(row =>
          row.map(val => {
            const s = String(val ?? '');
            return (s.includes(',') || s.includes('"') || s.includes('\n')) ? `"${s.replace(/"/g, '""')}"` : s;
          }).join(',')
        )
      ].join('\r\n');
      mimeType = 'text/csv;charset=utf-8;';
      fileName = 'Material_Issues_Export.csv';
    }

    const blob = new Blob(['\uFEFF' + fileContent], { type: mimeType });
    const link = document.createElement('a');
    link.href = URL.createObjectURL(blob);
    link.download = fileName;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  // Filtered Challans
  const filteredIssues = issues.filter(iss => {
    const matchesStatus = statusFilter === 'All' || (iss.status || 'Issued') === statusFilter;
    if (!matchesStatus) return false;

    const q = searchTerm.toLowerCase();
    const matchesItem = (iss.items || []).some(i =>
      (i.materialName || '').toLowerCase().includes(q) ||
      (i.rawMaterialCode || '').toLowerCase().includes(q)
    );
    return (
      (iss.issueCode || '').toLowerCase().includes(q) ||
      (iss.vendorName || '').toLowerCase().includes(q) ||
      (iss.targetProductName || '').toLowerCase().includes(q) ||
      (iss.notes || '').toLowerCase().includes(q) ||
      matchesItem
    );
  });

  // Aggregate active ('Issued') materials held per Vendor for Vendor WIP Summary view
  const activeIssued = issues.filter(iss => iss.status === 'Issued');
  const vendorWipMap = {};
  activeIssued.forEach(iss => {
    const vName = iss.vendorName || 'Unknown Vendor';
    if (!vendorWipMap[vName]) {
      vendorWipMap[vName] = {
        vendorName: vName,
        vendorPhone: iss.vendorPhone || '',
        challanCount: 0,
        totalValue: 0,
        materials: {}
      };
    }
    vendorWipMap[vName].challanCount += 1;
    vendorWipMap[vName].totalValue += Number(iss.totalValue) || 0;
    (iss.items || []).forEach(it => {
      const key = it.rawMaterialCode || it.materialName;
      if (!vendorWipMap[vName].materials[key]) {
        vendorWipMap[vName].materials[key] = {
          code: it.rawMaterialCode,
          name: it.materialName,
          unit: it.baseUnit || 'METERS',
          qty: 0,
          value: 0
        };
      }
      const q = Number(it.qty) || 0;
      const c = Number(it.unitCost) || 0;
      vendorWipMap[vName].materials[key].qty += q;
      vendorWipMap[vName].materials[key].value += q * c;
    });
  });

  const vendorWipList = Object.values(vendorWipMap).filter(v => {
    if (!searchTerm) return true;
    const q = searchTerm.toLowerCase();
    const matMatch = Object.values(v.materials).some(m =>
      (m.name || '').toLowerCase().includes(q) || (m.code || '').toLowerCase().includes(q)
    );
    return v.vendorName.toLowerCase().includes(q) || matMatch;
  });

  // KPI Metrics
  const totalChallans = issues.length;
  const activeCount = activeIssued.length;
  const activeWipValue = activeIssued.reduce((s, iss) => s + (Number(iss.totalValue) || 0), 0);
  const activeVendorCount = Object.keys(vendorWipMap).length;

  const formatDate = (dateStr) => {
    if (!dateStr) return '—';
    const parts = dateStr.split('-');
    if (parts.length === 3) {
      const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
      return `${parseInt(parts[2], 10)} ${months[parseInt(parts[1], 10) - 1] || parts[1]} ${parts[0]}`;
    }
    return dateStr;
  };

  return (
    <div className="space-y-6 animate-fade-in">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="h-10 w-10 bg-emerald-50 text-emerald-700 rounded-xl flex items-center justify-center">
            <ArrowLeftRight className="h-5.5 w-5.5" />
          </div>
          <div>
            <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-slate-800">Material Issues (Job Work)</h1>
            <p className="text-xs sm:text-sm text-slate-500 mt-0.5">
              Issue small raw material quantities to different vendors, monitor active Vendor WIP, and print issue slips.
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
                  onClick={() => { handleExport('excel'); setShowExportDropdown(false); }}
                  className="w-full text-left px-3 py-2 text-slate-700 dark:text-slate-200 hover:bg-slate-50 font-medium cursor-pointer"
                >
                  Export to Excel
                </button>
                <button
                  type="button"
                  onClick={() => { handleExport('csv'); setShowExportDropdown(false); }}
                  className="w-full text-left px-3 py-2 text-slate-700 dark:text-slate-200 hover:bg-slate-50 font-medium border-t border-slate-100 cursor-pointer"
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
            New Material Issue
          </button>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
        <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-2xs flex justify-between items-center">
          <div className="space-y-1">
            <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Total Challans</p>
            <p className="text-2xl font-bold text-slate-800">{totalChallans}</p>
          </div>
          <div className="h-11 w-11 bg-sky-50 rounded-xl flex items-center justify-center text-sky-500">
            <ClipboardList className="h-5.5 w-5.5" />
          </div>
        </div>

        <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-2xs flex justify-between items-center">
          <div className="space-y-1">
            <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Active Issues (WIP)</p>
            <p className="text-2xl font-bold text-amber-600">{activeCount}</p>
          </div>
          <div className="h-11 w-11 bg-amber-50 rounded-xl flex items-center justify-center text-amber-500">
            <Clock className="h-5.5 w-5.5" />
          </div>
        </div>

        <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-2xs flex justify-between items-center">
          <div className="space-y-1">
            <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Material Value With Vendors</p>
            <p className="text-2xl font-bold text-emerald-700">₹{activeWipValue.toFixed(2)}</p>
          </div>
          <div className="h-11 w-11 bg-emerald-50 rounded-xl flex items-center justify-center text-emerald-600">
            <IndianRupee className="h-5.5 w-5.5" />
          </div>
        </div>

        <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-2xs flex justify-between items-center">
          <div className="space-y-1">
            <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Active Vendors</p>
            <p className="text-2xl font-bold text-slate-800">{activeVendorCount}</p>
          </div>
          <div className="h-11 w-11 bg-sky-50 rounded-xl flex items-center justify-center text-sky-500">
            <Users className="h-5.5 w-5.5" />
          </div>
        </div>
      </div>

      {/* Main Content Card */}
      <div className="bg-white border border-slate-200 rounded-xl shadow-2xs overflow-hidden">
        {/* Toolbar with View Switcher */}
        <div className="p-4 border-b border-slate-100 bg-slate-50/50 flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div className="inline-flex rounded-lg border border-slate-200 bg-white p-0.5 text-xs font-bold self-start">
            <button
              type="button"
              onClick={() => setActiveSubTab('challans')}
              className={`px-3 py-1.5 rounded-md transition-colors cursor-pointer ${
                activeSubTab === 'challans' ? 'bg-sidebar text-white' : 'text-slate-500 hover:text-slate-700'
              }`}
            >
              Issue Challans ({filteredIssues.length})
            </button>
            <button
              type="button"
              onClick={() => setActiveSubTab('vendor-wip')}
              className={`px-3 py-1.5 rounded-md transition-colors cursor-pointer ${
                activeSubTab === 'vendor-wip' ? 'bg-sidebar text-white' : 'text-slate-500 hover:text-slate-700'
              }`}
            >
              Vendor WIP Balances ({vendorWipList.length})
            </button>
          </div>

          <div className="flex items-center gap-2 flex-wrap flex-1 md:justify-end">
            <div className="relative flex-1 max-w-xs">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400 pointer-events-none" />
              <input
                type="text"
                placeholder="Search vendor, code, material..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="w-full pl-9 pr-4 py-2 bg-white border border-slate-200 rounded-lg text-xs focus:outline-none focus:ring-1 focus:ring-emerald-700 text-slate-700"
              />
            </div>

            {activeSubTab === 'challans' && (
              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                className="px-3 py-2 bg-white border border-slate-200 rounded-lg text-xs font-medium text-slate-700 focus:outline-none focus:ring-1 focus:ring-emerald-700"
              >
                <option value="All">All Statuses</option>
                <option value="Issued">Issued (Active WIP)</option>
                <option value="Draft">Draft</option>
                <option value="Completed">Completed</option>
              </select>
            )}
          </div>
        </div>

        {/* Sub-tab 1: Issue Challans Table */}
        {activeSubTab === 'challans' ? (
          <div className="overflow-x-auto">
            {filteredIssues.length === 0 ? (
              <div className="p-12 text-center text-slate-400 space-y-2">
                <ArrowLeftRight className="h-8 w-8 mx-auto text-slate-300" />
                <p className="text-xs font-medium">No material issue challans match your search.</p>
              </div>
            ) : (
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="bg-slate-50 text-slate-400 font-bold border-b border-slate-150 uppercase tracking-wider">
                    <th className="py-3 px-5">Challan &amp; Date</th>
                    <th className="py-3 px-5">Vendor / Karigar</th>
                    <th className="py-3 px-5">Raw Materials Issued</th>
                    <th className="py-3 px-5">Target Product</th>
                    <th className="py-3 px-5">Value</th>
                    <th className="py-3 px-5">Status</th>
                    <th className="py-3 px-5 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredIssues.map((iss) => {
                    const isDraft = iss.status === 'Draft';
                    const isCompleted = iss.status === 'Completed';

                    return (
                      <tr key={iss.id || iss.issueCode} className="hover:bg-slate-50/50 transition-colors">
                        <td className="py-4 px-5">
                          <div className="flex flex-col">
                            <span className="font-mono font-bold text-slate-800">{iss.issueCode}</span>
                            <span className="text-[10px] text-slate-400 mt-1 flex items-center gap-1">
                              <Calendar className="h-3 w-3 shrink-0" />
                              {formatDate(iss.date)}
                            </span>
                          </div>
                        </td>

                        <td className="py-4 px-5">
                          <div className="flex flex-col">
                            <span className="font-bold text-slate-800 text-sm">{iss.vendorName}</span>
                            {iss.vendorPhone && (
                              <span className="text-[10px] text-slate-400 mt-0.5 font-mono">{iss.vendorPhone}</span>
                            )}
                          </div>
                        </td>

                        <td className="py-4 px-5">
                          <div className="flex flex-wrap gap-1.5 max-w-md">
                            {(iss.items || []).map((it, idx) => (
                              <span
                                key={idx}
                                className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-slate-50 border border-slate-200 text-[11px] font-medium text-slate-700"
                              >
                                <Layers className="h-3 w-3 text-emerald-600 shrink-0" />
                                <span className="font-semibold">{it.materialName}:</span>
                                <span className="font-mono font-bold text-emerald-700">
                                  {Number(it.qty || 0).toFixed(2)} {it.baseUnit}
                                </span>
                              </span>
                            ))}
                          </div>
                        </td>

                        <td className="py-4 px-5">
                          {iss.status === 'Completed' && iss.settlement ? (
                            <div className="flex flex-col">
                              <span className="font-semibold text-emerald-700">
                                {iss.settlement.receivedProductName || 'Returned / Settled'}
                              </span>
                              <span className="text-[10px] text-slate-500 font-mono">
                                {iss.settlement.receivedQty > 0
                                  ? `+${iss.settlement.receivedQty} ${iss.settlement.receivedProductUnit || 'PCS'} received`
                                  : 'Materials reconciled'}
                              </span>
                            </div>
                          ) : iss.targetProductName ? (
                            <div className="flex flex-col">
                              <span className="font-semibold text-slate-700">{iss.targetProductName}</span>
                              {iss.expectedOutputQty > 0 && (
                                <span className="text-[10px] text-slate-400 font-mono">
                                  Exp: {iss.expectedOutputQty} {iss.targetProductUnit || 'PCS'}
                                </span>
                              )}
                            </div>
                          ) : (
                            <span className="text-[11px] text-slate-400">General Job Work</span>
                          )}
                        </td>

                        <td className="py-4 px-5">
                          <span className="font-mono font-bold text-slate-800">
                            ₹{Number(iss.totalValue || 0).toFixed(2)}
                          </span>
                        </td>

                        <td className="py-4 px-5">
                          <span className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold border ${
                            isCompleted
                              ? 'text-emerald-700 bg-emerald-50 border-emerald-200'
                              : isDraft
                                ? 'text-slate-600 bg-slate-50 border-slate-200'
                                : 'text-amber-700 bg-amber-50 border-amber-200'
                          }`}>
                            {isCompleted ? <CheckCircle className="h-3 w-3" /> : <Clock className="h-3 w-3" />}
                            {iss.status || 'Issued'}
                          </span>
                        </td>

                        <td className="py-4 px-5 text-right">
                          <div className="inline-flex items-center gap-1">
                            {onSettle && iss.status === 'Issued' && (
                              <button
                                onClick={() => onSettle(iss)}
                                className="inline-flex items-center gap-1 px-2 py-1 bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border border-emerald-200 rounded-md text-[10px] font-bold transition-colors cursor-pointer mr-1"
                                title="Receive Finished Goods & Settle Vendor WIP"
                              >
                                <PackageCheck className="h-3.5 w-3.5" />
                                Settle
                              </button>
                            )}
                            {onPrintSlip && (
                              <button
                                onClick={() => onPrintSlip(iss)}
                                className="p-1.5 hover:bg-emerald-50 hover:text-emerald-700 text-slate-400 rounded-md transition-colors cursor-pointer"
                                title="Download / Print Issue Challan PDF"
                              >
                                <Printer className="h-4 w-4" />
                              </button>
                            )}
                            <button
                              onClick={() => onEdit(iss)}
                              className="p-1.5 hover:bg-amber-50 hover:text-amber-700 text-slate-400 rounded-md transition-colors cursor-pointer"
                              title="Edit Issue"
                            >
                              <Edit2 className="h-4 w-4" />
                            </button>
                            <button
                              onClick={() => onDelete(iss.id || iss.issueCode)}
                              className="p-1.5 hover:bg-rose-50 hover:text-rose-700 text-slate-400 rounded-md transition-colors cursor-pointer"
                              title="Delete Issue"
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
        ) : (
          /* Sub-tab 2: Vendor-Wise Active WIP Balances */
          <div className="p-5 grid grid-cols-1 md:grid-cols-2 gap-5">
            {vendorWipList.length === 0 ? (
              <div className="col-span-full py-10 text-center text-slate-400 space-y-2">
                <Users className="h-8 w-8 mx-auto text-slate-300" />
                <p className="text-xs font-medium">No active raw materials currently held by vendors.</p>
              </div>
            ) : (
              vendorWipList.map((v) => (
                <div key={v.vendorName} className="border border-slate-200 rounded-xl p-4 bg-slate-50/40 space-y-3">
                  <div className="flex items-start justify-between border-b border-slate-200 pb-2.5">
                    <div>
                      <h4 className="font-bold text-slate-800 text-sm flex items-center gap-1.5">
                        <Users className="h-4 w-4 text-emerald-600" /> {v.vendorName}
                      </h4>
                      <p className="text-[10px] text-slate-400 mt-0.5 font-mono">
                        {v.challanCount} active {v.challanCount === 1 ? 'challan' : 'challans'}
                        {v.vendorPhone ? ` · ${v.vendorPhone}` : ''}
                      </p>
                    </div>
                    <div className="text-right">
                      <span className="block text-[10px] font-bold text-slate-400 uppercase">WIP Value</span>
                      <span className="font-mono font-bold text-emerald-700 text-sm">₹{v.totalValue.toFixed(2)}</span>
                    </div>
                  </div>

                  <div className="space-y-2">
                    {Object.values(v.materials).map((m) => (
                      <div key={m.code || m.name} className="flex items-center justify-between bg-white px-3 py-2 rounded-lg border border-slate-150 text-xs">
                        <div>
                          <span className="font-semibold text-slate-700">{m.name}</span>
                          <span className="ml-1.5 text-[10px] font-mono text-slate-400">({m.code})</span>
                        </div>
                        <div className="text-right font-mono">
                          <span className="font-bold text-amber-700">{m.qty.toFixed(2)} {m.unit}</span>
                          <span className="block text-[10px] text-slate-400">₹{m.value.toFixed(2)}</span>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              ))
            )}
          </div>
        )}

        {/* Footer */}
        <div className="px-5 py-3 border-t border-slate-100 flex items-center justify-between text-[10px] text-slate-400 font-bold uppercase">
          <span>
            {activeSubTab === 'challans'
              ? `Showing ${filteredIssues.length} of ${issues.length} issue challans`
              : `Showing ${vendorWipList.length} vendors holding active raw stock`}
          </span>
          <span>Last updated: {new Date().toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit', hour12: false })}</span>
        </div>
      </div>
    </div>
  );
}
