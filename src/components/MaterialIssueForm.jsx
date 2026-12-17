import React, { useState, useEffect } from 'react';
import {
  Save, X, Plus, Trash2, ArrowLeftRight, Calendar, UserCheck,
  Package, AlertTriangle, Layers
} from 'lucide-react';

export default function MaterialIssueForm({
  rawMaterialsList = [],
  productsList = [],
  sellersList = [],
  knownVendors = [],
  initialData,
  onSave,
  onCancel
}) {
  const [issueCode, setIssueCode] = useState('');
  const [date, setDate] = useState('');
  const [expectedReturnDate, setExpectedReturnDate] = useState('');
  const [vendorName, setVendorName] = useState('');
  const [vendorPhone, setVendorPhone] = useState('');
  const [targetProductSku, setTargetProductSku] = useState('');
  const [expectedOutputQty, setExpectedOutputQty] = useState(0);
  const [status, setStatus] = useState('Issued');
  const [notes, setNotes] = useState('');

  const [items, setItems] = useState([
    { rawMaterialCode: '', materialName: '', baseUnit: 'METERS', qty: 1, unitCost: 0 }
  ]);

  useEffect(() => {
    if (initialData) {
      setIssueCode(initialData.issueCode || '');
      setDate(initialData.date || new Date().toISOString().split('T')[0]);
      setExpectedReturnDate(initialData.expectedReturnDate || '');
      setVendorName(initialData.vendorName || '');
      setVendorPhone(initialData.vendorPhone || '');
      setTargetProductSku(initialData.targetProductSku || '');
      setExpectedOutputQty(initialData.expectedOutputQty ?? 0);
      setStatus(initialData.status || 'Issued');
      setNotes(initialData.notes || '');
      setItems(
        initialData.items && initialData.items.length > 0
          ? initialData.items.map(it => ({
              rawMaterialCode: it.rawMaterialCode || '',
              materialName: it.materialName || '',
              baseUnit: it.baseUnit || 'METERS',
              qty: it.qty ?? 1,
              unitCost: it.unitCost ?? 0
            }))
          : [{ rawMaterialCode: '', materialName: '', baseUnit: 'METERS', qty: 1, unitCost: 0 }]
      );
    } else {
      setIssueCode(`ISS-${Math.floor(1000 + Math.random() * 9000)}`);
      setDate(new Date().toISOString().split('T')[0]);
      if (rawMaterialsList.length > 0) {
        const first = rawMaterialsList[0];
        setItems([{
          rawMaterialCode: first.code,
          materialName: first.name,
          baseUnit: first.baseUnit || 'METERS',
          qty: 1,
          unitCost: Number(first.costPerBaseUnit) || 0
        }]);
      }
    }
  }, [initialData, rawMaterialsList]);

  // Unique vendor suggestions combining past job-work vendors & sellers
  const vendorSuggestions = Array.from(new Set([
    ...knownVendors,
    ...sellersList.map(s => s.name)
  ].filter(Boolean)));

  // Compute available warehouse stock for a material code (crediting back old qty if editing an 'Issued' challan)
  const getAvailableStock = (rawCode) => {
    const mat = rawMaterialsList.find(m => m.code === rawCode);
    if (!mat) return 0;
    let avail = Number(mat.warehouseStock) || 0;
    if (initialData && initialData.status === 'Issued' && Array.isArray(initialData.items)) {
      const oldIssuedForCode = initialData.items
        .filter(i => i.rawMaterialCode === rawCode)
        .reduce((s, i) => s + (Number(i.qty) || 0), 0);
      avail += oldIssuedForCode;
    }
    return Number(avail.toFixed(2));
  };

  // Total requested qty across all rows for a given material code
  const getTotalRequestedForCode = (rawCode) => {
    return items
      .filter(i => i.rawMaterialCode === rawCode)
      .reduce((s, i) => s + (Number(i.qty) || 0), 0);
  };

  const handleMaterialSelect = (index, rawCode) => {
    const updated = [...items];
    const mat = rawMaterialsList.find(m => m.code === rawCode);
    if (mat) {
      updated[index] = {
        ...updated[index],
        rawMaterialCode: mat.code,
        materialName: mat.name,
        baseUnit: mat.baseUnit || 'METERS',
        unitCost: Number(mat.costPerBaseUnit) || 0
      };
    } else {
      updated[index] = {
        ...updated[index],
        rawMaterialCode: '',
        materialName: '',
        baseUnit: 'METERS',
        unitCost: 0
      };
    }
    setItems(updated);
  };

  const handleQtyChange = (index, val) => {
    const updated = [...items];
    updated[index] = {
      ...updated[index],
      qty: Math.max(0, parseFloat(val) || 0)
    };
    setItems(updated);
  };

  const addRow = () => {
    setItems([...items, { rawMaterialCode: '', materialName: '', baseUnit: 'METERS', qty: 1, unitCost: 0 }]);
  };

  const removeRow = (index) => {
    if (items.length === 1) {
      alert('At least one raw material line is required.');
      return;
    }
    setItems(items.filter((_, i) => i !== index));
  };

  const totalMaterialValue = items.reduce(
    (sum, item) => sum + (Number(item.qty) || 0) * (Number(item.unitCost) || 0),
    0
  );

  const selectedTargetProduct = productsList.find(p => p.sku === targetProductSku) || null;

  const handleSubmit = (e) => {
    e.preventDefault();

    if (!issueCode.trim()) { alert('Issue Challan Code is required.'); return; }
    if (!date) { alert('Issue Date is required.'); return; }
    if (!vendorName.trim()) { alert('Vendor / Karigar Name is required.'); return; }

    const hasInvalid = items.some(it => !it.rawMaterialCode || (Number(it.qty) || 0) <= 0);
    if (hasInvalid) {
      alert('All rows must select a Raw Material and have a quantity greater than 0.');
      return;
    }

    // Validate warehouse stock availability when issuing
    if (status === 'Issued') {
      const uniqueCodes = Array.from(new Set(items.map(i => i.rawMaterialCode)));
      for (const code of uniqueCodes) {
        const req = getTotalRequestedForCode(code);
        const avail = getAvailableStock(code);
        if (req > avail + 0.0001) {
          const mat = rawMaterialsList.find(m => m.code === code);
          alert(`Insufficient Warehouse Stock for ${mat?.name || code}.\nRequested: ${req.toFixed(2)} ${mat?.baseUnit || ''}\nAvailable: ${avail.toFixed(2)} ${mat?.baseUnit || ''}`);
          return;
        }
      }
    }

    const formData = {
      id: initialData?.id || `iss-${Date.now()}`,
      issueCode: issueCode.trim(),
      date,
      expectedReturnDate,
      vendorName: vendorName.trim(),
      vendorPhone: vendorPhone.trim(),
      targetProductSku: selectedTargetProduct ? selectedTargetProduct.sku : '',
      targetProductName: selectedTargetProduct ? selectedTargetProduct.name : '',
      targetProductUnit: selectedTargetProduct ? (selectedTargetProduct.unit || 'PCS') : '',
      expectedOutputQty: Math.max(0, parseInt(expectedOutputQty, 10) || 0),
      status,
      items: items.map(it => ({
        rawMaterialCode: it.rawMaterialCode,
        materialName: it.materialName,
        baseUnit: it.baseUnit,
        qty: Number((Number(it.qty) || 0).toFixed(2)),
        unitCost: Number(it.unitCost) || 0
      })),
      totalValue: Number(totalMaterialValue.toFixed(2)),
      notes: notes.trim()
    };

    onSave(formData);
  };

  return (
    <form onSubmit={handleSubmit} className="bg-white border border-slate-200 rounded-xl shadow-xs overflow-hidden max-w-5xl mx-auto animate-fade-in pb-8">
      {/* Form Header */}
      <div className="bg-slate-50 border-b border-slate-200 px-6 py-4 flex items-center justify-between">
        <div className="flex items-center gap-2.5">
          <div className="h-9 w-9 bg-emerald-50 text-emerald-700 rounded-lg flex items-center justify-center">
            <ArrowLeftRight className="h-5 w-5" />
          </div>
          <div>
            <h2 className="text-base font-bold text-slate-800">
              {initialData ? 'Edit Material Issue Challan' : 'New Material Issue to Vendor'}
            </h2>
            <p className="text-xs text-slate-400">
              Issue raw materials in small base units (Meters, Pcs, Cones) to job-work vendors &amp; track WIP
            </p>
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
            className="px-3.5 py-2 text-xs font-semibold text-white bg-sidebar hover:bg-sidebar-accent rounded-lg shadow-2xs transition-colors flex items-center gap-1.5 cursor-pointer"
          >
            <Save className="h-3.5 w-3.5" /> Save Material Issue
          </button>
        </div>
      </div>

      <div className="p-6 space-y-6">
        {/* Section 1: Vendor & Challan Details */}
        <div className="space-y-4 p-4 border border-slate-100 rounded-lg bg-slate-50/50">
          <h3 className="text-sm font-bold text-slate-700 uppercase tracking-wider border-b border-slate-200 pb-1.5 flex items-center gap-1.5">
            <UserCheck className="h-4 w-4 text-slate-400" /> Vendor &amp; Challan Details
          </h3>

          <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
            <div>
              <label className="block text-xs font-bold text-slate-500 uppercase mb-1">Challan Code *</label>
              <input
                type="text"
                required
                value={issueCode}
                onChange={(e) => setIssueCode(e.target.value)}
                className="w-full p-2.5 bg-white border border-slate-200 rounded-lg text-sm font-mono font-semibold focus:outline-none focus:ring-1 focus:ring-emerald-600"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-500 uppercase mb-1">Issue Date *</label>
              <div className="relative">
                <Calendar className="absolute left-2.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400 pointer-events-none" />
                <input
                  type="date"
                  required
                  value={date}
                  onChange={(e) => setDate(e.target.value)}
                  className="w-full pl-9 pr-2.5 py-2.5 bg-white border border-slate-200 rounded-lg text-sm font-mono font-semibold focus:outline-none focus:ring-1 focus:ring-emerald-600"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-500 uppercase mb-1">Expected Return Date</label>
              <input
                type="date"
                value={expectedReturnDate}
                onChange={(e) => setExpectedReturnDate(e.target.value)}
                className="w-full p-2.5 bg-white border border-slate-200 rounded-lg text-sm font-mono focus:outline-none focus:ring-1 focus:ring-emerald-600"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-500 uppercase mb-1">Issue Status</label>
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value)}
                className="w-full p-2.5 bg-white border border-slate-200 rounded-lg text-sm font-semibold focus:outline-none focus:ring-1 focus:ring-emerald-600"
              >
                <option value="Issued">Issued (Deduct Stock → WIP)</option>
                <option value="Draft">Draft (Reserve / No Stock Change)</option>
                {initialData?.status === 'Completed' && <option value="Completed">Completed / Settled</option>}
              </select>
            </div>

            <div className="md:col-span-2">
              <label className="block text-xs font-bold text-slate-500 uppercase mb-1">Vendor / Job-Worker Name *</label>
              <input
                type="text"
                required
                list="issue-vendors-list"
                placeholder="e.g. Royal Stitchers / Artisan Crafts"
                value={vendorName}
                onChange={(e) => setVendorName(e.target.value)}
                className="w-full p-2.5 bg-white border border-slate-200 rounded-lg text-sm font-medium focus:outline-none focus:ring-1 focus:ring-emerald-600"
              />
              <datalist id="issue-vendors-list">
                {vendorSuggestions.map((v, idx) => (
                  <option key={idx} value={v} />
                ))}
              </datalist>
            </div>

            <div className="md:col-span-2">
              <label className="block text-xs font-bold text-slate-500 uppercase mb-1">Vendor Phone / Contact</label>
              <input
                type="text"
                placeholder="e.g. +91 98300 12345"
                value={vendorPhone}
                onChange={(e) => setVendorPhone(e.target.value)}
                className="w-full p-2.5 bg-white border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-1 focus:ring-emerald-600"
              />
            </div>
          </div>
        </div>

        {/* Section 2: Target Finished Product (Optional Job-Work Output) */}
        <div className="space-y-4 p-4 border border-slate-100 rounded-lg bg-slate-50/50">
          <h3 className="text-sm font-bold text-slate-700 uppercase tracking-wider border-b border-slate-200 pb-1.5 flex items-center gap-1.5">
            <Package className="h-4 w-4 text-slate-400" /> Target Finished Product (Optional)
          </h3>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="md:col-span-2">
              <label className="block text-xs font-bold text-slate-500 uppercase mb-1">Finished Product Being Manufactured</label>
              <select
                value={targetProductSku}
                onChange={(e) => setTargetProductSku(e.target.value)}
                className="w-full p-2.5 bg-white border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-1 focus:ring-emerald-600"
              >
                <option value="">-- General Job Work / Multiple Products --</option>
                {productsList.map(p => (
                  <option key={p.sku} value={p.sku}>
                    {p.name} ({p.sku}) — Unit: {p.unit || 'PCS'}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-500 uppercase mb-1">
                Expected Output ({selectedTargetProduct?.unit || 'PCS'})
              </label>
              <input
                type="number"
                min="0"
                value={expectedOutputQty}
                onChange={(e) => setExpectedOutputQty(e.target.value)}
                className="w-full p-2.5 bg-white border border-slate-200 rounded-lg text-sm font-mono font-bold focus:outline-none focus:ring-1 focus:ring-emerald-600"
              />
            </div>
          </div>
        </div>

        {/* Section 3: Raw Materials Issued */}
        <div className="space-y-4 p-4 border border-slate-100 rounded-lg bg-slate-50/50">
          <div className="flex items-center justify-between border-b border-slate-200 pb-1.5">
            <div>
              <h3 className="text-sm font-bold text-slate-700 uppercase tracking-wider flex items-center gap-1.5">
                <Layers className="h-4 w-4 text-emerald-600" /> Raw Materials to Issue
              </h3>
              <p className="text-[11px] text-slate-400 mt-0.5">
                Issue exact quantities in Base Units (e.g. 35.5 METERS, 25 PCS). Warehouse stock updates automatically.
              </p>
            </div>
            <button
              type="button"
              onClick={addRow}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-emerald-50 hover:bg-emerald-100 text-emerald-700 font-bold text-xs rounded-lg transition-colors cursor-pointer shrink-0"
            >
              <Plus className="h-3.5 w-3.5" /> Add Material
            </button>
          </div>

          <div className="space-y-2.5">
            {items.map((item, idx) => {
              const avail = item.rawMaterialCode ? getAvailableStock(item.rawMaterialCode) : 0;
              const totalReq = item.rawMaterialCode ? getTotalRequestedForCode(item.rawMaterialCode) : 0;
              const isOverLimit = Boolean(item.rawMaterialCode) && status === 'Issued' && totalReq > avail + 0.0001;
              const lineVal = (Number(item.qty) || 0) * (Number(item.unitCost) || 0);

              return (
                <div key={idx} className="grid grid-cols-1 md:grid-cols-12 gap-3 items-end bg-white p-3 rounded-lg border border-slate-200 shadow-3xs">
                  {/* Raw Material Select */}
                  <div className="md:col-span-5">
                    <label className="block text-[10px] font-bold text-slate-400 uppercase mb-1">Raw Material *</label>
                    <select
                      required
                      value={item.rawMaterialCode}
                      onChange={(e) => handleMaterialSelect(idx, e.target.value)}
                      className="w-full p-2 bg-slate-50 border border-slate-200 rounded-md text-xs font-semibold text-slate-700 focus:outline-none focus:ring-1 focus:ring-emerald-600"
                    >
                      <option value="">-- Select Raw Material --</option>
                      {rawMaterialsList.map(m => (
                        <option key={m.code} value={m.code}>
                          {m.name} ({m.code}) — Avail: {Number(m.warehouseStock || 0).toFixed(2)} {m.baseUnit}
                        </option>
                      ))}
                    </select>
                  </div>

                  {/* Available Warehouse Stock */}
                  <div className="md:col-span-2">
                    <label className="block text-[10px] font-bold text-slate-400 uppercase mb-1">In Warehouse</label>
                    <div className="p-2 bg-slate-50 border border-slate-200 rounded-md text-xs font-mono font-bold text-slate-600 truncate">
                      {item.rawMaterialCode ? `${avail.toFixed(2)} ${item.baseUnit}` : '—'}
                    </div>
                  </div>

                  {/* Issue Quantity */}
                  <div className="md:col-span-2">
                    <label className="block text-[10px] font-bold text-slate-400 uppercase mb-1">
                      Issue Qty ({item.baseUnit || 'Unit'}) *
                    </label>
                    <input
                      type="number"
                      required
                      step="any"
                      min="0.01"
                      value={item.qty}
                      onChange={(e) => handleQtyChange(idx, e.target.value)}
                      className={`w-full p-2 border rounded-md text-xs font-mono font-bold focus:outline-none focus:ring-1 ${
                        isOverLimit
                          ? 'bg-rose-50 border-rose-400 text-rose-700 focus:ring-rose-500'
                          : 'bg-white border-slate-200 text-slate-800 focus:ring-emerald-600'
                      }`}
                    />
                    {isOverLimit && (
                      <span className="text-[10px] text-rose-600 font-bold flex items-center gap-0.5 mt-0.5">
                        <AlertTriangle className="h-3 w-3 shrink-0" /> Exceeds stock!
                      </span>
                    )}
                  </div>

                  {/* Est. Material Value */}
                  <div className="md:col-span-2">
                    <label className="block text-[10px] font-bold text-slate-400 uppercase mb-1">Material Value</label>
                    <div className="p-2 bg-slate-50 border border-slate-200 rounded-md text-xs font-mono font-bold text-slate-700 text-right">
                      ₹{lineVal.toFixed(2)}
                    </div>
                  </div>

                  {/* Remove */}
                  <div className="md:col-span-1 flex justify-center pb-1">
                    <button
                      type="button"
                      onClick={() => removeRow(idx)}
                      className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded transition-colors cursor-pointer"
                      title="Remove material"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Total Value Summary */}
          <div className="flex justify-end pt-2">
            <div className="w-full md:w-72 bg-white p-3.5 rounded-xl border border-slate-200 flex justify-between items-center">
              <span className="text-xs font-bold text-slate-500 uppercase">Total Issued Value:</span>
              <span className="text-base font-bold font-mono text-emerald-700">₹{totalMaterialValue.toFixed(2)}</span>
            </div>
          </div>
        </div>

        {/* Section 4: Instructions / Remarks */}
        <div className="space-y-2 p-4 border border-slate-100 rounded-lg bg-slate-50/50">
          <label className="block text-xs font-bold text-slate-500 uppercase">Job-Work Instructions / Notes</label>
          <textarea
            rows={2}
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Specify stitching pattern, dimensions, wastage tolerance, or delivery instructions for the vendor..."
            className="w-full p-2.5 bg-white border border-slate-200 rounded-lg text-sm text-slate-700 focus:outline-none focus:ring-1 focus:ring-emerald-600 resize-none"
          />
        </div>
      </div>
    </form>
  );
}
