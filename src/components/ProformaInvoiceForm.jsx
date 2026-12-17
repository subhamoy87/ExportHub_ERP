import React, { useState, useEffect } from 'react';
import { Save, X, Plus, Trash2, Upload, AlertCircle } from 'lucide-react';
import { getFormattedBankDetails } from './PDFTemplates';
import { compressImageFile, compressBase64Image } from '../utils/imageCompressor';
import {
  findMatchingSeller,
  findMatchingCustomer,
  getProformaSellerFields,
  getProformaCustomerFields
} from '../utils/entityMatcher';

export default function ProformaInvoiceForm({ sellersList = [], customersList = [], initialData, onSave, onCancel }) {
  const [formData, setFormData] = useState({
    docType: 'proforma',
    s_name: 'Spotdeal Enterprises',
    s_contact: 'Priya Paul',
    s_email: 'spotdealenterprises@gmail.com',
    s_mobile: '9830098300',
    s_address: '12, Park Street, Kolkata - 700016',
    b_name: '',
    b_contact: '',
    b_email: '',
    b_mobile: '',
    b_address: '',
    inv_number: '',
    inv_date: new Date().toISOString().split('T')[0],
    port_load: '',
    port_discharge: '',
    dispatch: 'Sea',
    incoterm: 'FOB',
    del_date: '',
    pay_terms: '',
    add_info: '',
    bank_details: `Bank Name: HDFC BANK
Account Name: Spotdeal Enterprises
Account No: 50200012345678
SWIFT/IFSC: HDFC0000001
Branch: Park Street
Address: HDFC BANK Ltd, Premises No A/P 12, Park Street, First Floor, Kolkata - 700016`,
    currency: 'USD|$',
    ship_charge: 0,
    other_cost: 0,
    status: 'Draft',
    signature: '',
    products: [{ code: '', desc: '', qty: 0, price: 0 }]
  });

  const [errors, setErrors] = useState({});
  const [sigPreview, setSigPreview] = useState('');

  useEffect(() => {
    if (initialData) {
      const rawSeller = initialData.s_name || initialData.ci_s_name || initialData.pl_s_name || initialData.po_v_name || initialData.sellerName || '';
      const matchedSeller = findMatchingSeller(rawSeller, sellersList) || (sellersList.length > 0 && !rawSeller ? sellersList[0] : null);

      const rawCustomer = initialData.b_name || initialData.ci_b_name || initialData.pl_b_name || initialData.buyerName || '';
      const rawAddress = initialData.b_address || initialData.ci_b_address || initialData.pl_b_address || '';
      const matchedCustomer = findMatchingCustomer(rawCustomer, rawAddress, customersList);

      const sellerFields = getProformaSellerFields(matchedSeller, initialData);
      const customerFields = getProformaCustomerFields(matchedCustomer, initialData);

      setFormData(prev => ({
        ...prev,
        ...initialData,
        ...sellerFields,
        ...customerFields,
        bank_details: getFormattedBankDetails(sellerFields.bank_details || initialData.bank_details || '', {
          s_name: sellerFields.s_name,
          s_address: sellerFields.s_address
        }),
        products: initialData.products?.length ? initialData.products : [{ code: '', desc: '', qty: 0, price: 0 }]
      }));

      const finalSig = initialData.signature || sellerFields.signature || '';
      if (finalSig) {
        setSigPreview(finalSig);
      }
    } else if (sellersList.length > 0) {
      const defaultSeller = sellersList[0];
      const sellerFields = getProformaSellerFields(defaultSeller, {});
      setFormData(prev => ({
        ...prev,
        ...sellerFields,
        bank_details: getFormattedBankDetails(sellerFields.bank_details, {
          s_name: sellerFields.s_name,
          s_address: sellerFields.s_address
        })
      }));
      if (defaultSeller.signature) {
        setSigPreview(defaultSeller.signature);
      }
    }
  }, [initialData, sellersList, customersList]);

  // Update seller details when seller company changes
  const handleSellerChange = (name) => {
    const selected = findMatchingSeller(name, sellersList);
    const sellerFields = getProformaSellerFields(selected, { s_name: name });
    if (selected) {
      sellerFields.bank_details = getFormattedBankDetails(sellerFields.bank_details, {
        s_name: selected.name,
        s_address: selected.address
      });
    }
    setFormData(prev => ({ ...prev, ...sellerFields }));
    if (sellerFields.signature) {
      setSigPreview(sellerFields.signature);
    }

    // Clear validation errors for these fields if filled
    setErrors(prev => {
      const copy = { ...prev };
      delete copy.s_name;
      delete copy.s_contact;
      delete copy.s_address;
      return copy;
    });
  };

  // Update customer details when customer is selected
  const handleCustomerChange = (name) => {
    const selected = findMatchingCustomer(name, '', customersList);
    const customerFields = getProformaCustomerFields(selected, { b_name: name });
    setFormData(prev => ({ ...prev, ...customerFields }));

    setErrors(prev => {
      const copy = { ...prev };
      delete copy.b_name;
      delete copy.b_contact;
      delete copy.b_address;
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
      [field]: field === 'qty' || field === 'price' ? parseFloat(value) || 0 : value
    };
    setFormData(prev => ({ ...prev, products: updatedProducts }));
  };

  const addProductRow = () => {
    setFormData(prev => ({
      ...prev,
      products: [...prev.products, { code: '', desc: '', qty: 0, price: 0 }]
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
    return formData.products.reduce((sum, item) => sum + (item.qty * item.price), 0);
  };

  const subtotal = calculateSubtotal();
  const shipCharge = parseFloat(formData.ship_charge) || 0;
  const otherCost = parseFloat(formData.other_cost) || 0;
  const grandTotal = subtotal + shipCharge + otherCost;
  const currencySymbol = formData.currency.split('|')[1];

  const validate = () => {
    const newErrors = {};
    const reqFields = [
      's_name', 's_contact', 's_address', 'b_name', 'b_contact', 'b_address',
      'inv_number', 'inv_date', 'port_load', 'port_discharge', 'dispatch',
      'incoterm', 'del_date', 'pay_terms', 'bank_details'
    ];

    reqFields.forEach(field => {
      if (!formData[field] || !formData[field].toString().trim()) {
        newErrors[field] = 'Required field';
      }
    });

    if (!formData.signature) {
      newErrors.signature = 'Signature upload is required';
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!validate()) {
      alert('Validation Error: Please fill all required fields and upload a signature.');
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

    // Pass finalized data including calculated totals
    onSave({
      ...formData,
      signature: finalSignature,
      subtotal,
      grandTotal,
      currencySymbol
    });
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-6 bg-white p-6 rounded-xl border border-slate-200 shadow-sm animate-fade-in">
      <div className="flex items-center justify-between border-b border-slate-100 pb-4 mb-6">
        <div>
          <h2 className="text-xl font-bold text-slate-800">
            {initialData?.id ? 'Edit Proforma Invoice' : 'Generate Proforma Invoice'}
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
                id="s_name"
                value={formData.s_name}
                onChange={(e) => handleSellerChange(e.target.value)}
                className={`w-full p-2.5 bg-white border ${errors.s_name ? 'border-red-400 ring-1 ring-red-400' : 'border-slate-200'} rounded-lg text-sm text-slate-700 focus:outline-none focus:ring-1 focus:ring-emerald-600 focus:border-emerald-600 transition-shadow`}
              >
                <option value="" disabled>-- Select Seller --</option>
                {formData.s_name && !sellersList.some(s => s.name === formData.s_name) && (
                  <option value={formData.s_name}>{formData.s_name} (Current)</option>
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
                  id="s_contact"
                  value={formData.s_contact}
                  onChange={handleChange}
                  className={`w-full p-2.5 bg-white border ${errors.s_contact ? 'border-red-400 ring-1 ring-red-400' : 'border-slate-200'} rounded-lg text-sm text-slate-700 focus:outline-none focus:ring-1 focus:ring-emerald-600 focus:border-emerald-600 transition-shadow`}
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-500 uppercase mb-1">Email *</label>
                <input
                  type="email"
                  id="s_email"
                  value={formData.s_email}
                  onChange={handleChange}
                  className="w-full p-2.5 bg-white border border-slate-200 rounded-lg text-sm text-slate-700 focus:outline-none focus:ring-1 focus:ring-emerald-600 focus:border-emerald-600 transition-shadow"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-bold text-slate-500 uppercase mb-1">Mobile</label>
                <input
                  type="text"
                  id="s_mobile"
                  value={formData.s_mobile}
                  onChange={handleChange}
                  className="w-full p-2.5 bg-white border border-slate-200 rounded-lg text-sm text-slate-700 focus:outline-none focus:ring-1 focus:ring-emerald-600 focus:border-emerald-600 transition-shadow"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-500 uppercase mb-1">Address *</label>
                <textarea
                  id="s_address"
                  value={formData.s_address}
                  onChange={handleChange}
                  rows="1"
                  className={`w-full p-2.5 bg-white border ${errors.s_address ? 'border-red-400 ring-1 ring-red-400' : 'border-slate-200'} rounded-lg text-sm text-slate-700 focus:outline-none focus:ring-1 focus:ring-emerald-600 focus:border-emerald-600 transition-shadow resize-y`}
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
                id="b_name"
                value={formData.b_name}
                onChange={(e) => handleCustomerChange(e.target.value)}
                className={`w-full p-2.5 bg-white border ${errors.b_name ? 'border-red-400 ring-1 ring-red-400' : 'border-slate-200'} rounded-lg text-sm text-slate-700 focus:outline-none focus:ring-1 focus:ring-emerald-600 focus:border-emerald-600 transition-shadow`}
              >
                <option value="" disabled>-- Select Customer --</option>
                {formData.b_name && !customersList.some(c => c.name === formData.b_name) && (
                  <option value={formData.b_name}>{formData.b_name} (Current)</option>
                )}
                {customersList.map(c => (
                  <option key={c.code} value={c.name}>{c.name}</option>
                ))}
              </select>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-bold text-slate-500 uppercase mb-1">Contact Person *</label>
                <input
                  type="text"
                  id="b_contact"
                  value={formData.b_contact}
                  onChange={handleChange}
                  placeholder="Receiver Name"
                  className={`w-full p-2.5 bg-white border ${errors.b_contact ? 'border-red-400 ring-1 ring-red-400' : 'border-slate-200'} rounded-lg text-sm text-slate-700 focus:outline-none focus:ring-1 focus:ring-emerald-600 focus:border-emerald-600 transition-shadow`}
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-500 uppercase mb-1">Email</label>
                <input
                  type="email"
                  id="b_email"
                  value={formData.b_email}
                  onChange={handleChange}
                  placeholder="buyer@example.com"
                  className="w-full p-2.5 bg-white border border-slate-200 rounded-lg text-sm text-slate-700 focus:outline-none focus:ring-1 focus:ring-emerald-600 focus:border-emerald-600 transition-shadow"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-bold text-slate-500 uppercase mb-1">Mobile</label>
                <input
                  type="text"
                  id="b_mobile"
                  value={formData.b_mobile}
                  onChange={handleChange}
                  placeholder="Buyer Mobile No"
                  className="w-full p-2.5 bg-white border border-slate-200 rounded-lg text-sm text-slate-700 focus:outline-none focus:ring-1 focus:ring-emerald-600 focus:border-emerald-600 transition-shadow"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-500 uppercase mb-1">Address *</label>
                <textarea
                  id="b_address"
                  value={formData.b_address}
                  onChange={handleChange}
                  placeholder="Full Buyer Address"
                  rows="1"
                  className={`w-full p-2.5 bg-white border ${errors.b_address ? 'border-red-400 ring-1 ring-red-400' : 'border-slate-200'} rounded-lg text-sm text-slate-700 focus:outline-none focus:ring-1 focus:ring-emerald-600 focus:border-emerald-600 transition-shadow resize-y`}
                />
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Invoice Details */}
      <div className="p-4 border border-slate-100 rounded-lg bg-slate-50/50 space-y-4">
        <h3 className="text-sm font-bold text-slate-700 uppercase tracking-wider border-b border-slate-200 pb-1.5">Invoice & Shipping Info</h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
          <div>
            <label className="block text-xs font-bold text-slate-500 uppercase mb-1">Invoice Number *</label>
            <input
              type="text"
              id="inv_number"
              value={formData.inv_number}
              onChange={handleChange}
              placeholder="e.g. PI-2026-001"
              className={`w-full p-2.5 bg-white border ${errors.inv_number ? 'border-red-400 ring-1 ring-red-400' : 'border-slate-200'} rounded-lg text-sm text-slate-700 focus:outline-none focus:ring-1 focus:ring-emerald-600 focus:border-emerald-600`}
            />
          </div>
          <div>
            <label className="block text-xs font-bold text-slate-500 uppercase mb-1">Invoice Date *</label>
            <input
              type="date"
              id="inv_date"
              value={formData.inv_date}
              onChange={handleChange}
              className={`w-full p-2.5 bg-white border ${errors.inv_date ? 'border-red-400 ring-1 ring-red-400' : 'border-slate-200'} rounded-lg text-sm text-slate-700 focus:outline-none focus:ring-1 focus:ring-emerald-600 focus:border-emerald-600`}
            />
          </div>
          <div>
            <label className="block text-xs font-bold text-slate-500 uppercase mb-1">Port of Loading *</label>
            <input
              type="text"
              id="port_load"
              value={formData.port_load}
              onChange={handleChange}
              placeholder="e.g. Nhava Sheva, Mumbai"
              className={`w-full p-2.5 bg-white border ${errors.port_load ? 'border-red-400 ring-1 ring-red-400' : 'border-slate-200'} rounded-lg text-sm text-slate-700 focus:outline-none focus:ring-1 focus:ring-emerald-600 focus:border-emerald-600`}
            />
          </div>
          <div>
            <label className="block text-xs font-bold text-slate-500 uppercase mb-1">Port of Discharge *</label>
            <input
              type="text"
              id="port_discharge"
              value={formData.port_discharge}
              onChange={handleChange}
              placeholder="e.g. Port of Rotterdam"
              className={`w-full p-2.5 bg-white border ${errors.port_discharge ? 'border-red-400 ring-1 ring-red-400' : 'border-slate-200'} rounded-lg text-sm text-slate-700 focus:outline-none focus:ring-1 focus:ring-emerald-600 focus:border-emerald-600`}
            />
          </div>
          <div>
            <label className="block text-xs font-bold text-slate-500 uppercase mb-1">Dispatch Mode *</label>
            <select
              id="dispatch"
              value={formData.dispatch}
              onChange={handleChange}
              className={`w-full p-2.5 bg-white border ${errors.dispatch ? 'border-red-400' : 'border-slate-200'} rounded-lg text-sm text-slate-700 focus:outline-none focus:ring-1 focus:ring-emerald-600`}
            >
              <option value="Sea">Sea</option>
              <option value="Air">Air</option>
              <option value="Road">Road</option>
              <option value="Rail">Rail</option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-bold text-slate-500 uppercase mb-1">Incoterms *</label>
            <select
              id="incoterm"
              value={formData.incoterm}
              onChange={handleChange}
              className={`w-full p-2.5 bg-white border ${errors.incoterm ? 'border-red-400' : 'border-slate-200'} rounded-lg text-sm text-slate-700 focus:outline-none focus:ring-1 focus:ring-emerald-600`}
            >
              <option value="FOB">FOB (Free on Board)</option>
              <option value="CIF">CIF (Cost, Insurance & Freight)</option>
              <option value="EXW">EXW (Ex Works)</option>
              <option value="CFR">CFR (Cost and Freight)</option>
              <option value="DDP">DDP (Delivered Duty Paid)</option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-bold text-slate-500 uppercase mb-1">Est. Delivery Date *</label>
            <input
              type="date"
              id="del_date"
              value={formData.del_date}
              onChange={handleChange}
              className={`w-full p-2.5 bg-white border ${errors.del_date ? 'border-red-400 ring-1 ring-red-400' : 'border-slate-200'} rounded-lg text-sm text-slate-700 focus:outline-none focus:ring-1 focus:ring-emerald-600`}
            />
          </div>
          <div>
            <label className="block text-xs font-bold text-slate-500 uppercase mb-1">Payment Terms *</label>
            <input
              type="text"
              id="pay_terms"
              value={formData.pay_terms}
              onChange={handleChange}
              placeholder="e.g. 30% advance, 70% against BL"
              className={`w-full p-2.5 bg-white border ${errors.pay_terms ? 'border-red-400 ring-1 ring-red-400' : 'border-slate-200'} rounded-lg text-sm text-slate-700 focus:outline-none focus:ring-1 focus:ring-emerald-600`}
            />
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
          <div>
            <label className="block text-xs font-bold text-slate-500 uppercase mb-1">Currency</label>
            <select
              id="currency"
              value={formData.currency}
              onChange={handleChange}
              className="w-full p-2.5 bg-white border border-slate-200 rounded-lg text-sm text-slate-700 focus:outline-none focus:ring-1 focus:ring-emerald-600"
            >
              <option value="USD|$">USD ($)</option>
              <option value="EUR|€">EUR (€)</option>
              <option value="GBP|£">GBP (£)</option>
              <option value="INR|₹">INR (₹)</option>
            </select>
          </div>
          <div className="sm:col-span-2">
            <label className="block text-xs font-bold text-slate-500 uppercase mb-1">Bank Details *</label>
            <textarea
              id="bank_details"
              rows={6}
              value={formData.bank_details}
              onChange={handleChange}
              className={`w-full p-2.5 bg-white border ${errors.bank_details ? 'border-red-400 ring-1 ring-red-400' : 'border-slate-200'} rounded-lg text-sm text-slate-700 focus:outline-none focus:ring-1 focus:ring-emerald-600`}
            />
          </div>
        </div>
      </div>

      {/* Product Items Grid */}
      <div className="p-4 border border-slate-100 rounded-lg bg-slate-50/50 space-y-4">
        <div className="flex items-center justify-between border-b border-slate-200 pb-2">
          <h3 className="text-sm font-bold text-slate-700 uppercase tracking-wider">Product Items</h3>
          <button
            type="button"
            onClick={addProductRow}
            className="inline-flex items-center gap-1 bg-emerald-50 hover:bg-emerald-100 text-emerald-700 font-semibold text-xs px-3 py-1.5 rounded border border-emerald-200 transition-colors"
          >
            <Plus className="h-3.5 w-3.5" /> Add Row
          </button>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse min-w-[700px]">
            <thead>
              <tr className="text-xs font-bold text-slate-400 uppercase tracking-wider border-b border-slate-200">
                <th className="pb-2 w-28">Item Code</th>
                <th className="pb-2">Description</th>
                <th className="pb-2 w-28">Quantity</th>
                <th className="pb-2 w-32">Unit Price ({currencySymbol})</th>
                <th className="pb-2 w-32">Total ({currencySymbol})</th>
                <th className="pb-2 w-16 text-center">Remove</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {formData.products.map((item, index) => (
                <tr key={index} className="py-2">
                  <td className="py-2 pr-2">
                    <input
                      type="text"
                      value={item.code}
                      placeholder="Code"
                      onChange={(e) => handleProductChange(index, 'code', e.target.value)}
                      className="w-full p-2 border border-slate-200 rounded text-sm text-slate-700 focus:outline-none focus:ring-1 focus:ring-emerald-600"
                    />
                  </td>
                  <td className="py-2 pr-2">
                    <input
                      type="text"
                      value={item.desc}
                      placeholder="Item Description"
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
                      type="number"
                      value={item.price}
                      min="0"
                      step="0.01"
                      onChange={(e) => handleProductChange(index, 'price', e.target.value)}
                      className="w-full p-2 border border-slate-200 rounded text-sm text-slate-700 focus:outline-none focus:ring-1 focus:ring-emerald-600"
                    />
                  </td>
                  <td className="py-2 pr-2 font-semibold text-slate-700 text-sm align-middle">
                    {(item.qty * item.price).toFixed(2)}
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

        {/* Calculations Section */}
        <div className="border-t border-slate-200 pt-4 flex flex-col md:flex-row md:justify-between gap-4">
          <div className="flex-1">
            <label className="block text-xs font-bold text-slate-500 uppercase mb-1">Additional Information / Shipping terms</label>
            <textarea
              id="add_info"
              value={formData.add_info}
              onChange={handleChange}
              rows="3"
              placeholder="Any other terms, packaging specifications, etc."
              className="w-full p-2.5 bg-white border border-slate-200 rounded-lg text-sm text-slate-700 focus:outline-none focus:ring-1 focus:ring-emerald-600"
            />
          </div>

          <div className="w-full md:w-80 space-y-2">
            <div className="flex items-center justify-between text-sm text-slate-600">
              <span>Subtotal:</span>
              <span className="font-semibold text-slate-800">{currencySymbol}{subtotal.toFixed(2)}</span>
            </div>

            <div className="flex items-center justify-between text-sm text-slate-600 gap-4">
              <span>Shipping & Handling Charge:</span>
              <input
                type="number"
                id="ship_charge"
                value={formData.ship_charge}
                onChange={handleChange}
                min="0"
                className="w-28 p-1.5 border border-slate-200 rounded text-sm text-right font-semibold text-slate-700 focus:outline-none focus:ring-1 focus:ring-emerald-600"
              />
            </div>

            <div className="flex items-center justify-between text-sm text-slate-600 gap-4">
              <span>Other Cost:</span>
              <input
                type="number"
                id="other_cost"
                value={formData.other_cost}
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
          Save Proforma Invoice
        </button>
      </div>
    </form>
  );
}
