import React, { useState, useEffect } from 'react';
import { Save, X, Plus, Trash2, Upload, AlertCircle } from 'lucide-react';
import { compressImageFile, compressBase64Image } from '../utils/imageCompressor';
import {
  findMatchingSeller,
  findMatchingCustomer,
  getPackingListSellerFields,
  getPackingListCustomerFields
} from '../utils/entityMatcher';

export default function PackingListForm({ sellersList = [], customersList = [], initialData, onSave, onCancel }) {
  const [formData, setFormData] = useState({
    docType: 'packing',
    pl_s_name: 'Spotdeal Enterprises',
    pl_s_contact: 'Priya Paul',
    pl_s_email: 'spotdealenterprises@gmail.com',
    pl_s_mobile: '9830098300',
    pl_s_address: '12, Park Street, Kolkata - 700016',
    pl_s_gstin: '19ELHPP5387P1ZW',
    pl_s_iec: 'ELHPP5387P',
    pl_s_rex: 'INREXELHPP5387PEC029',
    pl_s_ad_code: '051012A',
    pl_lut: 'AD190226012959Q',
    pl_s_ifsc: 'HDFC0000123',

    pl_b_name: '',
    pl_b_contact: '',
    pl_b_email: '',
    pl_b_mobile: '',
    pl_b_address: '',

    pl_inv_number: '',
    pl_inv_date: new Date().toISOString().split('T')[0],
    pl_pre_carriage: '',
    pl_receipt_place: '',
    pl_vessel: '',
    pl_port_load: '',
    pl_port_discharge: '',
    pl_final_dest: '',
    pl_origin: 'India',
    pl_destination: '',
    pl_terms: '',
    status: 'Draft',
    signature: '',
    products: [{ marks: '', pkgs: '', desc: '', hsn: '', qty: '', nwt: '', gwt: '' }]
  });

  const [errors, setErrors] = useState({});
  const [sigPreview, setSigPreview] = useState('');

  useEffect(() => {
    if (initialData) {
      const rawSeller = initialData.pl_s_name || initialData.s_name || initialData.sellerName || '';
      const matchedSeller = findMatchingSeller(rawSeller, sellersList) || (sellersList.length > 0 && !rawSeller ? sellersList[0] : null);

      const rawCustomer = initialData.pl_b_name || initialData.b_name || initialData.buyerName || '';
      const rawAddress = initialData.pl_b_address || initialData.b_address || '';
      const matchedCustomer = findMatchingCustomer(rawCustomer, rawAddress, customersList);

      const sellerFields = getPackingListSellerFields(matchedSeller, initialData);
      const customerFields = getPackingListCustomerFields(matchedCustomer, initialData);

      setFormData(prev => ({
        ...prev,
        ...initialData,
        ...sellerFields,
        ...customerFields,
        products: initialData.products?.length ? initialData.products : [{ marks: '', pkgs: '', desc: '', hsn: '', qty: '', nwt: '', gwt: '' }]
      }));

      const finalSig = initialData.signature || sellerFields.signature || '';
      if (finalSig) {
        setSigPreview(finalSig);
      }
    } else if (sellersList.length > 0) {
      const defaultSeller = sellersList[0];
      const sellerFields = getPackingListSellerFields(defaultSeller, {});
      setFormData(prev => ({
        ...prev,
        ...sellerFields
      }));
      if (defaultSeller.signature) {
        setSigPreview(defaultSeller.signature);
      }
    }
  }, [initialData, sellersList, customersList]);

  const handleSellerChange = (name) => {
    const selected = findMatchingSeller(name, sellersList);
    const sellerFields = getPackingListSellerFields(selected, { pl_s_name: name });
    setFormData(prev => ({ ...prev, ...sellerFields }));
    if (sellerFields.signature) {
      setSigPreview(sellerFields.signature);
    }

    setErrors(prev => {
      const copy = { ...prev };
      delete copy.pl_s_name;
      delete copy.pl_s_contact;
      delete copy.pl_s_address;
      return copy;
    });
  };

  const handleCustomerChange = (name) => {
    const selected = findMatchingCustomer(name, '', customersList);
    const customerFields = getPackingListCustomerFields(selected, { pl_b_name: name });
    setFormData(prev => ({ ...prev, ...customerFields }));

    setErrors(prev => {
      const copy = { ...prev };
      delete copy.pl_b_name;
      delete copy.pl_b_address;
      return copy;
    });
  };

  const handleChange = (e) => {
    const { id, value } = e.target;
    setFormData(prev => ({ ...prev, [id]: value }));
    if (errors[id]) {
      setErrors(prev => {
        const copy = { ...prev };
        delete copy[id];
        return copy;
      });
    }
  };

  const handleProductChange = (index, field, value) => {
    const updatedProducts = [...formData.products];
    updatedProducts[index] = {
      ...updatedProducts[index],
      [field]: value
    };
    setFormData(prev => ({ ...prev, products: updatedProducts }));
  };

  const addProductRow = () => {
    setFormData(prev => ({
      ...prev,
      products: [...prev.products, { marks: '', pkgs: '', desc: '', hsn: '', qty: '', nwt: '', gwt: '' }]
    }));
  };

  const removeProductRow = (index) => {
    if (formData.products.length === 1) return;
    const updatedProducts = formData.products.filter((_, i) => i !== index);
    setFormData(prev => ({ ...prev, products: updatedProducts }));
  };

  const handleSignatureUpload = async (e) => {
    const file = e.target.files[0];
    if (file) {
      if (file.size > 10 * 1024 * 1024) {
        alert('File size too large. Please select an image under 10MB.');
        return;
      }
      try {
        const compressedBase64 = await compressImageFile(file, { maxWidth: 600, maxHeight: 300, quality: 0.75 });
        setFormData(prev => ({ ...prev, signature: compressedBase64 }));
        setSigPreview(compressedBase64);
        setErrors(prev => {
          const copy = { ...prev };
          delete copy.signature;
          return copy;
        });
      } catch (err) {
        console.warn('Signature compression failed, using standard reader:', err);
        const reader = new FileReader();
        reader.onload = (event) => {
          const base64 = event.target.result;
          setFormData(prev => ({ ...prev, signature: base64 }));
          setSigPreview(base64);
          setErrors(prev => {
            const copy = { ...prev };
            delete copy.signature;
            return copy;
          });
        };
        reader.readAsDataURL(file);
      }
    }
  };

  // Calculations
  const calculateTotals = () => {
    let totalQty = 0;
    let totalNwt = 0;
    let totalGwt = 0;
    let totalPkgs = 0;
    let hasQty = false;
    let hasNwt = false;
    let hasGwt = false;
    let hasPkgs = false;

    formData.products.forEach(item => {
      if (item.qty !== '' && item.qty !== null && item.qty !== undefined && !isNaN(item.qty)) {
        totalQty += parseFloat(item.qty) || 0;
        hasQty = true;
      }
      if (item.nwt !== '' && item.nwt !== null && item.nwt !== undefined && !isNaN(item.nwt)) {
        totalNwt += parseFloat(item.nwt) || 0;
        hasNwt = true;
      }
      if (item.gwt !== '' && item.gwt !== null && item.gwt !== undefined && !isNaN(item.gwt)) {
        totalGwt += parseFloat(item.gwt) || 0;
        hasGwt = true;
      }

      if (item.pkgs !== '' && item.pkgs !== null && item.pkgs !== undefined) {
        const pkgCount = parseInt(item.pkgs) || (item.pkgs ? 1 : 0);
        totalPkgs += pkgCount;
        hasPkgs = true;
      }
    });

    return {
      totalQty: hasQty ? totalQty : '',
      totalNwt: hasNwt ? totalNwt : '',
      totalGwt: hasGwt ? totalGwt : '',
      totalPkgs: hasPkgs ? totalPkgs : ''
    };
  };

  const { totalQty, totalNwt, totalGwt, totalPkgs } = calculateTotals();

  const validate = () => {
    const newErrors = {};
    const reqFields = [
      'pl_s_name', 'pl_s_contact', 'pl_s_address', 'pl_b_name', 'pl_b_address',
      'pl_inv_number', 'pl_inv_date', 'pl_pre_carriage', 'pl_receipt_place',
      'pl_vessel', 'pl_port_load', 'pl_port_discharge', 'pl_final_dest',
      'pl_origin', 'pl_destination', 'pl_terms'
    ];

    reqFields.forEach(field => {
      if (!formData[field] || !formData[field].toString().trim()) {
        newErrors[field] = 'Required field';
      }
    });

    if (!formData.signature) {
      newErrors.signature = 'Signature is required';
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!validate()) {
      alert('Validation Error: Please fill all mandatory fields and upload a signature.');
      return;
    }

    let finalSignature = formData.signature;
    if (finalSignature && finalSignature.length > 40000) {
      try {
        finalSignature = await compressBase64Image(finalSignature, { maxWidth: 600, maxHeight: 300, quality: 0.75 });
      } catch (err) {
        console.warn('Signature compression in handleSubmit failed:', err);
      }
    }

    onSave({
      ...formData,
      signature: finalSignature,
      totalQty,
      totalNetWeight: totalNwt,
      totalGrossWeight: totalGwt,
      totalPackages: totalPkgs,
      // Mapping fields for the DocumentManager table listing:
      inv_number: formData.pl_inv_number,
      inv_date: formData.pl_inv_date,
      b_name: formData.pl_b_name,
      b_address: formData.pl_b_address,
      b_contact: formData.pl_b_contact,
      b_mobile: formData.pl_b_mobile
    });
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-6 bg-white p-6 rounded-xl border border-slate-200 shadow-sm animate-fade-in">
      <div className="flex items-center justify-between border-b border-slate-100 pb-4 mb-6">
        <div>
          <h2 className="text-xl font-bold text-slate-800">
            {initialData?.id ? 'Edit Packing List' : 'Generate Packing List'}
          </h2>
          <p className="text-xs text-slate-400 mt-0.5">Fill out all sections below. Required fields are marked *</p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onCancel}
            className="px-3.5 py-2 text-xs font-semibold text-slate-500 hover:text-slate-700 bg-slate-50 hover:bg-slate-100 border border-slate-200 rounded-lg transition-colors flex items-center gap-1.5"
          >
            <X className="h-3.5 w-3.5" /> Cancel
          </button>
          <button
            type="submit"
            className="px-3.5 py-2 text-xs font-semibold text-white bg-emerald-700 hover:bg-emerald-800 rounded-lg shadow-2xs transition-colors flex items-center gap-1.5"
          >
            <Save className="h-3.5 w-3.5" /> Save Packing List
          </button>
        </div>
      </div>

      {/* Grid: Seller & Buyer Details */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Seller Details */}
        <div className="space-y-4 p-4 border border-slate-100 rounded-lg bg-slate-50/50">
          <h3 className="text-sm font-bold text-slate-700 uppercase tracking-wider border-b border-slate-200 pb-1.5">Seller Details</h3>

          <div className="space-y-3">
            <div>
              <label className="block text-xs font-bold text-slate-500 uppercase mb-1">Company Name *</label>
              <select
                id="pl_s_name"
                value={formData.pl_s_name}
                onChange={(e) => handleSellerChange(e.target.value)}
                className={`w-full p-2.5 bg-white border ${errors.pl_s_name ? 'border-red-400 ring-1 ring-red-400' : 'border-slate-200'} rounded-lg text-sm text-slate-700 focus:outline-none focus:ring-1 focus:ring-emerald-600 transition-shadow`}
              >
                <option value="" disabled>-- Select Seller --</option>
                {formData.pl_s_name && !sellersList.some(s => s.name === formData.pl_s_name) && (
                  <option value={formData.pl_s_name}>{formData.pl_s_name} (Current)</option>
                )}
                {sellersList.map(s => (
                  <option key={s.code} value={s.name}>{s.name}</option>
                ))}
              </select>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-bold text-slate-500 uppercase mb-1">Contact Person *</label>
                <input
                  type="text"
                  id="pl_s_contact"
                  value={formData.pl_s_contact}
                  onChange={handleChange}
                  className={`w-full p-2.5 bg-white border ${errors.pl_s_contact ? 'border-red-400 ring-1 ring-red-400' : 'border-slate-200'} rounded-lg text-sm text-slate-700 focus:outline-none`}
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-500 uppercase mb-1">Email *</label>
                <input
                  type="email"
                  id="pl_s_email"
                  value={formData.pl_s_email}
                  onChange={handleChange}
                  className="w-full p-2.5 bg-white border border-slate-200 rounded-lg text-sm text-slate-700 focus:outline-none"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="block text-xs font-bold text-slate-500 uppercase mb-1">GSTIN</label>
                <input
                  type="text"
                  id="pl_s_gstin"
                  value={formData.pl_s_gstin}
                  onChange={handleChange}
                  className="w-full p-2.5 bg-white border border-slate-200 rounded-lg text-sm text-slate-700 focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-500 uppercase mb-1">IEC No.</label>
                <input
                  type="text"
                  id="pl_s_iec"
                  value={formData.pl_s_iec}
                  onChange={handleChange}
                  className="w-full p-2.5 bg-white border border-slate-200 rounded-lg text-sm text-slate-700 focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-500 uppercase mb-1">REX Code</label>
                <input
                  type="text"
                  id="pl_s_rex"
                  value={formData.pl_s_rex}
                  onChange={handleChange}
                  className="w-full p-2.5 bg-white border border-slate-200 rounded-lg text-sm text-slate-700 focus:outline-none"
                />
                <div className="flex items-center gap-2 mt-2">
                  <input
                    type="checkbox"
                    id="pl_rex_applicable"
                    checked={formData.pl_rex_applicable !== false}
                    onChange={(e) => {
                      const checked = e.target.checked;
                      setFormData(prev => ({ ...prev, pl_rex_applicable: checked }));
                    }}
                    className="h-4 w-4 rounded border-slate-300 text-emerald-600 focus:ring-emerald-500 cursor-pointer"
                  />
                  <label htmlFor="pl_rex_applicable" className="text-xs font-semibold text-slate-700 dark:text-slate-300 cursor-pointer">
                    REX No. Applicable (Include REX Declaration in PDF)
                  </label>
                </div>
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-500 uppercase mb-1">A.D. Code</label>
                <input
                  type="text"
                  id="pl_s_ad_code"
                  value={formData.pl_s_ad_code || ''}
                  onChange={handleChange}
                  className="w-full p-2.5 bg-white border border-slate-200 rounded-lg text-sm text-slate-700 focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-500 uppercase mb-1">LUT ARN No.</label>
                <input
                  type="text"
                  id="pl_lut"
                  value={formData.pl_lut || ''}
                  onChange={handleChange}
                  className="w-full p-2.5 bg-white border border-slate-200 rounded-lg text-sm text-slate-700 focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-500 uppercase mb-1">IFSC Code</label>
                <input
                  type="text"
                  id="pl_s_ifsc"
                  value={formData.pl_s_ifsc || ''}
                  onChange={handleChange}
                  placeholder="e.g. HDFC0000123"
                  className="w-full p-2.5 bg-white border border-slate-200 rounded-lg text-sm text-slate-700 focus:outline-none font-mono"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-bold text-slate-500 uppercase mb-1">Mobile</label>
                <input
                  type="text"
                  id="pl_s_mobile"
                  value={formData.pl_s_mobile}
                  onChange={handleChange}
                  className="w-full p-2.5 bg-white border border-slate-200 rounded-lg text-sm text-slate-700"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-500 uppercase mb-1">Address *</label>
                <textarea
                  id="pl_s_address"
                  value={formData.pl_s_address}
                  onChange={handleChange}
                  rows="1"
                  className={`w-full p-2.5 bg-white border ${errors.pl_s_address ? 'border-red-400 ring-1 ring-red-400' : 'border-slate-200'} rounded-lg text-sm text-slate-700 resize-y`}
                />
              </div>
            </div>
          </div>
        </div>

        {/* Buyer Details */}
        <div className="space-y-4 p-4 border border-slate-100 rounded-lg bg-slate-50/50">
          <h3 className="text-sm font-bold text-slate-700 uppercase tracking-wider border-b border-slate-200 pb-1.5">Buyer Details</h3>

          <div className="space-y-3">
            <div>
              <label className="block text-xs font-bold text-slate-500 uppercase mb-1">Company Name *</label>
              <select
                id="pl_b_name"
                value={formData.pl_b_name}
                onChange={(e) => handleCustomerChange(e.target.value)}
                className={`w-full p-2.5 bg-white border ${errors.pl_b_name ? 'border-red-400 ring-1 ring-red-400' : 'border-slate-200'} rounded-lg text-sm text-slate-700`}
              >
                <option value="" disabled>-- Select Customer --</option>
                {formData.pl_b_name && !customersList.some(c => c.name === formData.pl_b_name) && (
                  <option value={formData.pl_b_name}>{formData.pl_b_name} (Current)</option>
                )}
                {customersList.map(c => (
                  <option key={c.code} value={c.name}>{c.name}</option>
                ))}
              </select>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-bold text-slate-500 uppercase mb-1">Contact Person</label>
                <input
                  type="text"
                  id="pl_b_contact"
                  value={formData.pl_b_contact}
                  onChange={handleChange}
                  placeholder="Receiver Name"
                  className="w-full p-2.5 bg-white border border-slate-200 rounded-lg text-sm text-slate-700"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-500 uppercase mb-1">Email</label>
                <input
                  type="email"
                  id="pl_b_email"
                  value={formData.pl_b_email}
                  onChange={handleChange}
                  placeholder="buyer@example.com"
                  className="w-full p-2.5 bg-white border border-slate-200 rounded-lg text-sm text-slate-700"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-bold text-slate-500 uppercase mb-1">Mobile</label>
                <input
                  type="text"
                  id="pl_b_mobile"
                  value={formData.pl_b_mobile}
                  onChange={handleChange}
                  placeholder="Buyer Mobile No"
                  className="w-full p-2.5 bg-white border border-slate-200 rounded-lg text-sm text-slate-700"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-500 uppercase mb-1">Address *</label>
                <textarea
                  id="pl_b_address"
                  value={formData.pl_b_address}
                  onChange={handleChange}
                  placeholder="Full Buyer Address"
                  rows="1"
                  className={`w-full p-2.5 bg-white border ${errors.pl_b_address ? 'border-red-400 ring-1 ring-red-400' : 'border-slate-200'} rounded-lg text-sm text-slate-700 resize-y`}
                />
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Shipping Details */}
      <div className="p-4 border border-slate-100 rounded-lg bg-slate-50/50 space-y-4">
        <h3 className="text-sm font-bold text-slate-700 uppercase tracking-wider border-b border-slate-200 pb-1.5">Export Shipping Information</h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
          <div>
            <label className="block text-xs font-bold text-slate-500 uppercase mb-1">Invoice Number *</label>
            <input
              type="text"
              id="pl_inv_number"
              value={formData.pl_inv_number}
              onChange={handleChange}
              placeholder="e.g. PL-2026-001"
              className={`w-full p-2.5 bg-white border ${errors.pl_inv_number ? 'border-red-400 ring-1 ring-red-400' : 'border-slate-200'} rounded-lg text-sm text-slate-700`}
            />
          </div>
          <div>
            <label className="block text-xs font-bold text-slate-500 uppercase mb-1">Invoice Date *</label>
            <input
              type="date"
              id="pl_inv_date"
              value={formData.pl_inv_date}
              onChange={handleChange}
              className={`w-full p-2.5 bg-white border ${errors.pl_inv_date ? 'border-red-400 ring-1 ring-red-400' : 'border-slate-200'} rounded-lg text-sm text-slate-700`}
            />
          </div>
          <div>
            <label className="block text-xs font-bold text-slate-500 uppercase mb-1">Pre-Carriage By *</label>
            <input
              type="text"
              id="pl_pre_carriage"
              value={formData.pl_pre_carriage}
              onChange={handleChange}
              placeholder="e.g. Road / Truck"
              className={`w-full p-2.5 bg-white border ${errors.pl_pre_carriage ? 'border-red-400 ring-1 ring-red-400' : 'border-slate-200'} rounded-lg text-sm text-slate-700`}
            />
          </div>
          <div>
            <label className="block text-xs font-bold text-slate-500 uppercase mb-1">Place of Receipt *</label>
            <input
              type="text"
              id="pl_receipt_place"
              value={formData.pl_receipt_place}
              onChange={handleChange}
              placeholder="e.g. ICD Durgapur"
              className={`w-full p-2.5 bg-white border ${errors.pl_receipt_place ? 'border-red-400 ring-1 ring-red-400' : 'border-slate-200'} rounded-lg text-sm text-slate-700`}
            />
          </div>
          <div>
            <label className="block text-xs font-bold text-slate-500 uppercase mb-1">Vessel / Flight No *</label>
            <input
              type="text"
              id="pl_vessel"
              value={formData.pl_vessel}
              onChange={handleChange}
              placeholder="e.g. Ever Given V.045W"
              className={`w-full p-2.5 bg-white border ${errors.pl_vessel ? 'border-red-400 ring-1 ring-red-400' : 'border-slate-200'} rounded-lg text-sm text-slate-700`}
            />
          </div>
          <div>
            <label className="block text-xs font-bold text-slate-500 uppercase mb-1">Port of Loading *</label>
            <input
              type="text"
              id="pl_port_load"
              value={formData.pl_port_load}
              onChange={handleChange}
              placeholder="e.g. Kolkata Port, India"
              className={`w-full p-2.5 bg-white border ${errors.pl_port_load ? 'border-red-400 ring-1 ring-red-400' : 'border-slate-200'} rounded-lg text-sm text-slate-700`}
            />
          </div>
          <div>
            <label className="block text-xs font-bold text-slate-500 uppercase mb-1">Port of Discharge *</label>
            <input
              type="text"
              id="pl_port_discharge"
              value={formData.pl_port_discharge}
              onChange={handleChange}
              placeholder="e.g. London Gateway, UK"
              className={`w-full p-2.5 bg-white border ${errors.pl_port_discharge ? 'border-red-400 ring-1 ring-red-400' : 'border-slate-200'} rounded-lg text-sm text-slate-700`}
            />
          </div>
          <div>
            <label className="block text-xs font-bold text-slate-500 uppercase mb-1">Final Destination *</label>
            <input
              type="text"
              id="pl_final_dest"
              value={formData.pl_final_dest}
              onChange={handleChange}
              placeholder="e.g. London, United Kingdom"
              className={`w-full p-2.5 bg-white border ${errors.pl_final_dest ? 'border-red-400 ring-1 ring-red-400' : 'border-slate-200'} rounded-lg text-sm text-slate-700`}
            />
          </div>
          <div>
            <label className="block text-xs font-bold text-slate-500 uppercase mb-1">Country of Origin *</label>
            <input
              type="text"
              id="pl_origin"
              value={formData.pl_origin}
              onChange={handleChange}
              className={`w-full p-2.5 bg-white border ${errors.pl_origin ? 'border-red-400 ring-1 ring-red-400' : 'border-slate-200'} rounded-lg text-sm text-slate-700`}
            />
          </div>
          <div>
            <label className="block text-xs font-bold text-slate-500 uppercase mb-1">Country of Destination *</label>
            <input
              type="text"
              id="pl_destination"
              value={formData.pl_destination}
              onChange={handleChange}
              placeholder="e.g. United Kingdom"
              className={`w-full p-2.5 bg-white border ${errors.pl_destination ? 'border-red-400 ring-1 ring-red-400' : 'border-slate-200'} rounded-lg text-sm text-slate-700`}
            />
          </div>
          <div>
            <label className="block text-xs font-bold text-slate-500 uppercase mb-1">Terms of Delivery *</label>
            <input
              type="text"
              id="pl_terms"
              value={formData.pl_terms}
              onChange={handleChange}
              placeholder="e.g. CIF London Gateway"
              className={`w-full p-2.5 bg-white border ${errors.pl_terms ? 'border-red-400 ring-1 ring-red-400' : 'border-slate-200'} rounded-lg text-sm text-slate-700`}
            />
          </div>
          <div>
            <label className="block text-xs font-bold text-slate-500 uppercase mb-1">Document Status</label>
            <select
              id="status"
              value={formData.status}
              onChange={handleChange}
              className="w-full p-2.5 bg-white border border-slate-200 rounded-lg text-sm text-slate-700"
            >
              <option value="Draft">Draft</option>
              <option value="Pending">Pending</option>
              <option value="Completed">Completed</option>
            </select>
          </div>
        </div>
      </div>

      {/* Product Grid */}
      <div className="p-4 border border-slate-100 rounded-lg bg-slate-50/50 space-y-4">
        <div className="flex items-center justify-between border-b border-slate-200 pb-2">
          <h3 className="text-sm font-bold text-slate-700 uppercase tracking-wider">Packages Grid</h3>
          <button
            type="button"
            onClick={addProductRow}
            className="inline-flex items-center gap-1 bg-emerald-50 hover:bg-emerald-100 text-emerald-700 font-semibold text-xs px-3 py-1.5 rounded border border-emerald-200 transition-colors"
          >
            <Plus className="h-3.5 w-3.5" /> Add Row
          </button>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse min-w-[920px]">
            <thead>
              <tr className="text-xs font-bold text-slate-400 uppercase tracking-wider border-b border-slate-200">
                <th className="pb-2 w-28">Marks & Nos</th>
                <th className="pb-2 w-32">Kind of Packages</th>
                <th className="pb-2">Description</th>
                <th className="pb-2 w-24">HSN Code</th>
                <th className="pb-2 w-24">Quantity</th>
                <th className="pb-2 w-28">Net Weight (kg)</th>
                <th className="pb-2 w-28">Gross Weight (kg)</th>
                <th className="pb-2 w-16 text-center">Remove</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {formData.products.map((item, index) => (
                <tr key={index} className="py-2">
                  <td className="py-2 pr-2">
                    <input
                      type="text"
                      value={item.marks}
                      placeholder="Marks"
                      onChange={(e) => handleProductChange(index, 'marks', e.target.value)}
                      className="w-full p-2 border border-slate-200 rounded text-sm text-slate-700"
                    />
                  </td>
                  <td className="py-2 pr-2">
                    <input
                      type="text"
                      value={item.pkgs}
                      placeholder="e.g. 5 Cartons"
                      onChange={(e) => handleProductChange(index, 'pkgs', e.target.value)}
                      className="w-full p-2 border border-slate-200 rounded text-sm text-slate-700"
                    />
                  </td>
                  <td className="py-2 pr-2">
                    <input
                      type="text"
                      value={item.desc}
                      placeholder="Description"
                      onChange={(e) => handleProductChange(index, 'desc', e.target.value)}
                      className="w-full p-2 border border-slate-200 rounded text-sm text-slate-700"
                    />
                  </td>
                  <td className="py-2 pr-2">
                    <input
                      type="text"
                      value={item.hsn || ''}
                      placeholder="HSN"
                      onChange={(e) => handleProductChange(index, 'hsn', e.target.value)}
                      className="w-full p-2 border border-slate-200 rounded text-sm text-slate-700"
                    />
                  </td>
                  <td className="py-2 pr-2">
                    <input
                      type="text"
                      value={item.qty ?? ''}
                      placeholder="Qty"
                      onChange={(e) => handleProductChange(index, 'qty', e.target.value)}
                      className="w-full p-2 border border-slate-200 rounded text-sm text-slate-700"
                    />
                  </td>
                  <td className="py-2 pr-2">
                    <input
                      type="text"
                      value={item.nwt ?? ''}
                      placeholder="N.W."
                      onChange={(e) => handleProductChange(index, 'nwt', e.target.value)}
                      className="w-full p-2 border border-slate-200 rounded text-sm text-slate-700"
                    />
                  </td>
                  <td className="py-2 pr-2">
                    <input
                      type="text"
                      value={item.gwt ?? ''}
                      placeholder="G.W."
                      onChange={(e) => handleProductChange(index, 'gwt', e.target.value)}
                      className="w-full p-2 border border-slate-200 rounded text-sm text-slate-700"
                    />
                  </td>
                  <td className="py-2 text-center align-middle">
                    <button
                      type="button"
                      disabled={formData.products.length === 1}
                      onClick={() => removeProductRow(index)}
                      className={`p-1.5 rounded transition-colors ${formData.products.length === 1
                          ? 'text-slate-300 cursor-not-allowed'
                          : 'text-rose-500 hover:bg-rose-50 hover:text-rose-700'
                        }`}
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* Calculations */}
        <div className="border-t border-slate-200 pt-4 flex flex-col md:flex-row md:justify-end gap-4">
          <div className="w-full md:w-80 space-y-2">
            <div className="flex items-center justify-between text-sm text-slate-600">
              <span>Total Quantity:</span>
              <span className="font-semibold text-slate-800">{totalQty}</span>
            </div>

            <div className="flex items-center justify-between text-sm text-slate-600">
              <span>Total Net Weight:</span>
              <span className="font-semibold text-slate-800">
                {typeof totalNwt === 'number' ? `${totalNwt.toFixed(2)} kg` : (totalNwt && !isNaN(totalNwt) ? `${Number(totalNwt).toFixed(2)} kg` : '')}
              </span>
            </div>

            <div className="flex items-center justify-between text-sm text-slate-600">
              <span>Total Gross Weight:</span>
              <span className="font-semibold text-slate-800">
                {typeof totalGwt === 'number' ? `${totalGwt.toFixed(2)} kg` : (totalGwt && !isNaN(totalGwt) ? `${Number(totalGwt).toFixed(2)} kg` : '')}
              </span>
            </div>

            <div className="flex items-center justify-between text-sm text-slate-600">
              <span>Total Package Count:</span>
              <span className="font-semibold text-slate-800">{totalPkgs ? `${totalPkgs} packages` : ''}</span>
            </div>
          </div>
        </div>
      </div>

      {/* Signature Section */}
      <div className="p-4 border border-slate-100 rounded-lg bg-slate-50/50 space-y-4">
        <h3 className="text-sm font-bold text-slate-700 uppercase tracking-wider border-b border-slate-200 pb-1.5">Authorized Signature</h3>

        <div className="flex flex-col sm:flex-row sm:items-start gap-6">
          <div className="flex-1 max-w-sm">
            <label className="block text-xs font-bold text-slate-500 uppercase mb-1">Upload Signature Image *</label>
            <div className={`mt-1 flex justify-center px-6 pt-5 pb-6 border-2 ${errors.signature ? 'border-red-400 bg-red-50/30' : 'border-slate-300 border-dashed bg-white'
              } rounded-lg hover:border-emerald-600 transition-colors cursor-pointer relative`}>
              <div className="space-y-1 text-center">
                <Upload className="mx-auto h-8 w-8 text-slate-400" />
                <div className="flex text-xs text-slate-600">
                  <span className="font-semibold text-emerald-600 hover:text-emerald-700">Upload a file</span>
                  <input
                    type="file"
                    accept="image/*"
                    onChange={handleSignatureUpload}
                    className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
                  />
                </div>
                <p className="text-[10px] text-slate-400">PNG, JPG, GIF (automatically optimized)</p>
              </div>
            </div>
            {errors.signature && (
              <span className="text-red-500 text-xs mt-1 flex items-center gap-1">
                <AlertCircle className="h-3.5 w-3.5" /> {errors.signature}
              </span>
            )}
          </div>

          {sigPreview && (
            <div className="space-y-1">
              <span className="block text-xs font-bold text-slate-500 uppercase">Preview Signature:</span>
              <div className="p-2 border border-slate-200 rounded-lg bg-white h-24 w-48 flex items-center justify-center overflow-hidden">
                <img src={sigPreview} alt="Signature Preview" className="max-h-20 max-w-full object-contain" />
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Footer Form Action Buttons */}
      <div className="flex items-center justify-end gap-3 border-t border-slate-100 pt-6">
        <button
          type="button"
          onClick={onCancel}
          className="px-4 py-2.5 text-sm font-semibold text-slate-600 hover:text-slate-800 hover:bg-slate-50 border border-slate-200 rounded-lg transition-colors"
        >
          Cancel
        </button>
        <button
          type="submit"
          className="inline-flex items-center gap-2 bg-emerald-700 hover:bg-emerald-800 text-white font-semibold text-sm px-6 py-2.5 rounded-lg shadow-sm transition-colors"
        >
          <Save className="h-4 w-4" />
          Save Packing List
        </button>
      </div>
    </form>
  );
}
