import React, { useState, useEffect } from 'react';
import { Save, X, Wallet, Tag, Calculator } from 'lucide-react';

export default function PayrollForm({ employeesList, initialData, onSave, onCancel }) {
  const [payCode, setPayCode] = useState('');
  const [month, setMonth] = useState('');
  
  const [employeeCode, setEmployeeCode] = useState('');
  const [basic, setBasic] = useState(0);
  const [allowance, setAllowance] = useState(0);
  const [bonus, setBonus] = useState(0);
  const [deductions, setDeductions] = useState(0);

  const [status, setStatus] = useState('Pending');

  useEffect(() => {
    if (initialData) {
      setPayCode(initialData.payCode || '');
      setMonth(initialData.month || '');
      setEmployeeCode(initialData.employeeCode || '');
      setBasic(initialData.basic || 0);
      setAllowance(initialData.allowance || 0);
      setBonus(initialData.bonus || 0);
      setDeductions(initialData.deductions || 0);
      setStatus(initialData.status || 'Pending');
    } else {
      setPayCode(`PAY-${Math.floor(1000 + Math.random() * 9000)}`);
      // Default to current YYYY-MM
      const now = new Date();
      const currentMonth = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
      setMonth(currentMonth);
    }
  }, [initialData]);

  // Handle employee change - Auto prefill basic salary and allowance
  const handleEmployeeChange = (code) => {
    setEmployeeCode(code);
    const selected = employeesList.find(e => e.code === code);
    if (selected) {
      setBasic(selected.basicSalary || 0);
      setAllowance(selected.allowance || 0);
    }
  };

  // Calculate Net Pay
  const netPay = (parseFloat(basic) || 0) + (parseFloat(allowance) || 0) + (parseFloat(bonus) || 0) - (parseFloat(deductions) || 0);

  const handleSubmit = (e) => {
    e.preventDefault();

    if (!payCode) { alert('Payroll Code is required.'); return; }
    if (!month) { alert('Payroll Month/Period is required.'); return; }
    if (!employeeCode) { alert('Please select an employee.'); return; }

    const selectedEmployee = employeesList.find(e => e.code === employeeCode);

    const formData = {
      payCode,
      month,
      employeeCode,
      employeeName: selectedEmployee ? selectedEmployee.name : 'Unknown',
      employeeRole: selectedEmployee ? selectedEmployee.role : '',
      employeeDepartment: selectedEmployee ? selectedEmployee.department : '',
      basic: parseFloat(basic) || 0,
      allowance: parseFloat(allowance) || 0,
      bonus: parseFloat(bonus) || 0,
      deductions: parseFloat(deductions) || 0,
      netPay,
      status
    };

    onSave(formData);
  };

  return (
    <form onSubmit={handleSubmit} className="bg-white border border-slate-200 rounded-xl shadow-xs overflow-hidden max-w-5xl mx-auto animate-fade-in pb-8">
      {/* Form Header */}
      <div className="bg-slate-50 border-b border-slate-200 px-6 py-4 flex items-center justify-between">
        <div className="flex items-center gap-2.5">
          <div className="h-9 w-9 bg-emerald-50 text-emerald-700 rounded-lg flex items-center justify-center">
            <Wallet className="h-5 w-5" />
          </div>
          <div>
            <h2 className="text-base font-bold text-slate-800">
              {initialData ? 'Edit Payroll Record' : 'Process New Payroll Voucher'}
            </h2>
            <p className="text-xs text-slate-400">Distribute employee base salaries, allowances, and configure bonus/deduction allocations</p>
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
            <Save className="h-3.5 w-3.5" /> Save Payroll
          </button>
        </div>
      </div>

      <div className="p-6 space-y-6">
        
        {/* Section 1: Voucher & Employee */}
        <div className="space-y-4 p-4 border border-slate-100 rounded-lg bg-slate-50/50">
          <h3 className="text-sm font-bold text-slate-700 uppercase tracking-wider border-b border-slate-200 pb-1.5">Voucher details &amp; Employee Selector</h3>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-bold text-slate-500 uppercase mb-1">Payroll Voucher Code *</label>
              <input
                type="text"
                required
                value={payCode}
                onChange={(e) => setPayCode(e.target.value)}
                className="w-full p-2.5 bg-white border border-slate-200 rounded-lg text-sm text-slate-700 focus:outline-none focus:ring-1 focus:ring-emerald-600 focus:border-emerald-600 transition-shadow font-mono font-semibold"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-500 uppercase mb-1">Payroll Month / Period *</label>
              <input
                type="month"
                required
                value={month}
                onChange={(e) => setMonth(e.target.value)}
                className="w-full p-2.5 bg-white border border-slate-200 rounded-lg text-sm text-slate-700 focus:outline-none focus:ring-1 focus:ring-emerald-600 focus:border-emerald-600 transition-shadow font-semibold"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-500 uppercase mb-1">Select Employee *</label>
              <select
                value={employeeCode}
                onChange={(e) => handleEmployeeChange(e.target.value)}
                className="w-full p-2.5 bg-white border border-slate-200 rounded-lg text-sm text-slate-700 focus:outline-none focus:ring-1 focus:ring-emerald-600 focus:border-emerald-600 transition-shadow font-semibold"
              >
                <option value="" disabled>-- Select Employee --</option>
                {employeesList.map(e => (
                  <option key={e.code} value={e.code}>{e.name} ({e.code})</option>
                ))}
              </select>
            </div>
          </div>
        </div>

        {/* Section 2: Salary Specs & Adjustments */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          
          {/* Base Wage structures */}
          <div className="space-y-4 p-4 border border-slate-100 rounded-lg bg-slate-50/50 flex flex-col justify-between">
            <h3 className="text-sm font-bold text-slate-700 uppercase tracking-wider border-b border-slate-200 pb-1.5 flex items-center gap-1">
              <Tag className="h-4 w-4 text-slate-400 shrink-0" /> Base Wages
            </h3>
            <div className="grid grid-cols-2 gap-4 pt-2 flex-1">
              <div>
                <label className="block text-xs font-bold text-slate-500 uppercase mb-1">Basic Salary ($) *</label>
                <input
                  type="number"
                  required
                  step="0.01"
                  min="0"
                  value={basic}
                  onChange={(e) => setBasic(e.target.value)}
                  className="w-full p-2.5 bg-white border border-slate-200 rounded-lg text-sm text-slate-700 focus:outline-none focus:ring-1 focus:ring-emerald-600 focus:border-emerald-600 transition-shadow font-mono font-semibold"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-500 uppercase mb-1">Allowances ($) *</label>
                <input
                  type="number"
                  required
                  step="0.01"
                  min="0"
                  value={allowance}
                  onChange={(e) => setAllowance(e.target.value)}
                  className="w-full p-2.5 bg-white border border-slate-200 rounded-lg text-sm text-slate-700 focus:outline-none focus:ring-1 focus:ring-emerald-600 focus:border-emerald-600 transition-shadow font-mono font-semibold"
                />
              </div>
            </div>
          </div>

          {/* Adjustments (Bonus & Deductions) */}
          <div className="space-y-4 p-4 border border-slate-100 rounded-lg bg-slate-50/50 flex flex-col justify-between">
            <h3 className="text-sm font-bold text-slate-700 uppercase tracking-wider border-b border-slate-200 pb-1.5 flex items-center gap-1">
              <Calculator className="h-4 w-4 text-slate-400 shrink-0" /> Adjustments &amp; Deductions
            </h3>
            <div className="grid grid-cols-2 gap-4 pt-2 flex-1">
              <div>
                <label className="block text-xs font-bold text-slate-500 uppercase mb-1">Bonus Allocation ($)</label>
                <input
                  type="number"
                  step="0.01"
                  min="0"
                  value={bonus}
                  onChange={(e) => setBonus(e.target.value)}
                  className="w-full p-2.5 bg-white border border-slate-200 rounded-lg text-sm text-slate-700 focus:outline-none focus:ring-1 focus:ring-emerald-600 focus:border-emerald-600 transition-shadow font-mono font-semibold text-emerald-600"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-500 uppercase mb-1">Deductions ($)</label>
                <input
                  type="number"
                  step="0.01"
                  min="0"
                  value={deductions}
                  onChange={(e) => setDeductions(e.target.value)}
                  className="w-full p-2.5 bg-white border border-slate-200 rounded-lg text-sm text-slate-700 focus:outline-none focus:ring-1 focus:ring-emerald-600 focus:border-emerald-600 transition-shadow font-mono font-semibold text-rose-600"
                />
              </div>
            </div>
          </div>

        </div>

        {/* Section 3: Net Pay Calculation Summary & Status */}
        <div className="space-y-4 p-4 border border-slate-100 rounded-lg bg-slate-50/50">
          <h3 className="text-sm font-bold text-slate-700 uppercase tracking-wider border-b border-slate-200 pb-1.5">Net Pay Calculation &amp; Payout</h3>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 items-center">
            <div>
              <label className="block text-xs font-bold text-slate-500 uppercase mb-1">Approval Status</label>
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value)}
                className="w-full p-2.5 bg-white border border-slate-200 rounded-lg text-sm text-slate-700 focus:outline-none focus:ring-1 focus:ring-emerald-600 focus:border-emerald-600 transition-shadow font-semibold"
              >
                <option value="Paid">Paid</option>
                <option value="Pending">Pending</option>
              </select>
            </div>
            <div className="p-4 bg-emerald-50/50 border border-emerald-200 rounded-lg flex flex-col justify-center items-center">
              <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Processed Net Pay</span>
              <span className="text-2xl font-black text-emerald-800 font-mono mt-1">
                {new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(netPay)}
              </span>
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
          Save Payroll
        </button>
      </div>

    </form>
  );
}
