import React, { useState, useEffect } from 'react';
import { Save, X, Upload, ShieldAlert } from 'lucide-react';
import { compressImageFile, compressBase64Image } from '../utils/imageCompressor';

export default function SellerForm({ initialData, onSave, onCancel }) {
  const [name, setName] = useState('');
  const [code, setCode] = useState('');
  const [status, setStatus] = useState('Active');
  
  const [contactPerson, setContactPerson] = useState('');
  const [email, setEmail] = useState('');
  const [mobile, setMobile] = useState('');

  const [city, setCity] = useState('');
  const [country, setCountry] = useState('India');
  const [address, setAddress] = useState('');

  const [gstin, setGstin] = useState('');
  const [pan, setPan] = useState('');
  const [iec, setIec] = useState('');
  const [adCode, setAdCode] = useState('');
  const [rexCode, setRexCode] = useState('');
  const [lutArn, setLutArn] = useState('');

  const [bankName, setBankName] = useState('');
  const [accountNo, setAccountNo] = useState('');
  const [ifscCode, setIfscCode] = useState('');
  const [swiftCode, setSwiftCode] = useState('');
  const [branchName, setBranchName] = useState('');
  const [accountName, setAccountName] = useState('');
  const [bankAddress, setBankAddress] = useState('');

  const [signature, setSignature] = useState('');
  const [stamp, setStamp] = useState('');

  useEffect(() => {
    if (initialData) {
      setName(initialData.name || '');
      setCode(initialData.code || '');
      setStatus(initialData.status || 'Active');
      
      setContactPerson(initialData.contactPerson || '');
      setEmail(initialData.email || '');
      setMobile(initialData.mobile || '');

      setCity(initialData.city || '');
      setCountry(initialData.country || 'India');
      setAddress(initialData.address || '');

      setGstin(initialData.gstin || '');
      setPan(initialData.pan || '');
      setIec(initialData.iec || '');
      setAdCode(initialData.adCode || '');
      setRexCode(initialData.rexCode || '');
      setLutArn(initialData.lutArn || '');

      setBankName(initialData.bankName || '');
      setAccountNo(initialData.accountNo || '');
      setIfscCode(initialData.ifscCode || '');
      setSwiftCode(initialData.swiftCode || initialData.swift || '');
      setBranchName(initialData.branchName || '');
      setAccountName(initialData.accountName || '');
      setBankAddress(initialData.bankAddress || '');

      setSignature(initialData.signature || '');
      setStamp(initialData.stamp || '');
    } else {
      // Auto generate Seller code
      setCode(`SELL-${Math.floor(1000 + Math.random() * 9000)}`);
    }
  }, [initialData]);

  // File to base64 converter helper with automatic compression
  const handleImageUpload = async (e, setter) => {
    const file = e.target.files[0];
    if (file) {
      if (file.size > 10 * 1024 * 1024) {
        alert('File size too large. Please select an image under 10MB.');
        return;
      }
      try {
        const compressed = await compressImageFile(file, { maxWidth: 600, maxHeight: 300, quality: 0.75 });
        setter(compressed);
      } catch (err) {
        console.warn('Image compression fallback:', err);
        const reader = new FileReader();
        reader.onloadend = () => {
          setter(reader.result);
        };
        reader.readAsDataURL(file);
      }
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();

    if (!name) { alert('Company Name is required.'); return; }
    if (!code) { alert('Seller Code is required.'); return; }
    if (!city) { alert('City is required.'); return; }

    let finalSignature = signature;
    if (finalSignature && finalSignature.length > 40000) {
      try {
        finalSignature = await compressBase64Image(finalSignature, { maxWidth: 600, maxHeight: 300, quality: 0.75 });
      } catch (err) {
        console.warn('Signature compression in handleSubmit failed:', err);
      }
    }

    let finalStamp = stamp;
    if (finalStamp && finalStamp.length > 40000) {
      try {
        finalStamp = await compressBase64Image(finalStamp, { maxWidth: 600, maxHeight: 300, quality: 0.75 });
      } catch (err) {
        console.warn('Stamp compression in handleSubmit failed:', err);
      }
    }

    const formData = {
      name,
      code,
      status,
      contactPerson,
      email,
      mobile,
      city,
      country,
      address,
      gstin,
      pan,
      iec,
      adCode,
      rexCode,
      lutArn,
      bankName,
      accountNo,
      ifscCode,
      swiftCode,
      branchName,
      accountName,
      bankAddress,
      signature: finalSignature,
      stamp: finalStamp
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
              {initialData ? 'Edit Seller Profile' : 'Add New Seller'}
            </h2>
            <p className="text-xs text-slate-400">Establish seller/exporter identity details for invoices</p>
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
            <Save className="h-3.5 w-3.5" /> Save Profile
          </button>
        </div>
      </div>

      <div className="p-6 space-y-6">
        
        {/* Section 1: General Info & Contact */}
        <div className="space-y-4 p-4 border border-slate-100 rounded-lg bg-slate-50/50">
          <h3 className="text-sm font-bold text-slate-700 uppercase tracking-wider border-b border-slate-200 pb-1.5">General Information</h3>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="md:col-span-2">
              <label className="block text-xs font-bold text-slate-500 uppercase mb-1">Company / Entity Name *</label>
              <input
                type="text"
                required
                placeholder="e.g. Spotdeal Enterprises"
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full p-2.5 bg-white border border-slate-200 rounded-lg text-sm text-slate-700 focus:outline-none focus:ring-1 focus:ring-emerald-600 focus:border-emerald-600 transition-shadow"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-500 uppercase mb-1">Seller Code *</label>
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
                placeholder="e.g. Priya Paul"
                value={contactPerson}
                onChange={(e) => setContactPerson(e.target.value)}
                className="w-full p-2.5 bg-white border border-slate-200 rounded-lg text-sm text-slate-700 focus:outline-none focus:ring-1 focus:ring-emerald-600 focus:border-emerald-600 transition-shadow"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-500 uppercase mb-1">Email ID</label>
              <input
                type="email"
                placeholder="e.g. seller@company.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full p-2.5 bg-white border border-slate-200 rounded-lg text-sm text-slate-700 focus:outline-none focus:ring-1 focus:ring-emerald-600 focus:border-emerald-600 transition-shadow"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-500 uppercase mb-1">Mobile / Phone</label>
              <input
                type="text"
                placeholder="e.g. 9830098300"
                value={mobile}
                onChange={(e) => setMobile(e.target.value)}
                className="w-full p-2.5 bg-white border border-slate-200 rounded-lg text-sm text-slate-700 focus:outline-none focus:ring-1 focus:ring-emerald-600 focus:border-emerald-600 transition-shadow"
              />
            </div>
          </div>
        </div>

        {/* Section 2: Address / Location */}
        <div className="space-y-4 p-4 border border-slate-100 rounded-lg bg-slate-50/50">
          <h3 className="text-sm font-bold text-slate-700 uppercase tracking-wider border-b border-slate-200 pb-1.5">Address &amp; Location</h3>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold text-slate-500 uppercase mb-1">City *</label>
              <input
                type="text"
                required
                placeholder="e.g. Kolkata"
                value={city}
                onChange={(e) => setCity(e.target.value)}
                className="w-full p-2.5 bg-white border border-slate-200 rounded-lg text-sm text-slate-700 focus:outline-none focus:ring-1 focus:ring-emerald-600 focus:border-emerald-600 transition-shadow"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-500 uppercase mb-1">Country</label>
              <input
                type="text"
                placeholder="e.g. India"
                value={country}
                onChange={(e) => setCountry(e.target.value)}
                className="w-full p-2.5 bg-white border border-slate-200 rounded-lg text-sm text-slate-700 focus:outline-none focus:ring-1 focus:ring-emerald-600 focus:border-emerald-600 transition-shadow"
              />
            </div>
            <div className="md:col-span-2">
              <label className="block text-xs font-bold text-slate-500 uppercase mb-1">Full Billing Address</label>
              <textarea
                rows="2"
                placeholder="e.g. 12, Park Street, Kolkata - 700016"
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                className="w-full p-2.5 bg-white border border-slate-200 rounded-lg text-sm text-slate-700 focus:outline-none focus:ring-1 focus:ring-emerald-600 focus:border-emerald-600 transition-shadow"
              ></textarea>
            </div>
          </div>
        </div>

        {/* Section 3: Tax / Export Info & Bank Details */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {/* Tax Information */}
          <div className="space-y-4 p-4 border border-slate-100 rounded-lg bg-slate-50/50 flex flex-col justify-between">
            <h3 className="text-sm font-bold text-slate-700 uppercase tracking-wider border-b border-slate-200 pb-1.5">Tax &amp; Export Information</h3>
            <div className="grid grid-cols-2 gap-3 flex-1 pt-2">
              <div>
                <label className="block text-xs font-bold text-slate-500 uppercase mb-1">GSTIN</label>
                <input
                  type="text"
                  placeholder="e.g. 19AAAAA0000A1Z5"
                  value={gstin}
                  onChange={(e) => setGstin(e.target.value)}
                  className="w-full p-2.5 bg-white border border-slate-200 rounded-lg text-sm text-slate-700 focus:outline-none focus:ring-1 focus:ring-emerald-600 focus:border-emerald-600 transition-shadow font-mono"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-500 uppercase mb-1">PAN Number</label>
                <input
                  type="text"
                  placeholder="e.g. AAAA0000A"
                  value={pan}
                  onChange={(e) => setPan(e.target.value)}
                  className="w-full p-2.5 bg-white border border-slate-200 rounded-lg text-sm text-slate-700 focus:outline-none focus:ring-1 focus:ring-emerald-600 focus:border-emerald-600 transition-shadow font-mono"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-500 uppercase mb-1">IEC Code</label>
                <input
                  type="text"
                  placeholder="Importer Exporter Code"
                  value={iec}
                  onChange={(e) => setIec(e.target.value)}
                  className="w-full p-2.5 bg-white border border-slate-200 rounded-lg text-sm text-slate-700 focus:outline-none focus:ring-1 focus:ring-emerald-600 focus:border-emerald-600 transition-shadow font-mono"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-500 uppercase mb-1">AD Code (Dealer)</label>
                <input
                  type="text"
                  placeholder="AD Code"
                  value={adCode}
                  onChange={(e) => setAdCode(e.target.value)}
                  className="w-full p-2.5 bg-white border border-slate-200 rounded-lg text-sm text-slate-700 focus:outline-none focus:ring-1 focus:ring-emerald-600 focus:border-emerald-600 transition-shadow font-mono"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-500 uppercase mb-1">REX Code</label>
                <input
                  type="text"
                  placeholder="REX system ID"
                  value={rexCode}
                  onChange={(e) => setRexCode(e.target.value)}
                  className="w-full p-2.5 bg-white border border-slate-200 rounded-lg text-sm text-slate-700 focus:outline-none focus:ring-1 focus:ring-emerald-600 focus:border-emerald-600 transition-shadow font-mono"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-500 uppercase mb-1">LUT ARN Number</label>
                <input
                  type="text"
                  placeholder="LUT ARN details"
                  value={lutArn}
                  onChange={(e) => setLutArn(e.target.value)}
                  className="w-full p-2.5 bg-white border border-slate-200 rounded-lg text-sm text-slate-700 focus:outline-none focus:ring-1 focus:ring-emerald-600 focus:border-emerald-600 transition-shadow font-mono"
                />
              </div>
            </div>
          </div>

          {/* Bank Information */}
          <div className="space-y-4 p-4 border border-slate-100 rounded-lg bg-slate-50/50 flex flex-col justify-between">
            <h3 className="text-sm font-bold text-slate-700 uppercase tracking-wider border-b border-slate-200 pb-1.5">Bank Account Details</h3>
            <div className="grid grid-cols-2 gap-3 flex-1 pt-2">
              <div className="col-span-2">
                <label className="block text-xs font-bold text-slate-500 uppercase mb-1">Bank Name</label>
                <input
                  type="text"
                  placeholder="e.g. HDFC BANK LTD"
                  value={bankName}
                  onChange={(e) => setBankName(e.target.value)}
                  className="w-full p-2.5 bg-white border border-slate-200 rounded-lg text-sm text-slate-700 focus:outline-none focus:ring-1 focus:ring-emerald-600 focus:border-emerald-600 transition-shadow font-medium"
                />
              </div>
              <div className="col-span-2">
                <label className="block text-xs font-bold text-slate-500 uppercase mb-1">Account Name</label>
                <input
                  type="text"
                  placeholder="Beneficiary Account Name"
                  value={accountName}
                  onChange={(e) => setAccountName(e.target.value)}
                  className="w-full p-2.5 bg-white border border-slate-200 rounded-lg text-sm text-slate-700 focus:outline-none focus:ring-1 focus:ring-emerald-600 focus:border-emerald-600 transition-shadow font-medium"
                />
              </div>
              <div className="col-span-2">
                <label className="block text-xs font-bold text-slate-500 uppercase mb-1">Account Number</label>
                <input
                  type="text"
                  placeholder="Bank Account No"
                  value={accountNo}
                  onChange={(e) => setAccountNo(e.target.value)}
                  className="w-full p-2.5 bg-white border border-slate-200 rounded-lg text-sm text-slate-700 focus:outline-none focus:ring-1 focus:ring-emerald-600 focus:border-emerald-600 transition-shadow font-semibold"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-500 uppercase mb-1">IFSC Code</label>
                <input
                  type="text"
                  placeholder="IFSC Code"
                  value={ifscCode}
                  onChange={(e) => setIfscCode(e.target.value)}
                  className="w-full p-2.5 bg-white border border-slate-200 rounded-lg text-sm text-slate-700 focus:outline-none focus:ring-1 focus:ring-emerald-600 focus:border-emerald-600 transition-shadow font-mono"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-500 uppercase mb-1">SWIFT Code</label>
                <input
                  type="text"
                  placeholder="SWIFT / BIC Code"
                  value={swiftCode}
                  onChange={(e) => setSwiftCode(e.target.value)}
                  className="w-full p-2.5 bg-white border border-slate-200 rounded-lg text-sm text-slate-700 focus:outline-none focus:ring-1 focus:ring-emerald-600 focus:border-emerald-600 transition-shadow font-mono"
                />
              </div>
              <div className="col-span-2">
                <label className="block text-xs font-bold text-slate-500 uppercase mb-1">Branch Name</label>
                <input
                  type="text"
                  placeholder="Branch location"
                  value={branchName}
                  onChange={(e) => setBranchName(e.target.value)}
                  className="w-full p-2.5 bg-white border border-slate-200 rounded-lg text-sm text-slate-700 focus:outline-none focus:ring-1 focus:ring-emerald-600 focus:border-emerald-600 transition-shadow"
                />
              </div>
              <div className="col-span-2">
                <label className="block text-xs font-bold text-slate-500 uppercase mb-1">Bank Address</label>
                <textarea
                  rows={2}
                  placeholder="Bank Branch Address details"
                  value={bankAddress}
                  onChange={(e) => setBankAddress(e.target.value)}
                  className="w-full p-2.5 bg-white border border-slate-200 rounded-lg text-sm text-slate-700 focus:outline-none focus:ring-1 focus:ring-emerald-600 focus:border-emerald-600 transition-shadow font-medium"
                />
              </div>
            </div>
          </div>
        </div>

        {/* Section 4: Signature and Stamp uploads */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {/* Signature */}
          <div className="p-4 border border-slate-100 rounded-lg bg-slate-50/50 flex gap-4 items-center">
            <div className="flex-1 space-y-1">
              <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider border-b border-slate-200 pb-1.5 mb-2">Authorized Signature</label>
              <p className="text-[10px] text-slate-400 font-medium">Upload signature image with transparent/white background (Max 2MB)</p>
              <div className="flex items-center gap-3 pt-2">
                <label className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-xs rounded-md border border-slate-350 transition-colors cursor-pointer border-dashed">
                  <Upload className="h-3.5 w-3.5" />
                  <span>Upload Image</span>
                  <input
                    type="file"
                    accept="image/*"
                    onChange={(e) => handleImageUpload(e, setSignature)}
                    className="hidden"
                  />
                </label>
                {signature && (
                  <button
                    type="button"
                    onClick={() => setSignature('')}
                    className="text-xs text-rose-600 hover:text-rose-700 font-semibold"
                  >
                    Remove
                  </button>
                )}
              </div>
            </div>
            <div className="h-16 w-32 border border-slate-200 border-dashed rounded-md flex items-center justify-center bg-white overflow-hidden shrink-0">
              {signature ? (
                <img src={signature} alt="Signature preview" className="max-h-full max-w-full object-contain" />
              ) : (
                <span className="text-[9px] text-slate-400 text-center px-2">No Signature</span>
              )}
            </div>
          </div>

          {/* Stamp */}
          <div className="p-4 border border-slate-100 rounded-lg bg-slate-50/50 flex gap-4 items-center">
            <div className="flex-1 space-y-1">
              <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider border-b border-slate-200 pb-1.5 mb-2">Company Stamp</label>
              <p className="text-[10px] text-slate-400 font-medium">Upload round stamp with transparent background (Max 2MB)</p>
              <div className="flex items-center gap-3 pt-2">
                <label className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-xs rounded-md border border-slate-350 transition-colors cursor-pointer border-dashed">
                  <Upload className="h-3.5 w-3.5" />
                  <span>Upload Image</span>
                  <input
                    type="file"
                    accept="image/*"
                    onChange={(e) => handleImageUpload(e, setStamp)}
                    className="hidden"
                  />
                </label>
                {stamp && (
                  <button
                    type="button"
                    onClick={() => setStamp('')}
                    className="text-xs text-rose-600 hover:text-rose-700 font-semibold"
                  >
                    Remove
                  </button>
                )}
              </div>
            </div>
            <div className="h-16 w-32 border border-slate-200 border-dashed rounded-md flex items-center justify-center bg-white overflow-hidden shrink-0">
              {stamp ? (
                <img src={stamp} alt="Stamp preview" className="max-h-full max-w-full object-contain" />
              ) : (
                <span className="text-[9px] text-slate-400 text-center px-2">No Stamp</span>
              )}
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
          Save Seller Profile
        </button>
      </div>

    </form>
  );
}
