import React, { useState } from 'react';
import { 
  Users, Briefcase, Building, Calendar, Search, 
  Download, Plus, Edit2, Trash2, Mail, Phone, Clock 
} from 'lucide-react';

export default function EmployeeManager({
  employees,
  onNew,
  onEdit,
  onDelete
}) {
  const [searchTerm, setSearchTerm] = useState('');
  const [showExportDropdown, setShowExportDropdown] = useState(false);

  const handleExport = (format) => {
    const headers = ['Employee Name', 'ID Code', 'Role/Designation', 'Department', 'Email', 'Mobile', 'Joined Date', 'Basic Salary', 'Allowance', 'Status'];
    const rows = employees.map(e => [
      e.name || '',
      e.code || '',
      e.role || '',
      e.department || '',
      e.email || '',
      e.mobile || '',
      e.joinedDate || '',
      e.basicSalary || 0,
      e.allowance || 0,
      e.status || 'Active'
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
                  <x:Name>Employees</x:Name>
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
      fileName = `Employees_Export.xls`;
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
      fileName = `Employees_Export.csv`;
    }
    
    const blob = new Blob(['\uFEFF' + fileContent], { type: mimeType });
    const link = document.createElement('a');
    link.href = URL.createObjectURL(blob);
    link.download = fileName;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  // Filter employees based on search term
  const filteredEmployees = employees.filter(e => {
    const searchLower = searchTerm.toLowerCase();
    return (
      (e.name || '').toLowerCase().includes(searchLower) ||
      (e.code || '').toLowerCase().includes(searchLower) ||
      (e.role || '').toLowerCase().includes(searchLower) ||
      (e.department || '').toLowerCase().includes(searchLower)
    );
  });

  // Calculate statistics
  const totalEmployees = employees.length;
  const activeEmployees = employees.filter(e => e.status === 'Active').length;
  
  // Calculate unique departments of active employees
  const uniqueDepartments = new Set(employees.filter(e => e.status === 'Active').map(e => e.department)).size;

  // Monthly Payroll = Sum of basic salary + allowance for all active employees
  const monthlyPayroll = employees
    .filter(e => e.status === 'Active')
    .reduce((sum, e) => sum + (e.basicSalary || 0) + (e.allowance || 0), 0);

  // Format currency helper
  const formatCurrency = (amount) => {
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: 'USD',
      minimumFractionDigits: 2
    }).format(amount);
  };

  // Format date helper (e.g. 15 Mar 2022)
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
            <Users className="h-5.5 w-5.5" />
          </div>
          <div>
            <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-slate-800">Employees</h1>
            <p className="text-xs sm:text-sm text-slate-500 mt-0.5">Manage your workforce, departments, salary structures and employment status.</p>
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
            New Employee
          </button>
        </div>
      </div>

      {/* Row 1: Top Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
        
        {/* Total Employees */}
        <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-2xs flex justify-between items-center">
          <div className="space-y-1">
            <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Total Employees</p>
            <p className="text-2xl font-bold text-slate-800">{totalEmployees}</p>
          </div>
          <div className="h-11 w-11 bg-emerald-50 rounded-xl flex items-center justify-center text-emerald-600">
            <Users className="h-5.5 w-5.5" />
          </div>
        </div>

        {/* Active Employees */}
        <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-2xs flex justify-between items-center">
          <div className="space-y-1">
            <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Active</p>
            <p className="text-2xl font-bold text-slate-800">{activeEmployees}</p>
          </div>
          <div className="h-11 w-11 bg-emerald-50 rounded-xl flex items-center justify-center text-emerald-600">
            <Briefcase className="h-5.5 w-5.5" />
          </div>
        </div>

        {/* Departments Count */}
        <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-2xs flex justify-between items-center">
          <div className="space-y-1">
            <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Departments</p>
            <p className="text-2xl font-bold text-slate-800">{uniqueDepartments}</p>
          </div>
          <div className="h-11 w-11 bg-sky-50 rounded-xl flex items-center justify-center text-sky-500">
            <Building className="h-5.5 w-5.5" />
          </div>
        </div>

        {/* Monthly Payroll */}
        <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-2xs flex justify-between items-center">
          <div className="space-y-1">
            <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Monthly Payroll</p>
            <p className="text-2xl font-bold text-slate-800">{formatCurrency(monthlyPayroll)}</p>
          </div>
          <div className="h-11 w-11 bg-orange-50 rounded-xl flex items-center justify-center text-orange-500">
            <Calendar className="h-5.5 w-5.5" />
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
              placeholder="Search by name, code, department..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full pl-9 pr-4 py-2 bg-white border border-slate-200 rounded-lg text-xs focus:outline-none focus:ring-1 focus:ring-emerald-700 text-slate-700 placeholder-slate-400"
            />
          </div>
        </div>

        {/* Employees Data Table */}
        <div className="overflow-x-auto">
          {filteredEmployees.length === 0 ? (
            <div className="p-12 text-center text-slate-400 space-y-2">
              <Users className="h-8 w-8 mx-auto text-slate-300" />
              <p className="text-xs font-medium">No employee profiles match your search criteria.</p>
            </div>
          ) : (
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="bg-slate-50 text-slate-400 font-bold border-b border-slate-150 uppercase tracking-wider">
                  <th className="py-3 px-5">Employee</th>
                  <th className="py-3 px-5">Department</th>
                  <th className="py-3 px-5">Contact</th>
                  <th className="py-3 px-5">Joined</th>
                  <th className="py-3 px-5">Basic Salary</th>
                  <th className="py-3 px-5">Allowance</th>
                  <th className="py-3 px-5">Status</th>
                  <th className="py-3 px-5 text-right"></th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredEmployees.map((e) => {
                  const initials = getInitials(e.name);
                  const isInactive = e.status === 'Inactive';
                  
                  return (
                    <tr key={e.code} className="hover:bg-slate-50/50 transition-colors">
                      {/* Name, Code, and Designation */}
                      <td className="py-4.5 px-5">
                        <div className="flex items-center gap-3">
                          <div className="h-9 w-9 rounded-full bg-emerald-50 text-emerald-700 flex items-center justify-center font-bold text-xs shrink-0 border border-emerald-100">
                            {initials}
                          </div>
                          <div className="flex flex-col">
                            <span className="font-bold text-slate-800 text-sm leading-tight">{e.name}</span>
                            <span className="text-[10px] text-slate-400 mt-1 font-mono font-semibold">
                              {e.code} <span className="text-slate-300 mx-1">·</span> {e.role}
                            </span>
                          </div>
                        </div>
                      </td>

                      {/* Department Badge */}
                      <td className="py-4.5 px-5">
                        <span className="inline-flex items-center px-2 py-1 rounded bg-slate-100 text-slate-700 font-semibold border border-slate-200">
                          {e.department}
                        </span>
                      </td>

                      {/* Contact Info */}
                      <td className="py-4.5 px-5">
                        <div className="flex flex-col gap-0.5">
                          {e.email && (
                            <span className="text-[10px] text-slate-500 flex items-center gap-1 font-medium">
                              <Mail className="h-3.5 w-3.5 text-slate-350" /> {e.email}
                            </span>
                          )}
                          {e.mobile && (
                            <span className="text-[10px] text-slate-500 flex items-center gap-1">
                              <Phone className="h-3.5 w-3.5 text-slate-350" /> {e.mobile}
                            </span>
                          )}
                        </div>
                      </td>

                      {/* Date of Joining */}
                      <td className="py-4.5 px-5">
                        <div className="flex items-center gap-1 text-slate-600 font-semibold">
                          <Clock className="h-3.5 w-3.5 text-slate-400 shrink-0" />
                          <span>{formatDate(e.joinedDate)}</span>
                        </div>
                      </td>

                      {/* Basic Salary */}
                      <td className="py-4.5 px-5">
                        <span className="font-mono font-bold text-slate-800 text-sm">
                          {formatCurrency(e.basicSalary || 0)}
                        </span>
                      </td>

                      {/* Allowance */}
                      <td className="py-4.5 px-5">
                        <span className="font-mono font-bold text-slate-500">
                          {formatCurrency(e.allowance || 0)}
                        </span>
                      </td>

                      {/* Status badge */}
                      <td className="py-4.5 px-5">
                        <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[10px] font-bold border ${
                          isInactive 
                            ? 'text-slate-500 bg-slate-50 border-slate-200' 
                            : 'text-emerald-700 bg-emerald-50 border-emerald-200'
                        }`}>
                          <span className={`w-1.5 h-1.5 rounded-full bg-current mr-1 ${isInactive ? 'bg-slate-400' : 'bg-emerald-500'}`}></span>
                          {e.status || 'Active'}
                        </span>
                      </td>

                      {/* Actions */}
                      <td className="py-4.5 px-5 text-right">
                        <div className="inline-flex items-center gap-1">
                          <button
                            onClick={() => onEdit(e)}
                            className="p-1.5 hover:bg-amber-50 hover:text-amber-700 text-slate-400 rounded-md transition-colors"
                            title="Edit Employee"
                          >
                            <Edit2 className="h-4 w-4" />
                          </button>
                          <button
                            onClick={() => onDelete(e.code)}
                            className="p-1.5 hover:bg-rose-50 hover:text-rose-700 text-slate-400 rounded-md transition-colors"
                            title="Delete Employee"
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
          <span>Showing {filteredEmployees.length} of {employees.length} records</span>
          <span>Last updated: {new Date().toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit', hour12: false })}</span>
        </div>

      </div>
    </div>
  );
}
