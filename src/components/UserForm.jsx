import React, { useState, useEffect } from 'react';
import { Save, X, ShieldAlert, Lock } from 'lucide-react';

export default function UserForm({ initialData, onSave, onCancel }) {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [role, setRole] = useState('Staff');
  const [status, setStatus] = useState('Active');
  const [password, setPassword] = useState('');
  const [permissions, setPermissions] = useState({
    invoicing: true,
    operations: false,
    hr: false,
    admin: false
  });

  useEffect(() => {
    if (initialData) {
      setName(initialData.name || '');
      setEmail(initialData.email || '');
      setPhone(initialData.phone || '');
      setRole(initialData.role || 'Staff');
      setStatus(initialData.status || 'Active');
      setPassword('••••••••'); // Masked for editing
      if (initialData.permissions) {
        setPermissions(initialData.permissions);
      }
    }
  }, [initialData]);

  const handlePermissionChange = (field) => {
    setPermissions(prev => ({
      ...prev,
      [field]: !prev[field]
    }));
  };

  const handleSubmit = (e) => {
    e.preventDefault();

    if (!name) { alert('Full Name is required.'); return; }
    if (!email) { alert('Email ID is required.'); return; }
    if (!phone) { alert('Phone Number is required.'); return; }

    const formData = {
      name,
      email,
      phone,
      role,
      status,
      password: password === '••••••••' ? (initialData?.password || '123456') : password,
      permissions,
      joined: initialData?.joined || new Date().toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' }),
      lastLogin: initialData?.lastLogin || 'Never'
    };

    onSave(formData);
  };

  return (
    <form onSubmit={handleSubmit} className="bg-white border border-slate-200 rounded-xl shadow-xs overflow-hidden max-w-5xl mx-auto animate-fade-in pb-8">
      {/* Form Header */}
      <div className="bg-slate-50 border-b border-slate-200 px-6 py-4 flex items-center justify-between">
        <div className="flex items-center gap-2.5">
          <div className="h-9 w-9 bg-emerald-50 text-emerald-700 rounded-lg flex items-center justify-center">
            <ShieldAlert className="h-5 w-5" />
          </div>
          <div>
            <h2 className="text-base font-bold text-slate-800">
              {initialData ? 'Edit ERP User' : 'Add New ERP User'}
            </h2>
            <p className="text-xs text-slate-400">Configure user logins, roles, and administrative permissions</p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onCancel}
            className="px-3.5 py-2 text-xs font-semibold text-slate-500 hover:text-slate-700 bg-white border border-slate-200 rounded-lg transition-colors flex items-center gap-1.5 cursor-pointer"
          >
            <X className="h-3.5 w-3.5" /> Cancel
          </button>
          <button
            type="submit"
            className="px-3.5 py-2 text-xs font-semibold text-white bg-emerald-700 hover:bg-emerald-800 rounded-lg shadow-2xs transition-colors flex items-center gap-1.5 cursor-pointer"
          >
            <Save className="h-3.5 w-3.5" /> Save User
          </button>
        </div>
      </div>

      <div className="p-6 space-y-6">
        
        {/* Section 1: Identity Info */}
        <div className="space-y-4 p-4 border border-slate-100 rounded-lg bg-slate-50/50">
          <h3 className="text-sm font-bold text-slate-700 uppercase tracking-wider border-b border-slate-200 pb-1.5">User Identity &amp; Contact</h3>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="md:col-span-2">
              <label className="block text-xs font-bold text-slate-500 uppercase mb-1">Full Name *</label>
              <input
                type="text"
                required
                placeholder="e.g. Sarah Chen"
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full p-2.5 bg-white border border-slate-200 rounded-lg text-sm text-slate-700 focus:outline-none focus:ring-1 focus:ring-emerald-600 focus:border-emerald-600 transition-shadow"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-500 uppercase mb-1">Mobile / Phone Number *</label>
              <input
                type="text"
                required
                placeholder="e.g. +1-555-0101"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                className="w-full p-2.5 bg-white border border-slate-200 rounded-lg text-sm text-slate-700 focus:outline-none focus:ring-1 focus:ring-emerald-600 focus:border-emerald-600 transition-shadow"
              />
            </div>
            <div className="md:col-span-2">
              <label className="block text-xs font-bold text-slate-500 uppercase mb-1">Email ID (Username) *</label>
              <input
                type="email"
                required
                placeholder="e.g. sarah@company.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full p-2.5 bg-white border border-slate-200 rounded-lg text-sm text-slate-700 focus:outline-none focus:ring-1 focus:ring-emerald-600 focus:border-emerald-600 transition-shadow"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-500 uppercase mb-1">Login Password *</label>
              <div className="relative">
                <Lock className="absolute left-2.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400 pointer-events-none" />
                <input
                  type="password"
                  required
                  placeholder="Password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full pl-9 pr-2.5 py-2.5 bg-white border border-slate-200 rounded-lg text-sm text-slate-700 focus:outline-none focus:ring-1 focus:ring-emerald-600 focus:border-emerald-600 transition-shadow"
                />
              </div>
            </div>
          </div>
        </div>

        {/* Section 2: Roles and Access Rights */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {/* Role selection */}
          <div className="space-y-4 p-4 border border-slate-100 rounded-lg bg-slate-50/50 flex flex-col justify-between">
            <h3 className="text-sm font-bold text-slate-700 uppercase tracking-wider border-b border-slate-200 pb-1.5">ERP Role &amp; Status</h3>
            <div className="grid grid-cols-2 gap-4 pt-2 flex-1">
              <div>
                <label className="block text-xs font-bold text-slate-500 uppercase mb-1">Access Role</label>
                <select
                  value={role}
                  onChange={(e) => setRole(e.target.value)}
                  className="w-full p-2.5 bg-white border border-slate-200 rounded-lg text-sm text-slate-700 focus:outline-none focus:ring-1 focus:ring-emerald-600 focus:border-emerald-600 transition-shadow font-semibold"
                >
                  <option value="Admin">Admin</option>
                  <option value="Manager">Manager</option>
                  <option value="Accountant">Accountant</option>
                  <option value="Staff">Staff</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-500 uppercase mb-1">Status</label>
                <select
                  value={status}
                  onChange={(e) => setStatus(e.target.value)}
                  className="w-full p-2.5 bg-white border border-slate-200 rounded-lg text-sm text-slate-700 focus:outline-none focus:ring-1 focus:ring-emerald-600 focus:border-emerald-600 transition-shadow font-semibold"
                >
                  <option value="Active">Active</option>
                  <option value="Inactive">Inactive</option>
                </select>
              </div>
            </div>
          </div>

          {/* Module Permissions Checkboxes */}
          <div className="space-y-4 p-4 border border-slate-100 rounded-lg bg-slate-50/50 flex flex-col justify-between">
            <h3 className="text-sm font-bold text-slate-700 uppercase tracking-wider border-b border-slate-200 pb-1.5">Module Access Permissions</h3>
            <div className="grid grid-cols-2 gap-3 pt-3 flex-1 text-slate-600 font-semibold text-xs">
              <label className="flex items-center gap-2 cursor-pointer hover:text-slate-800 transition-colors">
                <input
                  type="checkbox"
                  checked={permissions.invoicing}
                  onChange={() => handlePermissionChange('invoicing')}
                  className="h-4 w-4 rounded text-emerald-700 focus:ring-emerald-600 border-slate-350 cursor-pointer"
                />
                <span>Invoicing &amp; Docs</span>
              </label>

              <label className="flex items-center gap-2 cursor-pointer hover:text-slate-800 transition-colors">
                <input
                  type="checkbox"
                  checked={permissions.operations}
                  onChange={() => handlePermissionChange('operations')}
                  className="h-4 w-4 rounded text-emerald-700 focus:ring-emerald-600 border-slate-350 cursor-pointer"
                />
                <span>Operations (Sellers, Cust)</span>
              </label>

              <label className="flex items-center gap-2 cursor-pointer hover:text-slate-800 transition-colors">
                <input
                  type="checkbox"
                  checked={permissions.hr}
                  onChange={() => handlePermissionChange('hr')}
                  className="h-4 w-4 rounded text-emerald-700 focus:ring-emerald-600 border-slate-350 cursor-pointer"
                />
                <span>Human Resources</span>
              </label>

              <label className="flex items-center gap-2 cursor-pointer hover:text-slate-800 transition-colors">
                <input
                  type="checkbox"
                  checked={permissions.admin}
                  onChange={() => handlePermissionChange('admin')}
                  className="h-4 w-4 rounded text-emerald-700 focus:ring-emerald-600 border-slate-350 cursor-pointer"
                />
                <span>Administration Panel</span>
              </label>
            </div>
          </div>

        </div>

      </div>

      {/* Form Footer */}
      <div className="flex items-center justify-end gap-3 border-t border-slate-100 pt-6 px-6">
        <button
          type="button"
          onClick={onCancel}
          className="px-4 py-2.5 text-sm font-semibold text-slate-600 hover:text-slate-800 hover:bg-slate-50 border border-slate-200 rounded-lg transition-colors cursor-pointer"
        >
          Cancel
        </button>
        <button
          type="submit"
          className="inline-flex items-center gap-2 bg-[#062e20] hover:bg-[#0f513b] text-white font-semibold text-sm px-6 py-2.5 rounded-lg shadow-sm transition-colors cursor-pointer"
        >
          <Save className="h-4 w-4" />
          Save User
        </button>
      </div>

    </form>
  );
}
