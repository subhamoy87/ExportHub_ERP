import React, { useState, useEffect } from 'react';
import { Save, X, UserCog, Calendar } from 'lucide-react';

export default function EmployeeForm({ initialData, onSave, onCancel }) {
  const [name, setName] = useState('');
  const [code, setCode] = useState('');
  const [status, setStatus] = useState('Active');
  
  const [role, setRole] = useState('');
  const [department, setDepartment] = useState('Sales');
  
  const [email, setEmail] = useState('');
  const [mobile, setMobile] = useState('');
  const [address, setAddress] = useState('');

  const [joinedDate, setJoinedDate] = useState('');
  const [basicSalary, setBasicSalary] = useState(0);
  const [allowance, setAllowance] = useState(0);

  useEffect(() => {
    if (initialData) {
      setName(initialData.name || '');
      setCode(initialData.code || '');
      setStatus(initialData.status || 'Active');
      
      setRole(initialData.role || '');
      setDepartment(initialData.department || 'Sales');
      
      setEmail(initialData.email || '');
      setMobile(initialData.mobile || '');
      setAddress(initialData.address || '');

      setJoinedDate(initialData.joinedDate || '');
      setBasicSalary(initialData.basicSalary || 0);
      setAllowance(initialData.allowance || 0);
    } else {
      // Auto generate Employee code
      setCode(`EMP-${Math.floor(1000 + Math.random() * 9000)}`);
      setJoinedDate(new Date().toISOString().split('T')[0]);
    }
  }, [initialData]);

  const handleSubmit = (e) => {
    e.preventDefault();

    if (!name) { alert('Employee Full Name is required.'); return; }
    if (!code) { alert('Employee Code is required.'); return; }
    if (!role) { alert('Designation/Role is required.'); return; }

    const formData = {
      name,
      code,
      status,
      role,
      department,
      email,
      mobile,
      address,
      joinedDate,
      basicSalary: parseFloat(basicSalary) || 0,
      allowance: parseFloat(allowance) || 0
    };

    onSave(formData);
  };

  return (
    <form onSubmit={handleSubmit} className="bg-white border border-slate-200 rounded-xl shadow-xs overflow-hidden max-w-5xl mx-auto animate-fade-in pb-8">
      {/* Form Header */}
      <div className="bg-slate-50 border-b border-slate-200 px-6 py-4 flex items-center justify-between">
        <div className="flex items-center gap-2.5">
          <div className="h-9 w-9 bg-emerald-50 text-emerald-700 rounded-lg flex items-center justify-center">
            <UserCog className="h-5 w-5" />
          </div>
          <div>
            <h2 className="text-base font-bold text-slate-800">
              {initialData ? 'Edit Employee Profile' : 'Add New Employee'}
            </h2>
            <p className="text-xs text-slate-400">Establish employee identity and salary configurations</p>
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
            <Save className="h-3.5 w-3.5" /> Save Employee
          </button>
        </div>
      </div>

      <div className="p-6 space-y-6">
        
        {/* Section 1: General Info & Department */}
        <div className="space-y-4 p-4 border border-slate-100 rounded-lg bg-slate-50/50">
          <h3 className="text-sm font-bold text-slate-700 uppercase tracking-wider border-b border-slate-200 pb-1.5">General &amp; Employment Details</h3>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="md:col-span-2">
              <label className="block text-xs font-bold text-slate-500 uppercase mb-1">Full Name *</label>
              <input
                type="text"
                required
                placeholder="e.g. David Wilson"
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full p-2.5 bg-white border border-slate-200 rounded-lg text-sm text-slate-700 focus:outline-none focus:ring-1 focus:ring-emerald-600 focus:border-emerald-600 transition-shadow"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-500 uppercase mb-1">Employee Code *</label>
              <input
                type="text"
                required
                value={code}
                onChange={(e) => setCode(e.target.value)}
                className="w-full p-2.5 bg-white border border-slate-200 rounded-lg text-sm text-slate-700 focus:outline-none focus:ring-1 focus:ring-emerald-600 focus:border-emerald-600 transition-shadow font-mono font-semibold"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-500 uppercase mb-1">Designation / Role *</label>
              <input
                type="text"
                required
                placeholder="e.g. Sales Manager"
                value={role}
                onChange={(e) => setRole(e.target.value)}
                className="w-full p-2.5 bg-white border border-slate-200 rounded-lg text-sm text-slate-700 focus:outline-none focus:ring-1 focus:ring-emerald-600 focus:border-emerald-600 transition-shadow"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-500 uppercase mb-1">Department</label>
              <select
                value={department}
                onChange={(e) => setDepartment(e.target.value)}
                className="w-full p-2.5 bg-white border border-slate-200 rounded-lg text-sm text-slate-700 focus:outline-none focus:ring-1 focus:ring-emerald-600 focus:border-emerald-600 transition-shadow font-semibold"
              >
                <option value="Sales">Sales</option>
                <option value="Operations">Operations</option>
                <option value="Finance">Finance</option>
                <option value="Warehouse">Warehouse</option>
                <option value="HR">HR</option>
                <option value="IT">IT</option>
                <option value="Administration">Administration</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-500 uppercase mb-1">Employment Status</label>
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

        {/* Section 2: Contact & Personal Info */}
        <div className="space-y-4 p-4 border border-slate-100 rounded-lg bg-slate-50/50">
          <h3 className="text-sm font-bold text-slate-700 uppercase tracking-wider border-b border-slate-200 pb-1.5">Contact Details</h3>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold text-slate-500 uppercase mb-1">Email ID</label>
              <input
                type="email"
                placeholder="e.g. employee@exporthub.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full p-2.5 bg-white border border-slate-200 rounded-lg text-sm text-slate-700 focus:outline-none focus:ring-1 focus:ring-emerald-600 focus:border-emerald-600 transition-shadow"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-500 uppercase mb-1">Mobile / Phone</label>
              <input
                type="text"
                placeholder="e.g. +1-555-2001"
                value={mobile}
                onChange={(e) => setMobile(e.target.value)}
                className="w-full p-2.5 bg-white border border-slate-200 rounded-lg text-sm text-slate-700 focus:outline-none focus:ring-1 focus:ring-emerald-600 focus:border-emerald-600 transition-shadow"
              />
            </div>
            <div className="md:col-span-2">
              <label className="block text-xs font-bold text-slate-500 uppercase mb-1">Residential Address</label>
              <textarea
                rows="2"
                placeholder="Street Address, City, ZIP, Country"
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                className="w-full p-2.5 bg-white border border-slate-200 rounded-lg text-sm text-slate-700 focus:outline-none focus:ring-1 focus:ring-emerald-600 focus:border-emerald-600 transition-shadow"
              ></textarea>
            </div>
          </div>
        </div>

        {/* Section 3: Salary Structure & Timeline */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          
          {/* Salary details */}
          <div className="space-y-4 p-4 border border-slate-100 rounded-lg bg-slate-50/50 flex flex-col justify-between">
            <h3 className="text-sm font-bold text-slate-700 uppercase tracking-wider border-b border-slate-200 pb-1.5">Salary Structure</h3>
            <div className="grid grid-cols-2 gap-4 pt-2 flex-1">
              <div>
                <label className="block text-xs font-bold text-slate-500 uppercase mb-1">Basic Salary ($) *</label>
                <input
                  type="number"
                  required
                  step="0.01"
                  min="0"
                  value={basicSalary}
                  onChange={(e) => setBasicSalary(e.target.value)}
                  className="w-full p-2.5 bg-white border border-slate-200 rounded-lg text-sm text-slate-700 focus:outline-none focus:ring-1 focus:ring-emerald-600 focus:border-emerald-600 transition-shadow font-mono font-semibold"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-500 uppercase mb-1">Allowances ($)</label>
                <input
                  type="number"
                  step="0.01;0"
                  min="0"
                  value={allowance}
                  onChange={(e) => setAllowance(e.target.value)}
                  className="w-full p-2.5 bg-white border border-slate-200 rounded-lg text-sm text-slate-700 focus:outline-none focus:ring-1 focus:ring-emerald-600 focus:border-emerald-600 transition-shadow font-mono font-semibold"
                />
              </div>
            </div>
          </div>

          {/* Timeline details */}
          <div className="space-y-4 p-4 border border-slate-100 rounded-lg bg-slate-50/50 flex flex-col justify-between">
            <h3 className="text-sm font-bold text-slate-700 uppercase tracking-wider border-b border-slate-200 pb-1.5">Employment Timeline</h3>
            <div className="pt-2 flex-1">
              <label className="block text-xs font-bold text-slate-500 uppercase mb-1">Date of Joining *</label>
              <div className="relative">
                <Calendar className="absolute left-2.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400 pointer-events-none" />
                <input
                  type="date"
                  required
                  value={joinedDate}
                  onChange={(e) => setJoinedDate(e.target.value)}
                  className="w-full pl-9 pr-2.5 py-2.5 bg-white border border-slate-200 rounded-lg text-sm text-slate-700 focus:outline-none focus:ring-1 focus:ring-emerald-600 focus:border-emerald-600 transition-shadow font-semibold"
                />
              </div>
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
          Save Employee
        </button>
      </div>

    </form>
  );
}
