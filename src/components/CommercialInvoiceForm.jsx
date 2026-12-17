import React, { useState, useEffect } from 'react';
import { Save, X, Plus, Trash2, Upload, AlertCircle } from 'lucide-react';
import { compressImageFile, compressBase64Image } from '../utils/imageCompressor';
import {
  findMatchingSeller,
  findMatchingCustomer,
  getCommercialInvoiceSellerFields,
  getCommercialInvoiceCustomerFields
} from '../utils/entityMatcher';

export default function CommercialInvoiceForm({ sellersList = [], customersList = [], initialData, onSave, onCancel }) {
  const [formData, setFormData] = useState({
    docType: 'commercial',
    ci_s_name: 'Spotdeal Enterprises',
    ci_s_contact: 'Priya Paul',
    ci_s_email: 'spotdealenterprises@gmail.com',
    ci_s_mobile: '9830098300',
    ci_s_address: '12, Park Street, Kolkata - 700016',
    ci_s_gstin: '19ELHPP5387P1ZW',
    ci_s_iec: 'ELHPP5387P',
    ci_s_rex: 'INREXELHPP5387PEC029',
    ci_s_ad_code: '051012A',
    ci_lut: 'AD190226012959Q',
    ci_s_ifsc: 'HDFC0000123',

    ci_b_name: '',
    ci_b_contact: '',
    ci_b_email: '',
    ci_b_mobile: '',
    ci_b_address: '',

    ci_inv_number: '',
    ci_inv_date: new Date().toISOString().split('T')[0],
    ci_pre_carriage: '',
    ci_receipt_place: '',
    ci_vessel: '',
    ci_port_load: '',
    ci_port_discharge: '',
    ci_final_dest: '',
    ci_origin: 'India',
    ci_destination: '',
    ci_terms: '',
    ci_currency: 'USD|$',
    ci_freight: 0,
    ci_include_freight: false,
    ci_insurance: 0,
    ci_discount: 0,
    ci_dimension: '',
    ci_total_text: '',
    status: 'Draft',
    signature: '',
    products: [{ marks: '', desc: '', qty: 0, wt: '', hsn: '', price: 0 }]
  });

  const [errors, setErrors] = useState({});
  const [sigPreview, setSigPreview] = useState('');

  useEffect(() => {
    if (initialData) {
      const rawSeller = initialData.ci_s_name || initialData.s_name || initialData.sellerName || '';
      const matchedSeller = findMatchingSeller(rawSeller, sellersList) || (sellersList.length > 0 && !rawSeller ? sellersList[0] : null);

      const rawCustomer = initialData.ci_b_name || initialData.b_name || initialData.buyerName || '';
      const rawAddress = initialData.ci_b_address || initialData.b_address || '';
      const matchedCustomer = findMatchingCustomer(rawCustomer, rawAddress, customersList);

      const sellerFields = getCommercialInvoiceSellerFields(matchedSeller, initialData);
      const customerFields = getCommercialInvoiceCustomerFields(matchedCustomer, initialData);

      const defaultIncludeFreight = initialData.ci_include_freight !== undefined
        ? Boolean(initialData.ci_include_freight)
        : (Number(initialData.ci_freight || 0) > 0 && Math.abs(Number(initialData.grandTotal || 0) - (Number(initialData.subtotal || 0) + Number(initialData.ci_freight || 0) + Number(initialData.ci_insurance || 0) - Number(initialData.ci_discount || 0))) < 0.01);

      setFormData(prev => ({
        ...prev,
        ...initialData,
        ci_include_freight: defaultIncludeFreight,
        ...sellerFields,
        ...customerFields,
        products: initialData.products?.length ? initialData.products : [{ marks: '', desc: '', qty: 0, wt: '', hsn: '', price: 0 }]
      }));

      const finalSig = initialData.signature || sellerFields.signature || '';
      if (finalSig) {
        setSigPreview(finalSig);
      }
    } else if (sellersList.length > 0) {
      const defaultSeller = sellersList[0];
      const sellerFields = getCommercialInvoiceSellerFields(defaultSeller, {});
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
    const sellerFields = getCommercialInvoiceSellerFields(selected, { ci_s_name: name });
    setFormData(prev => ({ ...prev, ...sellerFields }));
    if (sellerFields.signature) {
      setSigPreview(sellerFields.signature);
    }

    setErrors(prev => {
      const copy = { ...prev };
      delete copy.ci_s_name;
      delete copy.ci_s_contact;
      delete copy.ci_s_address;
      return copy;
    });
  };

  const handleCustomerChange = (name) => {
    const selected = findMatchingCustomer(name, '', customersList);
    const customerFields = getCommercialInvoiceCustomerFields(selected, { ci_b_name: name });
    setFormData(prev => ({ ...prev, ...customerFields }));

    setErrors(prev => {
      const copy = { ...prev };
      delete copy.ci_b_name;
      delete copy.ci_b_address;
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
    let parsedValue = value;
    if (field === 'qty') {
      parsedValue = value === '' ? '' : (parseFloat(value) || 0);
    } else if (field === 'price') {
      if (value === '') {
        parsedValue = '';
      } else {
        // Allow up to 4 decimal places in Commercial Invoice rate
        const parts = value.toString().split('.');
        if (parts.length > 1 && parts[1].length > 4) {
          parsedValue = `${parts[0]}.${parts[1].slice(0, 4)}`;
        } else {
          parsedValue = value;
        }
      }
    }
    updatedProducts[index] = {
      ...updatedProducts[index],
      [field]: parsedValue
    };
    setFormData(prev => ({ ...prev, products: updatedProducts }));
  };

  const addProductRow = () => {
    setFormData(prev => ({
      ...prev,
      products: [...prev.products, { marks: '', desc: '', qty: 0, wt: '', hsn: '', price: 0 }]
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
  const calculateSubtotal = () => {
    return formData.products.reduce((sum, item) => sum + ((parseFloat(item.qty) || 0) * (parseFloat(item.price) || 0)), 0);
  };

  const subtotal = calculateSubtotal();
  const freight = parseFloat(formData.ci_freight) || 0;
  const insurance = parseFloat(formData.ci_insurance) || 0;
  const discount = parseFloat(formData.ci_discount) || 0;
  const includeFreight = Boolean(formData.ci_include_freight);
  const grandTotal = subtotal + (includeFreight ? freight : 0) + insurance - discount;
  const currencySymbol = formData.ci_currency.split('|')[1];

  const validate = () => {
    const newErrors = {};
    const reqFields = [
      'ci_s_name', 'ci_s_contact', 'ci_s_address', 'ci_b_name', 'ci_b_address',
      'ci_inv_number', 'ci_inv_date', 'ci_pre_carriage', 'ci_receipt_place',
      'ci_vessel', 'ci_port_load', 'ci_port_discharge', 'ci_final_dest',
      'ci_origin', 'ci_destination', 'ci_terms'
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

    // Save to list
    onSave({
      ...formData,
      ci_include_freight: includeFreight,
      signature: finalSignature,
      subtotal,
      grandTotal,
      currencySymbol,
      // Mapping fields for the DocumentManager table listing:
      inv_number: formData.ci_inv_number,
      inv_date: formData.ci_inv_date,
      b_name: formData.ci_b_name,
      b_address: formData.ci_b_address,
      b_contact: formData.ci_b_contact,
      b_mobile: formData.ci_b_mobile
    });
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-6 bg-white p-6 rounded-xl border border-slate-200 shadow-sm animate-fade-in">
      <div className="flex items-center justify-between border-b border-slate-100 pb-4 mb-6">
        <div>
          <h2 className="text-xl font-bold text-slate-800">
            {initialData?.id ? 'Edit Commercial Invoice' : 'Generate Commercial Invoice'}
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
            <Save className="h-3.5 w-3.5" /> Save Invoice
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
                id="ci_s_name"
                value={formData.ci_s_name}
                onChange={(e) => handleSellerChange(e.target.value)}
                className={`w-full p-2.5 bg-white border ${errors.ci_s_name ? 'border-red-400 ring-1 ring-red-400' : 'border-slate-200'} rounded-lg text-sm text-slate-700 focus:outline-none focus:ring-1 focus:ring-emerald-600 focus:border-emerald-600 transition-shadow`}
              >
                <option value="" disabled>-- Select Seller --</option>
                {formData.ci_s_name && !sellersList.some(s => s.name === formData.ci_s_name) && (
                  <option value={formData.ci_s_name}>{formData.ci_s_name} (Current)</option>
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
                  id="ci_s_contact"
                  value={formData.ci_s_contact}
                  onChange={handleChange}
                  className={`w-full p-2.5 bg-white border ${errors.ci_s_contact ? 'border-red-400 ring-1 ring-red-400' : 'border-slate-200'} rounded-lg text-sm text-slate-700 focus:outline-none focus:ring-1 focus:ring-emerald-600`}
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-500 uppercase mb-1">Email *</label>
                <input
                  type="email"
                  id="ci_s_email"
                  value={formData.ci_s_email}
                  onChange={handleChange}
                  className="w-full p-2.5 bg-white border border-slate-200 rounded-lg text-sm text-slate-700 focus:outline-none focus:ring-1 focus:ring-emerald-600"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3">
              <div>
                <label className="block text-xs font-bold text-slate-500 uppercase mb-1">GSTIN</label>
                <input
                  type="text"
                  id="ci_s_gstin"
                  value={formData.ci_s_gstin}
                  onChange={handleChange}
                  className="w-full p-2.5 bg-white border border-slate-200 rounded-lg text-sm text-slate-700 focus:outline-none focus:ring-1 focus:ring-emerald-600"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-500 uppercase mb-1">IEC No.</label>
                <input
                  type="text"
                  id="ci_s_iec"
                  value={formData.ci_s_iec}
                  onChange={handleChange}
                  className="w-full p-2.5 bg-white border border-slate-200 rounded-lg text-sm text-slate-700 focus:outline-none focus:ring-1 focus:ring-emerald-600"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-500 uppercase mb-1">REX Code</label>
                <input
                  type="text"
                  id="ci_s_rex"
                  value={formData.ci_s_rex}
                  onChange={handleChange}
                  className="w-full p-2.5 bg-white border border-slate-200 rounded-lg text-sm text-slate-700 focus:outline-none focus:ring-1 focus:ring-emerald-600"
                />
                <div className="flex items-center gap-2 mt-2">
                  <input
                    type="checkbox"
                    id="ci_rex_applicable"
                    checked={formData.ci_rex_applicable !== false}
                    onChange={(e) => {
                      const checked = e.target.checked;
                      setFormData(prev => ({ ...prev, ci_rex_applicable: checked }));
                    }}
                    className="h-4 w-4 rounded border-slate-300 text-emerald-600 focus:ring-emerald-500 cursor-pointer"
                  />
                  <label htmlFor="ci_rex_applicable" className="text-xs font-semibold text-slate-700 dark:text-slate-300 cursor-pointer">
                    REX No. Applicable (Include REX Declaration in PDF)
                  </label>
                </div>
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-500 uppercase mb-1">A.D. Code</label>
                <input
                  type="text"
                  id="ci_s_ad_code"
                  value={formData.ci_s_ad_code || ''}
                  onChange={handleChange}
                  className="w-full p-2.5 bg-white border border-slate-200 rounded-lg text-sm text-slate-700 focus:outline-none focus:ring-1 focus:ring-emerald-600"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-500 uppercase mb-1">LUT ARN No.</label>
                <input
                  type="text"
                  id="ci_lut"
                  value={formData.ci_lut || ''}
                  onChange={handleChange}
                  className="w-full p-2.5 bg-white border border-slate-200 rounded-lg text-sm text-slate-700 focus:outline-none focus:ring-1 focus:ring-emerald-600"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-500 uppercase mb-1">IFSC Code</label>
                <input
                  type="text"
                  id="ci_s_ifsc"
                  value={formData.ci_s_ifsc || ''}
                  onChange={handleChange}
                  placeholder="e.g. HDFC0000123"
                  className="w-full p-2.5 bg-white border border-slate-200 rounded-lg text-sm text-slate-700 focus:outline-none focus:ring-1 focus:ring-emerald-600 font-mono"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-bold text-slate-500 uppercase mb-1">Mobile</label>
                <input
                  type="text"
                  id="ci_s_mobile"
                  value={formData.ci_s_mobile}
                  onChange={handleChange}
                  className="w-full p-2.5 bg-white border border-slate-200 rounded-lg text-sm text-slate-700 focus:outline-none focus:ring-1 focus:ring-emerald-600"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-500 uppercase mb-1">Address *</label>
                <textarea
                  id="ci_s_address"
                  value={formData.ci_s_address}
                  onChange={handleChange}
                  rows="1"
                  className={`w-full p-2.5 bg-white border ${errors.ci_s_address ? 'border-red-400 ring-1 ring-red-400' : 'border-slate-200'} rounded-lg text-sm text-slate-700 focus:outline-none focus:ring-1 focus:ring-emerald-600 resize-y`}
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
                id="ci_b_name"
                value={formData.ci_b_name}
                onChange={(e) => handleCustomerChange(e.target.value)}
                className={`w-full p-2.5 bg-white border ${errors.ci_b_name ? 'border-red-400 ring-1 ring-red-400' : 'border-slate-200'} rounded-lg text-sm text-slate-700 focus:outline-none focus:ring-1 focus:ring-emerald-600`}
              >
                <option value="" disabled>-- Select Customer --</option>
                {formData.ci_b_name && !customersList.some(c => c.name === formData.ci_b_name) && (
                  <option value={formData.ci_b_name}>{formData.ci_b_name} (Current)</option>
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
                  id="ci_b_contact"
                  value={formData.ci_b_contact}
                  onChange={handleChange}
                  placeholder="Receiver Name"
                  className="w-full p-2.5 bg-white border border-slate-200 rounded-lg text-sm text-slate-700 focus:outline-none focus:ring-1 focus:ring-emerald-600"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-500 uppercase mb-1">Email</label>
                <input
                  type="email"
                  id="ci_b_email"
                  value={formData.ci_b_email}
                  onChange={handleChange}
                  placeholder="buyer@example.com"
                  className="w-full p-2.5 bg-white border border-slate-200 rounded-lg text-sm text-slate-700 focus:outline-none focus:ring-1 focus:ring-emerald-600"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-bold text-slate-500 uppercase mb-1">Mobile</label>
                <input
                  type="text"
                  id="ci_b_mobile"
                  value={formData.ci_b_mobile}
                  onChange={handleChange}
                  placeholder="Buyer Mobile No"
                  className="w-full p-2.5 bg-white border border-slate-200 rounded-lg text-sm text-slate-700 focus:outline-none focus:ring-1 focus:ring-emerald-600"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-500 uppercase mb-1">Address *</label>
                <textarea
                  id="ci_b_address"
                  value={formData.ci_b_address}
                  onChange={handleChange}
                  placeholder="Full Buyer Address"
                  rows="1"
                  className={`w-full p-2.5 bg-white border ${errors.ci_b_address ? 'border-red-400 ring-1 ring-red-400' : 'border-slate-200'} rounded-lg text-sm text-slate-700 focus:outline-none focus:ring-1 focus:ring-emerald-600 resize-y`}
                />
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Invoice Details */}
      <div className="p-4 border border-slate-100 rounded-lg bg-slate-50/50 space-y-4">
        <h3 className="text-sm font-bold text-slate-700 uppercase tracking-wider border-b border-slate-200 pb-1.5">Export Shipping Information</h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
          <div>
            <label className="block text-xs font-bold text-slate-500 uppercase mb-1">Invoice Number *</label>
            <input
              type="text"
              id="ci_inv_number"
              value={formData.ci_inv_number}
              onChange={handleChange}
              placeholder="e.g. CI-2026-001"
              className={`w-full p-2.5 bg-white border ${errors.ci_inv_number ? 'border-red-400 ring-1 ring-red-400' : 'border-slate-200'} rounded-lg text-sm text-slate-700 focus:outline-none focus:ring-1 focus:ring-emerald-600`}
            />
          </div>
          <div>
            <label className="block text-xs font-bold text-slate-500 uppercase mb-1">Invoice Date *</label>
            <input
              type="date"
              id="ci_inv_date"
              value={formData.ci_inv_date}
              onChange={handleChange}
              className={`w-full p-2.5 bg-white border ${errors.ci_inv_date ? 'border-red-400 ring-1 ring-red-400' : 'border-slate-200'} rounded-lg text-sm text-slate-700 focus:outline-none focus:ring-1 focus:ring-emerald-600`}
            />
          </div>
          <div>
            <label className="block text-xs font-bold text-slate-500 uppercase mb-1">Pre-Carriage By *</label>
            <input
              type="text"
              id="ci_pre_carriage"
              value={formData.ci_pre_carriage}
              onChange={handleChange}
              placeholder="e.g. Road / Truck"
              className={`w-full p-2.5 bg-white border ${errors.ci_pre_carriage ? 'border-red-400 ring-1 ring-red-400' : 'border-slate-200'} rounded-lg text-sm text-slate-700 focus:outline-none focus:ring-1 focus:ring-emerald-600`}
            />
          </div>
          <div>
            <label className="block text-xs font-bold text-slate-500 uppercase mb-1">Place of Receipt *</label>
            <input
              type="text"
              id="ci_receipt_place"
              value={formData.ci_receipt_place}
              onChange={handleChange}
              placeholder="e.g. ICD Durgapur"
              className={`w-full p-2.5 bg-white border ${errors.ci_receipt_place ? 'border-red-400 ring-1 ring-red-400' : 'border-slate-200'} rounded-lg text-sm text-slate-700 focus:outline-none focus:ring-1 focus:ring-emerald-600`}
            />
          </div>
          <div>
            <label className="block text-xs font-bold text-slate-500 uppercase mb-1">Vessel / Flight No *</label>
            <input
              type="text"
              id="ci_vessel"
              value={formData.ci_vessel}
              onChange={handleChange}
              placeholder="e.g. Ever Given V.045W"
              className={`w-full p-2.5 bg-white border ${errors.ci_vessel ? 'border-red-400 ring-1 ring-red-400' : 'border-slate-200'} rounded-lg text-sm text-slate-700 focus:outline-none focus:ring-1 focus:ring-emerald-600`}
            />
          </div>
          <div>
            <label className="block text-xs font-bold text-slate-500 uppercase mb-1">Port of Loading *</label>
            <input
              type="text"
              id="ci_port_load"
              value={formData.ci_port_load}
              onChange={handleChange}
              placeholder="e.g. Kolkata Port, India"
              className={`w-full p-2.5 bg-white border ${errors.ci_port_load ? 'border-red-400 ring-1 ring-red-400' : 'border-slate-200'} rounded-lg text-sm text-slate-700 focus:outline-none focus:ring-1 focus:ring-emerald-600`}
            />
          </div>
          <div>
            <label className="block text-xs font-bold text-slate-500 uppercase mb-1">Port of Discharge *</label>
            <input
              type="text"
              id="ci_port_discharge"
              value={formData.ci_port_discharge}
              onChange={handleChange}
              placeholder="e.g. London Gateway, UK"
              className={`w-full p-2.5 bg-white border ${errors.ci_port_discharge ? 'border-red-400 ring-1 ring-red-400' : 'border-slate-200'} rounded-lg text-sm text-slate-700 focus:outline-none focus:ring-1 focus:ring-emerald-600`}
            />
          </div>
          <div>
            <label className="block text-xs font-bold text-slate-500 uppercase mb-1">Final Destination *</label>
            <input
              type="text"
              id="ci_final_dest"
              value={formData.ci_final_dest}
              onChange={handleChange}
              placeholder="e.g. London, United Kingdom"
              className={`w-full p-2.5 bg-white border ${errors.ci_final_dest ? 'border-red-400 ring-1 ring-red-400' : 'border-slate-200'} rounded-lg text-sm text-slate-700 focus:outline-none focus:ring-1 focus:ring-emerald-600`}
            />
          </div>
          <div>
            <label className="block text-xs font-bold text-slate-500 uppercase mb-1">Country of Origin *</label>
            <input
              type="text"
              id="ci_origin"
              value={formData.ci_origin}
              onChange={handleChange}
              className={`w-full p-2.5 bg-white border ${errors.ci_origin ? 'border-red-400 ring-1 ring-red-400' : 'border-slate-200'} rounded-lg text-sm text-slate-700 focus:outline-none focus:ring-1 focus:ring-emerald-600`}
            />
          </div>
          <div>
            <label className="block text-xs font-bold text-slate-500 uppercase mb-1">Country of Destination *</label>
            <input
              type="text"
              id="ci_destination"
              value={formData.ci_destination}
              onChange={handleChange}
              placeholder="e.g. United Kingdom"
              className={`w-full p-2.5 bg-white border ${errors.ci_destination ? 'border-red-400 ring-1 ring-red-400' : 'border-slate-200'} rounded-lg text-sm text-slate-700 focus:outline-none focus:ring-1 focus:ring-emerald-600`}
            />
          </div>
          <div>
            <label className="block text-xs font-bold text-slate-500 uppercase mb-1">Terms of Delivery *</label>
            <input
              type="text"
              id="ci_terms"
              value={formData.ci_terms}
              onChange={handleChange}
              placeholder="e.g. CIF London Gateway"
              className={`w-full p-2.5 bg-white border ${errors.ci_terms ? 'border-red-400 ring-1 ring-red-400' : 'border-slate-200'} rounded-lg text-sm text-slate-700 focus:outline-none focus:ring-1 focus:ring-emerald-600`}
            />
          </div>
          <div>
            <label className="block text-xs font-bold text-slate-500 uppercase mb-1">Currency</label>
            <select
              id="ci_currency"
              value={formData.ci_currency}
              onChange={handleChange}
              className="w-full p-2.5 bg-white border border-slate-200 rounded-lg text-sm text-slate-700 focus:outline-none focus:ring-1 focus:ring-emerald-600"
            >
              <option value="USD|$">USD ($)</option>
              <option value="EUR|€">EUR (€)</option>
              <option value="GBP|£">GBP (£)</option>
              <option value="INR|₹">INR (₹)</option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-bold text-slate-500 uppercase mb-1">Document Status</label>
            <select
              id="status"
              value={formData.status}
              onChange={handleChange}
              className="w-full p-2.5 bg-white border border-slate-200 rounded-lg text-sm text-slate-700 focus:outline-none focus:ring-1 focus:ring-emerald-600"
            >
              <option value="Draft">Draft</option>
              <option value="Pending">Pending</option>
              <option value="Paid">Paid</option>
              <option value="Completed">Completed</option>
            </select>
          </div>
        </div>
      </div>

      {/* Product Grid */}
      <div className="p-4 border border-slate-100 rounded-lg bg-slate-50/50 space-y-4">
        <div className="flex items-center justify-between border-b border-slate-200 pb-2">
          <h3 className="text-sm font-bold text-slate-700 uppercase tracking-wider">Product Grid</h3>
          <button
            type="button"
            onClick={addProductRow}
            className="inline-flex items-center gap-1 bg-emerald-50 hover:bg-emerald-100 text-emerald-700 font-semibold text-xs px-3 py-1.5 rounded border border-emerald-200 transition-colors"
          >
            <Plus className="h-3.5 w-3.5" /> Add Row
          </button>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse min-w-[850px]">
            <thead>
              <tr className="text-xs font-bold text-slate-400 uppercase tracking-wider border-b border-slate-200">
                <th className="pb-2 w-28">Marks & Nos</th>
                <th className="pb-2">Description</th>
                <th className="pb-2 w-24">Qty</th>
                <th className="pb-2 w-24">Net Weight</th>
                <th className="pb-2 w-24">HSN Code</th>
                <th className="pb-2 w-28">Rate ({currencySymbol})</th>
                <th className="pb-2 w-28">Amount ({currencySymbol})</th>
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
                      className="w-full p-2 border border-slate-200 rounded text-sm text-slate-700 focus:outline-none focus:ring-1 focus:ring-emerald-600"
                    />
                  </td>
                  <td className="py-2 pr-2">
                    <input
                      type="text"
                      value={item.desc}
                      placeholder="Description"
                      onChange={(e) => handleProductChange(index, 'desc', e.target.value)}
                      className="w-full p-2 border border-slate-200 rounded text-sm text-slate-700 focus:outline-none focus:ring-1 focus:ring-emerald-600"
                    />
                  </td>
                  <td className="py-2 pr-2">
                    <input
                      type="number"
                      value={item.qty}
                      min="0"
                      onChange={(e) => handleProductChange(index, 'qty', e.target.value)}
                      className="w-full p-2 border border-slate-200 rounded text-sm text-slate-700 focus:outline-none focus:ring-1 focus:ring-emerald-600"
                    />
                  </td>
                  <td className="py-2 pr-2">
                    <input
                      type="text"
                      value={item.wt}
                      placeholder="e.g. 50 kg"
                      onChange={(e) => handleProductChange(index, 'wt', e.target.value)}
                      className="w-full p-2 border border-slate-200 rounded text-sm text-slate-700 focus:outline-none focus:ring-1 focus:ring-emerald-600"
                    />
                  </td>
                  <td className="py-2 pr-2">
                    <input
                      type="text"
                      value={item.hsn}
                      placeholder="HSN"
                      onChange={(e) => handleProductChange(index, 'hsn', e.target.value)}
                      className="w-full p-2 border border-slate-200 rounded text-sm text-slate-700 focus:outline-none focus:ring-1 focus:ring-emerald-600"
                    />
                  </td>
                  <td className="py-2 pr-2">
                    <input
                      type="number"
                      value={item.price}
                      min="0"
                      step="any"
                      placeholder="0.0000"
                      onChange={(e) => handleProductChange(index, 'price', e.target.value)}
                      className="w-full p-2 border border-slate-200 rounded text-sm text-slate-700 focus:outline-none focus:ring-1 focus:ring-emerald-600 font-mono"
                    />
                  </td>
                  <td className="py-2 pr-2 font-semibold text-slate-700 text-sm align-middle font-mono">
                    {((parseFloat(item.qty) || 0) * (parseFloat(item.price) || 0)).toFixed(2)}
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
        <div className="border-t border-slate-200 pt-4 flex flex-col md:flex-row md:justify-between gap-4">
          <div className="flex-1 space-y-4 max-w-lg">
            <div>
              <label className="block text-xs font-bold text-slate-500 uppercase mb-1">Dimension Summary</label>
              <textarea
                id="ci_dimension"
                rows="4"
                value={formData.ci_dimension || ''}
                onChange={handleChange}
                placeholder="Enter Dimension Summary data..."
                className="w-full p-2.5 bg-white border border-slate-200 rounded-lg text-sm text-slate-700 focus:outline-none focus:ring-1 focus:ring-emerald-600 resize-y"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-500 uppercase mb-1">Total Quantity and Weight</label>
              <input
                type="text"
                id="ci_total_text"
                value={formData.ci_total_text || ''}
                onChange={handleChange}
                placeholder="e.g. Total: 560 Pcs, Net Wt: 26.50 Kgs"
                className="w-full p-2.5 bg-white border border-slate-200 rounded-lg text-sm text-slate-700 focus:outline-none focus:ring-1 focus:ring-emerald-600"
              />
            </div>
          </div>

          <div className="w-full md:w-80 space-y-2">
            <div className="flex items-center justify-between text-sm text-slate-600">
              <span>Subtotal:</span>
              <span className="font-semibold text-slate-800">{currencySymbol}{subtotal.toFixed(2)}</span>
            </div>

            <div className="flex items-center justify-between text-sm text-slate-600 gap-4">
              <label htmlFor="ci_include_freight" className="flex items-center gap-2 cursor-pointer select-none" title="Check to add Freight to Grand Total">
                <input
                  type="checkbox"
                  id="ci_include_freight"
                  checked={Boolean(formData.ci_include_freight)}
                  onChange={(e) => setFormData(prev => ({ ...prev, ci_include_freight: e.target.checked }))}
                  className="h-4 w-4 rounded border-slate-300 text-emerald-600 focus:ring-emerald-500 cursor-pointer"
                />
                <span className="font-medium text-slate-700">Freight:</span>
              </label>
              <input
                type="number"
                id="ci_freight"
                value={formData.ci_freight}
                onChange={handleChange}
                min="0"
                className="w-28 p-1.5 border border-slate-200 rounded text-sm text-right font-semibold text-slate-700 focus:outline-none focus:ring-1 focus:ring-emerald-600"
              />
            </div>

            <div className="flex items-center justify-between text-sm text-slate-600 gap-4">
              <span>Insurance:</span>
              <input
                type="number"
                id="ci_insurance"
                value={formData.ci_insurance}
                onChange={handleChange}
                min="0"
                className="w-28 p-1.5 border border-slate-200 rounded text-sm text-right font-semibold text-slate-700 focus:outline-none focus:ring-1 focus:ring-emerald-600"
              />
            </div>

            <div className="flex items-center justify-between text-sm text-slate-600 gap-4">
              <span>Discount:</span>
              <input
                type="number"
                id="ci_discount"
                value={formData.ci_discount}
                onChange={handleChange}
                min="0"
                className="w-28 p-1.5 border border-slate-200 rounded text-sm text-right font-semibold text-slate-700 focus:outline-none focus:ring-1 focus:ring-emerald-600"
              />
            </div>

            <div className="border-t border-slate-200 pt-2 flex items-center justify-between text-base font-bold text-slate-800">
              <span>Grand Total:</span>
              <span className="text-emerald-700">{currencySymbol}{grandTotal.toFixed(2)}</span>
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
                <p className="text-[10px] text-slate-400">PNG, JPG, GIF up to 2MB</p>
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
          Save Commercial Invoice
        </button>
      </div>
    </form>
  );
}
