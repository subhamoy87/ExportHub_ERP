import React, { useState } from 'react';
import { 
  ShieldCheck, ShieldAlert, Users, Plus, Search, 
  Download, Edit2, Trash2, Mail, Phone, Calendar 
} from 'lucide-react';

export default function UserManager({
  users,
  onNew,
  onEdit,
  onDelete
}) {
  const [searchTerm, setSearchTerm] = useState('');
  const [showExportDropdown, setShowExportDropdown] = useState(false);

  const handleExport = (format) => {
    const headers = ['User Name', 'Email', 'Role', 'Status'];
    const rows = users.map(u => [
      u.name || '',
      u.email || '',
      u.role || '',
      u.status || 'Active'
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
                  <x:Name>Users</x:Name>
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
      fileName = `Users_Export.xls`;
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
      fileName = `Users_Export.csv`;
    }
    
    const blob = new Blob(['\uFEFF' + fileContent], { type: mimeType });
    const link = document.createElement('a');
    link.href = URL.createObjectURL(blob);
    link.download = fileName;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  // Filter users based on search term
  const filteredUsers = users.filter(u => {
    const searchLower = searchTerm.toLowerCase();
    return (
      (u.name || '').toLowerCase().includes(searchLower) ||
      (u.email || '').toLowerCase().includes(searchLower) ||
      (u.role || '').toLowerCase().includes(searchLower) ||
      (u.phone || '').toLowerCase().includes(searchLower)
    );
  });

  // Calculate statistics
  const totalUsers = users.length;
  const adminsCount = users.filter(u => u.role === 'Admin').length;
  const managersCount = users.filter(u => u.role === 'Manager').length;
  const activeCount = users.filter(u => u.status === 'Active').length;

  // Get initials for avatar
  const getInitials = (name) => {
    if (!name) return 'US';
    const words = name.trim().split(' ');
    if (words.length >= 2) {
      return (words[0][0] + words[1][0]).toUpperCase();
    }
    return name.slice(0, 2).toUpperCase();
  };

  // Get role styling classes
  const getRoleStyle = (role) => {
    switch (role) {
      case 'Admin':
        return 'text-rose-700 bg-rose-50 border-rose-200';
      case 'Manager':
        return 'text-emerald-700 bg-emerald-50 border-emerald-200';
      case 'Accountant':
        return 'text-amber-700 bg-amber-50 border-amber-200';
      default: // Staff
        return 'text-sky-700 bg-sky-50 border-sky-200';
    }
  };

  return (
    <div className="space-y-6 animate-fade-in">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="h-10 w-10 bg-emerald-50 text-emerald-700 rounded-xl flex items-center justify-center">
            <ShieldCheck className="h-5.5 w-5.5" />
          </div>
          <div>
            <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-slate-800">Users</h1>
            <p className="text-xs sm:text-sm text-slate-500 mt-0.5">Manage ERP users, roles and access permissions.</p>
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
            New User
          </button>
        </div>
      </div>

      {/* Row 1: Top Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
        
        {/* Total Users */}
        <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-2xs flex justify-between items-center">
          <div className="space-y-1">
            <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Total Users</p>
            <p className="text-2xl font-bold text-slate-800">{totalUsers}</p>
          </div>
          <div className="h-11 w-11 bg-emerald-50 rounded-xl flex items-center justify-center text-emerald-600">
            <Users className="h-5.5 w-5.5" />
          </div>
        </div>

        {/* Admins */}
        <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-2xs flex justify-between items-center">
          <div className="space-y-1">
            <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Admins</p>
            <p className="text-2xl font-bold text-slate-800">{adminsCount}</p>
          </div>
          <div className="h-11 w-11 bg-rose-50 rounded-xl flex items-center justify-center text-rose-500">
            <ShieldAlert className="h-5.5 w-5.5" />
          </div>
        </div>

        {/* Managers */}
        <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-2xs flex justify-between items-center">
          <div className="space-y-1">
            <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Managers</p>
            <p className="text-2xl font-bold text-slate-800">{managersCount}</p>
          </div>
          <div className="h-11 w-11 bg-emerald-50 rounded-xl flex items-center justify-center text-emerald-600">
            <ShieldCheck className="h-5.5 w-5.5" />
          </div>
        </div>

        {/* Active */}
        <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-2xs flex justify-between items-center">
          <div className="space-y-1">
            <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Active</p>
            <p className="text-2xl font-bold text-slate-800">{activeCount}</p>
          </div>
          <div className="h-11 w-11 bg-sky-50 rounded-xl flex items-center justify-center text-sky-500">
            <ShieldCheck className="h-5.5 w-5.5" />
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
              placeholder="Search users..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full pl-9 pr-4 py-2 bg-white border border-slate-200 rounded-lg text-xs focus:outline-none focus:ring-1 focus:ring-emerald-700 text-slate-700 placeholder-slate-400"
            />
          </div>
        </div>

        {/* Users Data Table */}
        <div className="overflow-x-auto">
          {filteredUsers.length === 0 ? (
            <div className="p-12 text-center text-slate-400 space-y-2">
              <Users className="h-8 w-8 mx-auto text-slate-300" />
              <p className="text-xs font-medium">No user records match your search criteria.</p>
            </div>
          ) : (
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="bg-slate-50 text-slate-400 font-bold border-b border-slate-150 uppercase tracking-wider">
                  <th className="py-3 px-5">User</th>
                  <th className="py-3 px-5">Role</th>
                  <th className="py-3 px-5">Phone</th>
                  <th className="py-3 px-5">Last Login</th>
                  <th className="py-3 px-5">Joined</th>
                  <th className="py-3 px-5">Status</th>
                  <th className="py-3 px-5 text-right"></th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredUsers.map((u) => {
                  const initials = getInitials(u.name);
                  const isInactive = u.status === 'Inactive';
                  
                  return (
                    <tr key={u.email} className="hover:bg-slate-50/50 transition-colors">
                      {/* Name & Email */}
                      <td className="py-4.5 px-5">
                        <div className="flex items-center gap-3">
                          <div className="h-9 w-9 rounded-full bg-emerald-50 text-emerald-700 flex items-center justify-center font-bold text-xs shrink-0 border border-emerald-100">
                            {initials}
                          </div>
                          <div className="flex flex-col">
                            <span className="font-bold text-slate-800 text-sm leading-tight">{u.name}</span>
                            <span className="text-[10px] text-slate-405 mt-1 font-mono flex items-center gap-1">
                              <Mail className="h-3 w-3 text-slate-350" /> {u.email}
                            </span>
                          </div>
                        </div>
                      </td>

                      {/* Role badge */}
                      <td className="py-4.5 px-5">
                        <span className={`inline-flex items-center px-2 py-0.5 rounded border text-[10px] font-bold ${getRoleStyle(u.role)}`}>
                          <ShieldCheck className="h-3 w-3 mr-1 shrink-0" />
                          {u.role}
                        </span>
                      </td>

                      {/* Phone */}
                      <td className="py-4.5 px-5">
                        <div className="flex items-center gap-1 text-slate-600 font-semibold">
                          <Phone className="h-3.5 w-3.5 text-slate-400 shrink-0" />
                          <span>{u.phone || '—'}</span>
                        </div>
                      </td>

                      {/* Last Login */}
                      <td className="py-4.5 px-5">
                        <span className="text-slate-500 font-medium">{u.lastLogin || 'Never'}</span>
                      </td>

                      {/* Date Joined */}
                      <td className="py-4.5 px-5">
                        <div className="flex items-center gap-1 text-slate-600 font-semibold">
                          <Calendar className="h-3.5 w-3.5 text-slate-400 shrink-0" />
                          <span>{u.joined || '—'}</span>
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
                          {u.status || 'Active'}
                        </span>
                      </td>

                      {/* Actions */}
                      <td className="py-4.5 px-5 text-right">
                        <div className="inline-flex items-center gap-1">
                          <button
                            onClick={() => onEdit(u)}
                            className="p-1.5 hover:bg-amber-50 hover:text-amber-700 text-slate-400 rounded-md transition-colors"
                            title="Edit User"
                          >
                            <Edit2 className="h-4 w-4" />
                          </button>
                          <button
                            onClick={() => onDelete(u.email)}
                            className="p-1.5 hover:bg-rose-50 hover:text-rose-700 text-slate-400 rounded-md transition-colors"
                            title="Delete User"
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
          <span>Showing {filteredUsers.length} of {users.length} records</span>
          <span>Last updated: {new Date().toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit', hour12: false })}</span>
        </div>

      </div>
    </div>
  );
}
