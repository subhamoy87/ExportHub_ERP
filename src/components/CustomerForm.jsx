import React, { useState, useEffect } from 'react';
import { Save, X, Users } from 'lucide-react';

export default function CustomerForm({ initialData, onSave, onCancel }) {
  const [name, setName] = useState('');
  const [code, setCode] = useState('');
  const [status, setStatus] = useState('Active');
  
  const [contactPerson, setContactPerson] = useState('');
  const [email, setEmail] = useState('');
  const [mobile, setMobile] = useState('');

  const [address, setAddress] = useState('');
  const [city, setCity] = useState('');
  const [state, setState] = useState('');
  const [country, setCountry] = useState('India');
  const [zipCode, setZipCode] = useState('');

  const [vatGstin, setVatGstin] = useState('');
  const [stateCodeName, setStateCodeName] = useState('N/A');

  const [portDischarge, setPortDischarge] = useState('');
  const [finalDestination, setFinalDestination] = useState('');

  useEffect(() => {
    if (initialData) {
      setName(initialData.name || '');
      setCode(initialData.code || '');
      setStatus(initialData.status || 'Active');
      
      setContactPerson(initialData.contactPerson || '');
      setEmail(initialData.email || '');
      setMobile(initialData.mobile || '');

      setAddress(initialData.address || '');
      setCity(initialData.city || '');
      setState(initialData.state || '');
      setCountry(initialData.country || 'India');
      setZipCode(initialData.zipCode || '');

      setVatGstin(initialData.vatGstin || '');
      setStateCodeName(initialData.stateCodeName || 'N/A');

      setPortDischarge(initialData.portDischarge || '');
      setFinalDestination(initialData.finalDestination || '');
    } else {
      // Auto generate Customer code
      setCode(`CUST-${Math.floor(1000 + Math.random() * 9000)}`);
    }
  }, [initialData]);

  const handleSubmit = (e) => {
    e.preventDefault();

    if (!name) { alert('Company Name is required.'); return; }
    if (!code) { alert('Customer Code is required.'); return; }
    if (!address) { alert('Street Address is required.'); return; }

    const formData = {
      name,
      code,
      status,
      contactPerson,
      email,
      mobile,
      address,
      city,
      state,
      country,
      zipCode,
      vatGstin,
      stateCodeName,
      portDischarge,
      finalDestination
    };

    onSave(formData);
  };

  return (
    <form onSubmit={handleSubmit} className="bg-white border border-slate-200 rounded-xl shadow-xs overflow-hidden max-w-5xl mx-auto animate-fade-in pb-8">
      {/* Form Header */}
      <div className="bg-slate-50 border-b border-slate-200 px-6 py-4 flex items-center justify-between">
        <div className="flex items-center gap-2.5">
          <div className="h-9 w-9 bg-emerald-50 text-emerald-700 rounded-lg flex items-center justify-center">
            <Users className="h-5 w-5" />
          </div>
          <div>
            <h2 className="text-base font-bold text-slate-800">
              {initialData ? 'Edit Customer Profile' : 'Add New Customer'}
            </h2>
            <p className="text-xs text-slate-400">Establish customer/buyer identity details for invoices</p>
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
            <Save className="h-3.5 w-3.5" /> Save Customer
          </button>
        </div>
      </div>

      <div className="p-6 space-y-6">
        
        {/* Section 1: General Info & Contact */}
        <div className="space-y-4 p-4 border border-slate-100 rounded-lg bg-slate-50/50">
          <h3 className="text-sm font-bold text-slate-700 uppercase tracking-wider border-b border-slate-200 pb-1.5">General Information</h3>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="md:col-span-2">
              <label className="block text-xs font-bold text-slate-500 uppercase mb-1">Company / Buyer Name *</label>
              <input
                type="text"
                required
                placeholder="e.g. SC SERENIA SRL"
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full p-2.5 bg-white border border-slate-200 rounded-lg text-sm text-slate-700 focus:outline-none focus:ring-1 focus:ring-emerald-600 focus:border-emerald-600 transition-shadow"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-500 uppercase mb-1">Customer Code *</label>
              <input
                type="text"
                required
                value={code}
                onChange={(e) => setCode(e.target.value)}
                className="w-full p-2.5 bg-white border border-slate-200 rounded-lg text-sm text-slate-700 focus:outline-none focus:ring-1 focus:ring-emerald-600 focus:border-emerald-600 transition-shadow font-mono font-semibold"
              />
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
            <div>
              <label className="block text-xs font-bold text-slate-500 uppercase mb-1">Contact Person Name</label>
              <input
                type="text"
                placeholder="e.g. John Doe"
                value={contactPerson}
                onChange={(e) => setContactPerson(e.target.value)}
                className="w-full p-2.5 bg-white border border-slate-200 rounded-lg text-sm text-slate-700 focus:outline-none focus:ring-1 focus:ring-emerald-600 focus:border-emerald-600 transition-shadow"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-500 uppercase mb-1">Email ID</label>
              <input
                type="email"
                placeholder="e.g. john@serenia.ro"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full p-2.5 bg-white border border-slate-200 rounded-lg text-sm text-slate-700 focus:outline-none focus:ring-1 focus:ring-emerald-600 focus:border-emerald-600 transition-shadow"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-500 uppercase mb-1">Mobile / Phone</label>
              <input
                type="text"
                placeholder="e.g. +40 722 123 456"
                value={mobile}
                onChange={(e) => setMobile(e.target.value)}
                className="w-full p-2.5 bg-white border border-slate-200 rounded-lg text-sm text-slate-700 focus:outline-none focus:ring-1 focus:ring-emerald-600 focus:border-emerald-600 transition-shadow"
              />
            </div>
          </div>
        </div>

        {/* Section 2: Address & Location */}
        <div className="space-y-4 p-4 border border-slate-100 rounded-lg bg-slate-50/50">
          <h3 className="text-sm font-bold text-slate-700 uppercase tracking-wider border-b border-slate-200 pb-1.5">Address &amp; Location</h3>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="md:col-span-3">
              <label className="block text-xs font-bold text-slate-500 uppercase mb-1">Full Billing Address *</label>
              <textarea
                rows="2"
                required
                placeholder="Street Address, Area, Landmark"
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                className="w-full p-2.5 bg-white border border-slate-200 rounded-lg text-sm text-slate-700 focus:outline-none focus:ring-1 focus:ring-emerald-600 focus:border-emerald-600 transition-shadow"
              ></textarea>
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-500 uppercase mb-1">City</label>
              <input
                type="text"
                placeholder="e.g. Bucharest"
                value={city}
                onChange={(e) => setCity(e.target.value)}
                className="w-full p-2.5 bg-white border border-slate-200 rounded-lg text-sm text-slate-700 focus:outline-none focus:ring-1 focus:ring-emerald-600 focus:border-emerald-600 transition-shadow"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-500 uppercase mb-1">State / Province</label>
              <input
                type="text"
                placeholder="e.g. Sector 1"
                value={state}
                onChange={(e) => setState(e.target.value)}
                className="w-full p-2.5 bg-white border border-slate-200 rounded-lg text-sm text-slate-700 focus:outline-none focus:ring-1 focus:ring-emerald-600 focus:border-emerald-600 transition-shadow"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-500 uppercase mb-1">Country</label>
              <input
                type="text"
                placeholder="e.g. Romania"
                value={country}
                onChange={(e) => setCountry(e.target.value)}
                className="w-full p-2.5 bg-white border border-slate-200 rounded-lg text-sm text-slate-700 focus:outline-none focus:ring-1 focus:ring-emerald-600 focus:border-emerald-600 transition-shadow"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-500 uppercase mb-1">ZIP / Postal Code</label>
              <input
                type="text"
                placeholder="e.g. 010011"
                value={zipCode}
                onChange={(e) => setZipCode(e.target.value)}
                className="w-full p-2.5 bg-white border border-slate-200 rounded-lg text-sm text-slate-700 focus:outline-none focus:ring-1 focus:ring-emerald-600 focus:border-emerald-600 transition-shadow"
              />
            </div>
          </div>
        </div>

        {/* Section 3: Tax, Billing & Logistics */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          
          {/* Tax Information */}
          <div className="space-y-4 p-4 border border-slate-100 rounded-lg bg-slate-50/50">
            <h3 className="text-sm font-bold text-slate-700 uppercase tracking-wider border-b border-slate-200 pb-1.5">Tax Details</h3>
            <div className="space-y-3 pt-2">
              <div>
                <label className="block text-xs font-bold text-slate-500 uppercase mb-1">GSTIN / VAT Number / Registration No</label>
                <input
                  type="text"
                  placeholder="e.g. RO12345678"
                  value={vatGstin}
                  onChange={(e) => setVatGstin(e.target.value)}
                  className="w-full p-2.5 bg-white border border-slate-200 rounded-lg text-sm text-slate-700 focus:outline-none focus:ring-1 focus:ring-emerald-600 focus:border-emerald-600 transition-shadow font-mono"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-500 uppercase mb-1">State Name (Code) - For Domestic Invoices</label>
                <input
                  type="text"
                  placeholder="e.g. Delhi (07) or Romania (99)"
                  value={stateCodeName}
                  onChange={(e) => setStateCodeName(e.target.value)}
                  className="w-full p-2.5 bg-white border border-slate-200 rounded-lg text-sm text-slate-700 focus:outline-none focus:ring-1 focus:ring-emerald-600 focus:border-emerald-600 transition-shadow"
                />
              </div>
            </div>
          </div>

          {/* Shipping / Port details */}
          <div className="space-y-4 p-4 border border-slate-100 rounded-lg bg-slate-50/50">
            <h3 className="text-sm font-bold text-slate-700 uppercase tracking-wider border-b border-slate-200 pb-1.5">Logistics Details (For Export Invoices)</h3>
            <div className="space-y-3 pt-2">
              <div>
                <label className="block text-xs font-bold text-slate-500 uppercase mb-1">Port of Discharge</label>
                <input
                  type="text"
                  placeholder="e.g. Constanta Port, Romania"
                  value={portDischarge}
                  onChange={(e) => setPortDischarge(e.target.value)}
                  className="w-full p-2.5 bg-white border border-slate-200 rounded-lg text-sm text-slate-700 focus:outline-none focus:ring-1 focus:ring-emerald-600 focus:border-emerald-600 transition-shadow"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-500 uppercase mb-1">Final Destination</label>
                <input
                  type="text"
                  placeholder="e.g. Bucharest, Romania"
                  value={finalDestination}
                  onChange={(e) => setFinalDestination(e.target.value)}
                  className="w-full p-2.5 bg-white border border-slate-200 rounded-lg text-sm text-slate-700 focus:outline-none focus:ring-1 focus:ring-emerald-600 focus:border-emerald-600 transition-shadow"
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
          Save Customer Profile
        </button>
      </div>

    </form>
  );
}
