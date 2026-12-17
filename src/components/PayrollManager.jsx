import React, { useState } from 'react';
import { 
  Wallet, CheckCircle, Clock, Users, Search, 
  Download, Plus, Edit2, Trash2, Calendar 
} from 'lucide-react';

export default function PayrollManager({
  payrolls,
  onNew,
  onEdit,
  onDelete
}) {
  const [searchTerm, setSearchTerm] = useState('');
  const [showExportDropdown, setShowExportDropdown] = useState(false);

  const handleExport = (format) => {
    const headers = ['Payroll Voucher', 'Month', 'Employee Name', 'Employee Code', 'Department', 'Basic Salary', 'Allowance', 'Bonus', 'Deductions', 'Net Pay', 'Status'];
    const rows = payrolls.map(p => [
      p.payCode || '',
      p.month || '',
      p.employeeName || '',
      p.employeeCode || '',
      p.employeeDepartment || '',
      p.basicSalary || 0,
      p.allowance || 0,
      p.bonus || 0,
      p.deductions || 0,
      p.netPay || 0,
      p.status || 'Pending'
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
                  <x:Name>Payroll</x:Name>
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
      fileName = `Payroll_Export.xls`;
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
      fileName = `Payroll_Export.csv`;
    }
    
    const blob = new Blob(['\uFEFF' + fileContent], { type: mimeType });
    const link = document.createElement('a');
    link.href = URL.createObjectURL(blob);
    link.download = fileName;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  // Filter payrolls based on search term
  const filteredPayrolls = payrolls.filter(p => {
    const searchLower = searchTerm.toLowerCase();
    return (
      (p.employeeName || '').toLowerCase().includes(searchLower) ||
      (p.employeeCode || '').toLowerCase().includes(searchLower) ||
      (p.employeeDepartment || '').toLowerCase().includes(searchLower) ||
      (p.payCode || '').toLowerCase().includes(searchLower) ||
      (p.month || '').toLowerCase().includes(searchLower)
    );
  });

  // Calculate statistics
  const totalPayroll = payrolls.reduce((sum, p) => sum + (p.netPay || 0), 0);
  const paidPayroll = payrolls.filter(p => p.status === 'Paid').reduce((sum, p) => sum + (p.netPay || 0), 0);
  const pendingPayroll = payrolls.filter(p => p.status === 'Pending').reduce((sum, p) => sum + (p.netPay || 0), 0);
  
  // Count unique employees processed
  const uniqueEmployeesCount = new Set(payrolls.map(p => p.employeeCode)).size;

  // Format currency helper
  const formatCurrency = (amount) => {
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: 'USD',
      minimumFractionDigits: 2
    }).format(amount);
  };

  // Get initials for avatar
  const getInitials = (name) => {
    if (!name) return 'EM';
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
            <Wallet className="h-5.5 w-5.5" />
          </div>
          <div>
            <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-slate-800">Payroll</h1>
            <p className="text-xs sm:text-sm text-slate-500 mt-0.5">Process employee salaries, allowances, bonuses and deductions.</p>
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
            New Payroll
          </button>
        </div>
      </div>

      {/* Row 1: Top Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
        
        {/* Total Payroll */}
        <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-2xs flex justify-between items-center">
          <div className="space-y-1">
            <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Total Payroll</p>
            <p className="text-2xl font-bold text-slate-800">{formatCurrency(totalPayroll)}</p>
          </div>
          <div className="h-11 w-11 bg-emerald-50 rounded-xl flex items-center justify-center text-emerald-600">
            <Wallet className="h-5.5 w-5.5" />
          </div>
        </div>

        {/* Paid */}
        <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-2xs flex justify-between items-center">
          <div className="space-y-1">
            <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Paid</p>
            <p className="text-2xl font-bold text-slate-800">{formatCurrency(paidPayroll)}</p>
          </div>
          <div className="h-11 w-11 bg-emerald-50 rounded-xl flex items-center justify-center text-emerald-600">
            <CheckCircle className="h-5.5 w-5.5" />
          </div>
        </div>

        {/* Pending */}
        <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-2xs flex justify-between items-center">
          <div className="space-y-1">
            <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Pending</p>
            <p className="text-2xl font-bold text-slate-800">{formatCurrency(pendingPayroll)}</p>
          </div>
          <div className="h-11 w-11 bg-orange-50 rounded-xl flex items-center justify-center text-orange-550">
            <Clock className="h-5.5 w-5.5" />
          </div>
        </div>

        {/* Employees processed */}
        <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-2xs flex justify-between items-center">
          <div className="space-y-1">
            <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Employees</p>
            <p className="text-2xl font-bold text-slate-800">{uniqueEmployeesCount}</p>
          </div>
          <div className="h-11 w-11 bg-sky-50 rounded-xl flex items-center justify-center text-sky-500">
            <Users className="h-5.5 w-5.5" />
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
              placeholder="Search payroll records..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full pl-9 pr-4 py-2 bg-white border border-slate-200 rounded-lg text-xs focus:outline-none focus:ring-1 focus:ring-emerald-700 text-slate-700 placeholder-slate-400"
            />
          </div>
        </div>

        {/* Payroll Data Table */}
        <div className="overflow-x-auto">
          {filteredPayrolls.length === 0 ? (
            <div className="p-12 text-center text-slate-400 space-y-2">
              <Wallet className="h-8 w-8 mx-auto text-slate-300" />
              <p className="text-xs font-medium">No payroll records match your search criteria.</p>
            </div>
          ) : (
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="bg-slate-50 text-slate-400 font-bold border-b border-slate-150 uppercase tracking-wider">
                  <th className="py-3 px-5">Payroll</th>
                  <th className="py-3 px-5">Employee</th>
                  <th className="py-3 px-5">Basic</th>
                  <th className="py-3 px-5">Allowance</th>
                  <th className="py-3 px-5">Bonus</th>
                  <th className="py-3 px-5">Deductions</th>
                  <th className="py-3 px-5">Net Pay</th>
                  <th className="py-3 px-5">Status</th>
                  <th className="py-3 px-5 text-right"></th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredPayrolls.map((p) => {
                  const initials = getInitials(p.employeeName);
                  const isPending = p.status === 'Pending';
                  
                  return (
                    <tr key={p.payCode} className="hover:bg-slate-50/50 transition-colors">
                      {/* Payroll Voucher and Month */}
                      <td className="py-4 px-5">
                        <div className="flex items-center gap-3">
                          <div className="h-8 w-8 rounded-lg bg-emerald-50 text-emerald-700 flex items-center justify-center shrink-0 border border-emerald-100">
                            <Wallet className="h-3.5 w-3.5" />
                          </div>
                          <div className="flex flex-col">
                            <span className="font-bold text-slate-800 font-mono">{p.payCode}</span>
                            <span className="text-[9px] text-slate-400 font-semibold mt-0.5">{p.month}</span>
                          </div>
                        </div>
                      </td>

                      {/* Employee details */}
                      <td className="py-4 px-5">
                        <div className="flex items-center gap-3">
                          <div className="h-8 w-8 rounded-full bg-emerald-50 text-emerald-700 flex items-center justify-center font-bold text-[10px] shrink-0 border border-emerald-100">
                            {initials}
                          </div>
                          <div className="flex flex-col">
                            <span className="font-bold text-slate-800 text-sm leading-tight">{p.employeeName}</span>
                            <span className="text-[10px] text-slate-400 mt-1 font-mono font-semibold">
                              {p.employeeCode} <span className="text-slate-300 mx-1">·</span> {p.employeeDepartment}
                            </span>
                          </div>
                        </div>
                      </td>

                      {/* Basic */}
                      <td className="py-4 px-5 font-mono font-bold text-slate-800">
                        {formatCurrency(p.basic || 0)}
                      </td>

                      {/* Allowance */}
                      <td className="py-4 px-5 font-mono font-bold text-slate-550">
                        {formatCurrency(p.allowance || 0)}
                      </td>

                      {/* Bonus */}
                      <td className="py-4 px-5 font-mono font-bold text-emerald-600">
                        +{formatCurrency(p.bonus || 0)}
                      </td>

                      {/* Deductions */}
                      <td className="py-4 px-5 font-mono font-bold text-rose-600">
                        -{formatCurrency(p.deductions || 0)}
                      </td>

                      {/* Net Pay */}
                      <td className="py-4 px-5 font-mono font-bold text-slate-800 text-sm">
                        {formatCurrency(p.netPay || 0)}
                      </td>

                      {/* Status */}
                      <td className="py-4 px-5">
                        <span className={`inline-flex items-center px-2.5 py-0.5 rounded text-[10px] font-bold border ${
                          isPending 
                            ? 'text-orange-700 bg-orange-50 border-orange-200' 
                            : 'text-emerald-700 bg-emerald-50 border-emerald-200'
                        }`}>
                          <span className={`w-1.5 h-1.5 rounded-full bg-current mr-1 ${isPending ? 'bg-orange-500' : 'bg-emerald-500'}`}></span>
                          {p.status || 'Pending'}
                        </span>
                      </td>

                      {/* Actions */}
                      <td className="py-4 px-5 text-right">
                        <div className="inline-flex items-center gap-1">
                          <button
                            onClick={() => onEdit(p)}
                            className="p-1.5 hover:bg-amber-50 hover:text-amber-700 text-slate-400 rounded-md transition-colors"
                            title="Edit Payroll"
                          >
                            <Edit2 className="h-4 w-4" />
                          </button>
                          <button
                            onClick={() => onDelete(p.payCode)}
                            className="p-1.5 hover:bg-rose-50 hover:text-rose-700 text-slate-400 rounded-md transition-colors"
                            title="Delete Payroll"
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
          <span>Showing {filteredPayrolls.length} of {payrolls.length} records</span>
          <span>Last updated: {new Date().toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit', hour12: false })}</span>
        </div>

      </div>
    </div>
  );
}
