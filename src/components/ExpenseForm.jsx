import React, { useState, useEffect } from 'react';
import { Save, X, Receipt, CreditCard, Landmark, Coins, Calendar } from 'lucide-react';

export default function ExpenseForm({ initialData, onSave, onCancel }) {
  const [title, setTitle] = useState('');
  const [vendor, setVendor] = useState('');
  const [voucherNo, setVoucherNo] = useState('');
  const [date, setDate] = useState('');
  const [category, setCategory] = useState('Office');
  const [mode, setMode] = useState('Cash');
  
  const [amount, setAmount] = useState(0);
  const [status, setStatus] = useState('Approved');

  useEffect(() => {
    if (initialData) {
      setTitle(initialData.title || '');
      setVendor(initialData.vendor || '');
      setVoucherNo(initialData.voucherNo || '');
      setDate(initialData.date || '');
      setCategory(initialData.category || 'Office');
      setMode(initialData.mode || 'Cash');
      setAmount(initialData.amount || 0);
      setStatus(initialData.status || 'Approved');
    } else {
      // Auto generate Voucher code
      setVoucherNo(`EXP-${Math.floor(1000 + Math.random() * 9000)}`);
      setDate(new Date().toISOString().split('T')[0]);
    }
  }, [initialData]);

  const handleSubmit = (e) => {
    e.preventDefault();

    if (!title) { alert('Expense Title is required.'); return; }
    if (!vendor) { alert('Recipient / Vendor is required.'); return; }
    if (!voucherNo) { alert('Voucher Number is required.'); return; }
    if (!date) { alert('Voucher Date is required.'); return; }
    if (amount <= 0) { alert('Amount must be greater than 0.'); return; }

    const formData = {
      title,
      vendor,
      voucherNo,
      date,
      category,
      mode,
      amount: parseFloat(amount) || 0,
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
            <Receipt className="h-5 w-5" />
          </div>
          <div>
            <h2 className="text-base font-bold text-slate-800">
              {initialData ? 'Edit Expense Record' : 'Record New Expense'}
            </h2>
            <p className="text-xs text-slate-400">Establish expense voucher parameters, recipient details, and payment modes</p>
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
            <Save className="h-3.5 w-3.5" /> Save Expense
          </button>
        </div>
      </div>

      <div className="p-6 space-y-6">
        
        {/* Section 1: General Info & Paid to */}
        <div className="space-y-4 p-4 border border-slate-100 rounded-lg bg-slate-50/50">
          <h3 className="text-sm font-bold text-slate-700 uppercase tracking-wider border-b border-slate-200 pb-1.5">Voucher details &amp; Recipient</h3>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="md:col-span-2">
              <label className="block text-xs font-bold text-slate-500 uppercase mb-1">Expense Title / Description *</label>
              <input
                type="text"
                required
                placeholder="e.g. Office Supplies"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                className="w-full p-2.5 bg-white border border-slate-200 rounded-lg text-sm text-slate-700 focus:outline-none focus:ring-1 focus:ring-emerald-600 focus:border-emerald-600 transition-shadow"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-500 uppercase mb-1">Voucher Number *</label>
              <input
                type="text"
                required
                value={voucherNo}
                onChange={(e) => setVoucherNo(e.target.value)}
                className="w-full p-2.5 bg-white border border-slate-200 rounded-lg text-sm text-slate-700 focus:outline-none focus:ring-1 focus:ring-emerald-600 focus:border-emerald-600 transition-shadow font-mono font-semibold"
              />
            </div>
            <div className="md:col-span-2">
              <label className="block text-xs font-bold text-slate-500 uppercase mb-1">Paid To / Recipient / Vendor *</label>
              <input
                type="text"
                required
                placeholder="e.g. Staples Business"
                value={vendor}
                onChange={(e) => setVendor(e.target.value)}
                className="w-full p-2.5 bg-white border border-slate-200 rounded-lg text-sm text-slate-700 focus:outline-none focus:ring-1 focus:ring-emerald-600 focus:border-emerald-600 transition-shadow"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-500 uppercase mb-1">Voucher Date *</label>
              <div className="relative">
                <Calendar className="absolute left-2.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400 pointer-events-none" />
                <input
                  type="date"
                  required
                  value={date}
                  onChange={(e) => setDate(e.target.value)}
                  className="w-full pl-9 pr-2.5 py-2.5 bg-white border border-slate-200 rounded-lg text-sm text-slate-700 focus:outline-none focus:ring-1 focus:ring-emerald-600 focus:border-emerald-600 transition-shadow font-semibold"
                />
              </div>
            </div>
          </div>
        </div>

        {/* Section 2: Financial Categorization & Status */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          
          {/* Categorization & Mode */}
          <div className="space-y-4 p-4 border border-slate-100 rounded-lg bg-slate-50/50 flex flex-col justify-between">
            <h3 className="text-sm font-bold text-slate-700 uppercase tracking-wider border-b border-slate-200 pb-1.5">Tax Taxonomy</h3>
            <div className="grid grid-cols-2 gap-4 pt-2 flex-1">
              <div>
                <label className="block text-xs font-bold text-slate-500 uppercase mb-1">Category</label>
                <select
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                  className="w-full p-2.5 bg-white border border-slate-200 rounded-lg text-sm text-slate-700 focus:outline-none focus:ring-1 focus:ring-emerald-600 focus:border-emerald-600 transition-shadow font-semibold"
                >
                  <option value="Rent">Rent</option>
                  <option value="Utilities">Utilities</option>
                  <option value="Travel">Travel</option>
                  <option value="Office">Office</option>
                  <option value="Logistics">Logistics</option>
                  <option value="Marketing">Marketing</option>
                  <option value="Others">Others</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-500 uppercase mb-1">Payment Mode</label>
                <select
                  value={mode}
                  onChange={(e) => setMode(e.target.value)}
                  className="w-full p-2.5 bg-white border border-slate-200 rounded-lg text-sm text-slate-700 focus:outline-none focus:ring-1 focus:ring-emerald-600 focus:border-emerald-600 transition-shadow font-semibold"
                >
                  <option value="Cash">Cash</option>
                  <option value="Card">Card</option>
                  <option value="Bank">Bank</option>
                </select>
              </div>
            </div>
          </div>

          {/* Amount details */}
          <div className="space-y-4 p-4 border border-slate-100 rounded-lg bg-slate-50/50 flex flex-col justify-between">
            <h3 className="text-sm font-bold text-slate-700 uppercase tracking-wider border-b border-slate-200 pb-1.5">Amount &amp; Approval</h3>
            <div className="grid grid-cols-2 gap-4 pt-2 flex-1">
              <div>
                <label className="block text-xs font-bold text-slate-500 uppercase mb-1">Amount ($) *</label>
                <input
                  type="number"
                  required
                  step="0.01"
                  min="0.01"
                  value={amount}
                  onChange={(e) => setAmount(e.target.value)}
                  className="w-full p-2.5 bg-white border border-slate-200 rounded-lg text-sm text-slate-700 focus:outline-none focus:ring-1 focus:ring-emerald-600 focus:border-emerald-600 transition-shadow font-mono font-semibold"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-500 uppercase mb-1">Approval Status</label>
                <select
                  value={status}
                  onChange={(e) => setStatus(e.target.value)}
                  className="w-full p-2.5 bg-white border border-slate-200 rounded-lg text-sm text-slate-700 focus:outline-none focus:ring-1 focus:ring-emerald-600 focus:border-emerald-600 transition-shadow font-semibold"
                >
                  <option value="Approved">Approved</option>
                  <option value="Pending">Pending</option>
                </select>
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
          Save Expense
        </button>
      </div>

    </form>
  );
}
