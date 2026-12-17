import React, { useState, useEffect } from 'react';
import { Save, X, Plus, Trash2, Upload, AlertCircle } from 'lucide-react';
import { compressImageFile, compressBase64Image } from '../utils/imageCompressor';
import {
  findMatchingSeller,
  findMatchingCustomer,
  getPurchaseOrderVendorFields,
  getPurchaseOrderCustomerFields
} from '../utils/entityMatcher';

export default function PurchaseOrderForm({ sellersList = [], customersList = [], initialData, onSave, onCancel }) {
  const [formData, setFormData] = useState({
    docType: 'purchase',
    po_v_name: 'Spotdeal Enterprises',
    po_v_contact: 'Priya Paul',
    po_v_email: 'spotdealenterprises@gmail.com',
    po_v_mobile: '9830098300',
    po_v_address: '12, Park Street, Kolkata - 700016',

    po_c_name: '',
    po_c_contact: '',
    po_c_email: '',
    po_c_mobile: '',
    po_c_address: '',

    po_d_name: '',
    po_d_contact: '',
    po_d_email: '',
    po_d_mobile: '',
    po_d_address: '',

    po_number: '',
    po_date: new Date().toISOString().split('T')[0],
    po_ship_method: '',
    po_ship_term: '',
    po_pay_terms: '',
    po_del_date: '',
    po_currency: 'USD|$',
    po_ship_charge: 0,
    po_tax_cost: 0,
    status: 'Draft',
    signature: '',
    cust_stamp: '',
    products: [{ desc: '', qty: 0, price: 0 }]
  });

  const [errors, setErrors] = useState({});
  const [sigPreview, setSigPreview] = useState('');
  const [stampPreview, setStampPreview] = useState('');

  useEffect(() => {
    if (initialData) {
      const rawVendor = initialData.po_v_name || initialData.s_name || initialData.vendorName || initialData.sellerName || '';
      const matchedSeller = findMatchingSeller(rawVendor, sellersList) || (sellersList.length > 0 && !rawVendor ? sellersList[0] : null);

      const rawCustomer = initialData.po_c_name || initialData.b_name || initialData.buyerName || '';
      const rawAddress = initialData.po_c_address || initialData.b_address || '';
      const matchedCustomer = findMatchingCustomer(rawCustomer, rawAddress, customersList);

      const vendorFields = getPurchaseOrderVendorFields(matchedSeller, initialData);
      const customerFields = getPurchaseOrderCustomerFields(matchedCustomer, initialData);

      setFormData(prev => ({
        ...prev,
        ...initialData,
        ...vendorFields,
        ...customerFields,
        products: initialData.products?.length ? initialData.products : [{ desc: '', qty: 0, price: 0 }]
      }));

      const finalSig = initialData.signature || vendorFields.signature || '';
      if (finalSig) {
        setSigPreview(finalSig);
      }
      const finalStamp = initialData.cust_stamp || vendorFields.cust_stamp || '';
      if (finalStamp) {
        setStampPreview(finalStamp);
      }
    } else if (sellersList.length > 0) {
      const defaultSeller = sellersList[0];
      const vendorFields = getPurchaseOrderVendorFields(defaultSeller, {});
      setFormData(prev => ({
        ...prev,
        ...vendorFields
      }));
      if (defaultSeller.signature) {
        setSigPreview(defaultSeller.signature);
      }
      if (defaultSeller.stamp) {
        setStampPreview(defaultSeller.stamp);
      }
    }
  }, [initialData, sellersList, customersList]);

  const handleVendorChange = (name) => {
    const selected = findMatchingSeller(name, sellersList);
    const vendorFields = getPurchaseOrderVendorFields(selected, { po_v_name: name });
    setFormData(prev => ({ ...prev, ...vendorFields }));
    if (vendorFields.signature) {
      setSigPreview(vendorFields.signature);
    }
    if (vendorFields.cust_stamp) {
      setStampPreview(vendorFields.cust_stamp);
    }

    setErrors(prev => {
      const copy = { ...prev };
      delete copy.po_v_name;
      delete copy.po_v_contact;
      delete copy.po_v_address;
      return copy;
    });
  };

  const handleCustomerChange = (name) => {
    const selected = findMatchingCustomer(name, '', customersList);
    const customerFields = getPurchaseOrderCustomerFields(selected, { po_c_name: name });
    setFormData(prev => ({ ...prev, ...customerFields }));

    setErrors(prev => {
      const copy = { ...prev };
      delete copy.po_c_name;
      delete copy.po_c_contact;
      delete copy.po_c_address;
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
      products: [...prev.products, { desc: '', qty: 0, price: 0 }]
    }));
  };

  const removeProductRow = (index) => {
    if (formData.products.length === 1) return;
    const updatedProducts = formData.products.filter((_, i) => i !== index);
    setFormData(prev => ({ ...prev, products: updatedProducts }));
  };

  const handleImageUpload = async (e, field) => {
    const file = e.target.files[0];
    if (file) {
      if (file.size > 10 * 1024 * 1024) {
        alert('File size too large. Please select an image under 10MB.');
        return;
      }
      try {
        const compressedBase64 = await compressImageFile(file, { maxWidth: 600, maxHeight: 300, quality: 0.75 });
        setFormData(prev => ({ ...prev, [field]: compressedBase64 }));
        if (field === 'signature') {
          setSigPreview(compressedBase64);
          setErrors(prev => {
            const copy = { ...prev };
            delete copy.signature;
            return copy;
          });
        } else {
          setStampPreview(compressedBase64);
        }
      } catch (err) {
        console.warn('Image compression failed, using standard reader:', err);
        const reader = new FileReader();
        reader.onload = (event) => {
          const base64 = event.target.result;
          setFormData(prev => ({ ...prev, [field]: base64 }));
          if (field === 'signature') {
            setSigPreview(base64);
            setErrors(prev => {
              const copy = { ...prev };
              delete copy.signature;
              return copy;
            });
          } else {
            setStampPreview(base64);
          }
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
  const shipCharge = parseFloat(formData.po_ship_charge) || 0;
  const taxCost = parseFloat(formData.po_tax_cost) || 0;
  const grandTotal = subtotal + shipCharge + taxCost;
  const currencySymbol = formData.po_currency.split('|')[1];

  const validate = () => {
    const newErrors = {};
    const reqFields = [
      'po_v_name', 'po_v_contact', 'po_v_address', 'po_c_name', 'po_c_contact', 'po_c_address',
      'po_d_name', 'po_d_contact', 'po_d_address', 'po_number', 'po_date',
      'po_ship_method', 'po_ship_term', 'po_pay_terms'
    ];

    reqFields.forEach(field => {
      if (!formData[field] || !formData[field].toString().trim()) {
        newErrors[field] = 'Required field';
      }
    });

    if (!formData.signature) {
      newErrors.signature = 'Signature is required';
    }

    // Delivery date validation
    if (!formData.po_del_date) {
      newErrors.po_del_date = 'Required field';
    } else if (formData.po_date && new Date(formData.po_del_date) <= new Date(formData.po_date)) {
      newErrors.po_del_date = 'Delivery Date must be greater than P.O. Date';
      alert('Validation Error: Delivery Date must be greater than P.O. Date.');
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

    let finalStamp = formData.stamp;
    if (finalStamp && finalStamp.length > 40000) {
      try {
        finalStamp = await compressBase64Image(finalStamp, { maxWidth: 600, maxHeight: 300, quality: 0.75 });
      } catch (err) {
        console.warn('Stamp compression in handleSubmit failed:', err);
      }
    }

    onSave({
      ...formData,
      signature: finalSignature,
      stamp: finalStamp,
      subtotal,
      grandTotal,
      currencySymbol,
      // Mapping fields for the DocumentManager table listing:
      inv_number: formData.po_number,
      inv_date: formData.po_date,
      b_name: formData.po_c_name,
      b_address: formData.po_c_address,
      b_contact: formData.po_c_contact,
      b_mobile: formData.po_c_mobile
    });
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-6 bg-white p-6 rounded-xl border border-slate-200 shadow-sm animate-fade-in">
      <div className="flex items-center justify-between border-b border-slate-100 pb-4 mb-6">
        <div>
          <h2 className="text-xl font-bold text-slate-800">
            {initialData?.id ? 'Edit Purchase Order' : 'Generate Purchase Order'}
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
            <Save className="h-3.5 w-3.5" /> Save PO
          </button>
        </div>
      </div>

      {/* Vendor & Buyer & Ship-To Details */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Vendor Details */}
        <div className="space-y-4 p-4 border border-slate-100 rounded-lg bg-slate-50/50">
          <h3 className="text-sm font-bold text-slate-700 uppercase tracking-wider border-b border-slate-200 pb-1.5">Vendor Details</h3>

          <div className="space-y-3">
            <div>
              <label className="block text-xs font-bold text-slate-500 uppercase mb-1">Company Name *</label>
              <select
                id="po_v_name"
                value={formData.po_v_name}
                onChange={(e) => handleVendorChange(e.target.value)}
                className={`w-full p-2.5 bg-white border ${errors.po_v_name ? 'border-red-400 ring-1 ring-red-400' : 'border-slate-200'} rounded-lg text-sm text-slate-700 focus:outline-none focus:ring-1 focus:ring-emerald-600`}
              >
                <option value="" disabled>-- Select Vendor --</option>
                {formData.po_v_name && !sellersList.some(s => s.name === formData.po_v_name) && (
                  <option value={formData.po_v_name}>{formData.po_v_name} (Current)</option>
                )}
                {sellersList.map(s => (
                  <option key={s.code} value={s.name}>{s.name}</option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-500 uppercase mb-1">Contact Person *</label>
              <input
                type="text"
                id="po_v_contact"
                value={formData.po_v_contact}
                onChange={handleChange}
                className={`w-full p-2.5 bg-white border ${errors.po_v_contact ? 'border-red-400 ring-1 ring-red-400' : 'border-slate-200'} rounded-lg text-sm text-slate-700 focus:outline-none`}
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-500 uppercase mb-1">Email *</label>
              <input
                type="email"
                id="po_v_email"
                value={formData.po_v_email}
                onChange={handleChange}
                className="w-full p-2.5 bg-white border border-slate-200 rounded-lg text-sm text-slate-700"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-500 uppercase mb-1">Mobile</label>
              <input
                type="text"
                id="po_v_mobile"
                value={formData.po_v_mobile}
                onChange={handleChange}
                className="w-full p-2.5 bg-white border border-slate-200 rounded-lg text-sm text-slate-700"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-500 uppercase mb-1">Address *</label>
              <textarea
                id="po_v_address"
                value={formData.po_v_address}
                onChange={handleChange}
                rows="2"
                className={`w-full p-2.5 bg-white border ${errors.po_v_address ? 'border-red-400 ring-1 ring-red-400' : 'border-slate-200'} rounded-lg text-sm text-slate-700 resize-y`}
              />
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
                id="po_c_name"
                value={formData.po_c_name}
                onChange={(e) => handleCustomerChange(e.target.value)}
                className={`w-full p-2.5 bg-white border ${errors.po_c_name ? 'border-red-400 ring-1 ring-red-400' : 'border-slate-200'} rounded-lg text-sm text-slate-700`}
              >
                <option value="" disabled>-- Select Customer --</option>
                {formData.po_c_name && !customersList.some(c => c.name === formData.po_c_name) && (
                  <option value={formData.po_c_name}>{formData.po_c_name} (Current)</option>
                )}
                {customersList.map(c => (
                  <option key={c.code} value={c.name}>{c.name}</option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-500 uppercase mb-1">Contact Person *</label>
              <input
                type="text"
                id="po_c_contact"
                value={formData.po_c_contact}
                onChange={handleChange}
                placeholder="Purchasing Officer"
                className={`w-full p-2.5 bg-white border ${errors.po_c_contact ? 'border-red-400 ring-1 ring-red-400' : 'border-slate-200'} rounded-lg text-sm text-slate-700`}
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-500 uppercase mb-1">Email *</label>
              <input
                type="email"
                id="po_c_email"
                value={formData.po_c_email}
                onChange={handleChange}
                placeholder="buyer@example.com"
                className={`w-full p-2.5 bg-white border ${errors.po_c_email ? 'border-red-400 ring-1 ring-red-400' : 'border-slate-200'} rounded-lg text-sm text-slate-700`}
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-500 uppercase mb-1">Mobile</label>
              <input
                type="text"
                id="po_c_mobile"
                value={formData.po_c_mobile}
                onChange={handleChange}
                placeholder="Buyer Mobile No"
                className="w-full p-2.5 bg-white border border-slate-200 rounded-lg text-sm text-slate-700"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-500 uppercase mb-1">Address *</label>
              <textarea
                id="po_c_address"
                value={formData.po_c_address}
                onChange={handleChange}
                placeholder="Full Buyer Address"
                rows="2"
                className={`w-full p-2.5 bg-white border ${errors.po_c_address ? 'border-red-400 ring-1 ring-red-400' : 'border-slate-200'} rounded-lg text-sm text-slate-700 resize-y`}
              />
            </div>
          </div>
        </div>

        {/* Ship-To Details */}
        <div className="space-y-4 p-4 border border-slate-100 rounded-lg bg-slate-50/50">
          <h3 className="text-sm font-bold text-slate-700 uppercase tracking-wider border-b border-slate-200 pb-1.5">Ship To Details</h3>

          <div className="space-y-3">
            <div>
              <label className="block text-xs font-bold text-slate-500 uppercase mb-1">Name / Dept *</label>
              <input
                type="text"
                id="po_d_name"
                value={formData.po_d_name}
                onChange={handleChange}
                placeholder="Delivery Destination Name"
                className={`w-full p-2.5 bg-white border ${errors.po_d_name ? 'border-red-400 ring-1 ring-red-400' : 'border-slate-200'} rounded-lg text-sm text-slate-700`}
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-500 uppercase mb-1">Contact Person *</label>
              <input
                type="text"
                id="po_d_contact"
                value={formData.po_d_contact}
                onChange={handleChange}
                placeholder="Warehouse Manager"
                className={`w-full p-2.5 bg-white border ${errors.po_d_contact ? 'border-red-400 ring-1 ring-red-400' : 'border-slate-200'} rounded-lg text-sm text-slate-700`}
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-500 uppercase mb-1">Email</label>
              <input
                type="email"
                id="po_d_email"
                value={formData.po_d_email}
                onChange={handleChange}
                placeholder="warehouse@example.com"
                className="w-full p-2.5 bg-white border border-slate-200 rounded-lg text-sm text-slate-700"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-500 uppercase mb-1">Mobile</label>
              <input
                type="text"
                id="po_d_mobile"
                value={formData.po_d_mobile}
                onChange={handleChange}
                placeholder="Warehouse Mobile"
                className="w-full p-2.5 bg-white border border-slate-200 rounded-lg text-sm text-slate-700"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-500 uppercase mb-1">Address *</label>
              <textarea
                id="po_d_address"
                value={formData.po_d_address}
                onChange={handleChange}
                placeholder="Delivery Address"
                rows="2"
                className={`w-full p-2.5 bg-white border ${errors.po_d_address ? 'border-red-400 ring-1 ring-red-400' : 'border-slate-200'} rounded-lg text-sm text-slate-700 resize-y`}
              />
            </div>
          </div>
        </div>
      </div>

      {/* PO Details */}
      <div className="p-4 border border-slate-100 rounded-lg bg-slate-50/50 space-y-4">
        <h3 className="text-sm font-bold text-slate-700 uppercase tracking-wider border-b border-slate-200 pb-1.5">Purchase Order Info</h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
          <div>
            <label className="block text-xs font-bold text-slate-500 uppercase mb-1">P.O. Number *</label>
            <input
              type="text"
              id="po_number"
              value={formData.po_number}
              onChange={handleChange}
              placeholder="e.g. PO-2026-001"
              className={`w-full p-2.5 bg-white border ${errors.po_number ? 'border-red-400 ring-1 ring-red-400' : 'border-slate-200'} rounded-lg text-sm text-slate-700`}
            />
          </div>
          <div>
            <label className="block text-xs font-bold text-slate-500 uppercase mb-1">P.O. Date *</label>
            <input
              type="date"
              id="po_date"
              value={formData.po_date}
              onChange={handleChange}
              className={`w-full p-2.5 bg-white border ${errors.po_date ? 'border-red-400 ring-1 ring-red-400' : 'border-slate-200'} rounded-lg text-sm text-slate-700`}
            />
          </div>
          <div>
            <label className="block text-xs font-bold text-slate-500 uppercase mb-1">Est. Delivery Date *</label>
            <input
              type="date"
              id="po_del_date"
              value={formData.po_del_date}
              onChange={handleChange}
              className={`w-full p-2.5 bg-white border ${errors.po_del_date ? 'border-red-400 ring-1 ring-red-400' : 'border-slate-200'} rounded-lg text-sm text-slate-700`}
            />
            {errors.po_del_date && (
              <span className="text-red-500 text-[10px] block mt-1">{errors.po_del_date}</span>
            )}
          </div>
          <div>
            <label className="block text-xs font-bold text-slate-500 uppercase mb-1">Shipping Method *</label>
            <input
              type="text"
              id="po_ship_method"
              value={formData.po_ship_method}
              onChange={handleChange}
              placeholder="e.g. Courier / Sea Cargo"
              className={`w-full p-2.5 bg-white border ${errors.po_ship_method ? 'border-red-400 ring-1 ring-red-400' : 'border-slate-200'} rounded-lg text-sm text-slate-700`}
            />
          </div>
          <div>
            <label className="block text-xs font-bold text-slate-500 uppercase mb-1">Shipping Terms *</label>
            <input
              type="text"
              id="po_ship_term"
              value={formData.po_ship_term}
              onChange={handleChange}
              placeholder="e.g. FOB Port of Origin"
              className={`w-full p-2.5 bg-white border ${errors.po_ship_term ? 'border-red-400 ring-1 ring-red-400' : 'border-slate-200'} rounded-lg text-sm text-slate-700`}
            />
          </div>
          <div>
            <label className="block text-xs font-bold text-slate-500 uppercase mb-1">Payment Terms *</label>
            <input
              type="text"
              id="po_pay_terms"
              value={formData.po_pay_terms}
              onChange={handleChange}
              placeholder="e.g. Net 30 days"
              className={`w-full p-2.5 bg-white border ${errors.po_pay_terms ? 'border-red-400 ring-1 ring-red-400' : 'border-slate-200'} rounded-lg text-sm text-slate-700`}
            />
          </div>
          <div>
            <label className="block text-xs font-bold text-slate-500 uppercase mb-1">Currency</label>
            <select
              id="po_currency"
              value={formData.po_currency}
              onChange={handleChange}
              className="w-full p-2.5 bg-white border border-slate-200 rounded-lg text-sm text-slate-700"
            >
              <option value="USD|$">USD ($)</option>
              <option value="EUR|€">EUR (€)</option>
              <option value="GBP|£">GBP (£)</option>
              <option value="INR|₹">INR (₹)</option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-bold text-slate-500 uppercase mb-1">Status</label>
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
          <h3 className="text-sm font-bold text-slate-700 uppercase tracking-wider">Items Grid</h3>
          <button
            type="button"
            onClick={addProductRow}
            className="inline-flex items-center gap-1 bg-emerald-50 hover:bg-emerald-100 text-emerald-700 font-semibold text-xs px-3 py-1.5 rounded border border-emerald-200 transition-colors"
          >
            <Plus className="h-3.5 w-3.5" /> Add Row
          </button>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse min-w-[650px]">
            <thead>
              <tr className="text-xs font-bold text-slate-400 uppercase tracking-wider border-b border-slate-200">
                <th className="pb-2 w-16 text-center">S.No.</th>
                <th className="pb-2">Description</th>
                <th className="pb-2 w-28">Quantity</th>
                <th className="pb-2 w-32">Unit Price ({currencySymbol})</th>
                <th className="pb-2 w-32">Amount ({currencySymbol})</th>
                <th className="pb-2 w-16 text-center">Remove</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {formData.products.map((item, index) => (
                <tr key={index} className="py-2">
                  <td className="py-2 text-center text-sm font-semibold text-slate-500 align-middle">
                    {index + 1}
                  </td>
                  <td className="py-2 pr-2">
                    <input
                      type="text"
                      value={item.desc}
                      placeholder="Item Description"
                      onChange={(e) => handleProductChange(index, 'desc', e.target.value)}
                      className="w-full p-2 border border-slate-200 rounded text-sm text-slate-700"
                    />
                  </td>
                  <td className="py-2 pr-2">
                    <input
                      type="number"
                      value={item.qty}
                      min="0"
                      onChange={(e) => handleProductChange(index, 'qty', e.target.value)}
                      className="w-full p-2 border border-slate-200 rounded text-sm text-slate-700"
                    />
                  </td>
                  <td className="py-2 pr-2">
                    <input
                      type="number"
                      value={item.price}
                      min="0"
                      step="0.01"
                      onChange={(e) => handleProductChange(index, 'price', e.target.value)}
                      className="w-full p-2 border border-slate-200 rounded text-sm text-slate-700"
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

        {/* Calculations */}
        <div className="border-t border-slate-200 pt-4 flex flex-col md:flex-row md:justify-end gap-4">
          <div className="w-full md:w-80 space-y-2">
            <div className="flex items-center justify-between text-sm text-slate-600">
              <span>Subtotal:</span>
              <span className="font-semibold text-slate-800">{currencySymbol}{subtotal.toFixed(2)}</span>
            </div>

            <div className="flex items-center justify-between text-sm text-slate-600 gap-4">
              <span>Shipping & Handling:</span>
              <input
                type="number"
                id="po_ship_charge"
                value={formData.po_ship_charge}
                onChange={handleChange}
                min="0"
                className="w-28 p-1.5 border border-slate-200 rounded text-sm text-right font-semibold text-slate-700"
              />
            </div>

            <div className="flex items-center justify-between text-sm text-slate-600 gap-4">
              <span>Other / Tax Cost:</span>
              <input
                type="number"
                id="po_tax_cost"
                value={formData.po_tax_cost}
                onChange={handleChange}
                min="0"
                className="w-28 p-1.5 border border-slate-200 rounded text-sm text-right font-semibold text-slate-700"
              />
            </div>

            <div className="border-t border-slate-200 pt-2 flex items-center justify-between text-base font-bold text-slate-800">
              <span>Total Amount:</span>
              <span className="text-emerald-700">{currencySymbol}{grandTotal.toFixed(2)}</span>
            </div>
          </div>
        </div>
      </div>

      {/* Signature and Stamp Section */}
      <div className="p-4 border border-slate-100 rounded-lg bg-slate-50/50 space-y-4">
        <h3 className="text-sm font-bold text-slate-700 uppercase tracking-wider border-b border-slate-200 pb-1.5">Authorized Signatures & Stamp</h3>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {/* Signature upload */}
          <div className="space-y-4">
            <div>
              <label className="block text-xs font-bold text-slate-500 uppercase mb-1">Authorized Signature Image *</label>
              <div className={`mt-1 flex justify-center px-6 pt-4 pb-5 border-2 ${errors.signature ? 'border-red-400 bg-red-50/30' : 'border-slate-300 border-dashed bg-white'
                } rounded-lg hover:border-emerald-600 transition-colors cursor-pointer relative`}>
                <div className="space-y-1 text-center">
                  <Upload className="mx-auto h-7 w-7 text-slate-400" />
                  <div className="flex text-xs text-slate-600 justify-center">
                    <span className="font-semibold text-emerald-600">Upload signature</span>
                    <input
                      type="file"
                      accept="image/*"
                      onChange={(e) => handleImageUpload(e, 'signature')}
                      className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
                    />
                  </div>
                </div>
              </div>
              {errors.signature && (
                <span className="text-red-500 text-[10px] mt-1 flex items-center gap-1">
                  <AlertCircle className="h-3 w-3" /> {errors.signature}
                </span>
              )}
            </div>

            {sigPreview && (
              <div>
                <span className="block text-xs font-bold text-slate-500 uppercase">Preview Signature:</span>
                <div className="p-2 border border-slate-200 rounded-lg bg-white h-20 w-44 flex items-center justify-center overflow-hidden mt-1">
                  <img src={sigPreview} alt="Signature Preview" className="max-h-16 max-w-full object-contain" />
                </div>
              </div>
            )}
          </div>

          {/* Stamp upload */}
          <div className="space-y-4">
            <div>
              <label className="block text-xs font-bold text-slate-500 uppercase mb-1">Customer Stamp (Optional)</label>
              <div className="mt-1 flex justify-center px-6 pt-4 pb-5 border-2 border-slate-300 border-dashed bg-white rounded-lg hover:border-emerald-600 transition-colors cursor-pointer relative">
                <div className="space-y-1 text-center">
                  <Upload className="mx-auto h-7 w-7 text-slate-400" />
                  <div className="flex text-xs text-slate-600 justify-center">
                    <span className="font-semibold text-emerald-600">Upload stamp</span>
                    <input
                      type="file"
                      accept="image/*"
                      onChange={(e) => handleImageUpload(e, 'cust_stamp')}
                      className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
                    />
                  </div>
                </div>
              </div>
            </div>

            {stampPreview && (
              <div>
                <span className="block text-xs font-bold text-slate-500 uppercase">Preview Stamp:</span>
                <div className="p-2 border border-slate-200 rounded-lg bg-white h-20 w-44 flex items-center justify-center overflow-hidden mt-1">
                  <img src={stampPreview} alt="Stamp Preview" className="max-h-16 max-w-full object-contain" />
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Footer Actions */}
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
          Save Purchase Order
        </button>
      </div>
    </form>
  );
}
