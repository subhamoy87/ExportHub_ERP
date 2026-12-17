import React, { useState, useEffect } from 'react';
import { Save, X, Warehouse, ArrowUpCircle, ArrowDownCircle, Package, AlertTriangle } from 'lucide-react';

const REASONS = [
  'Physical Count Variance',
  'Purchase Restock',
  'Damaged Goods',
  'Customer Return',
  'Sample / Promotional',
  'Expired / Spoilage',
  'Opening Stock Correction',
  'Other'
];

export default function StockAdjustmentForm({
  productsList = [],
  rawMaterialsList = [],
  initialData,
  onSave,
  onCancel
}) {
  const [adjCode, setAdjCode] = useState('');
  const [date, setDate] = useState('');
  const [targetType, setTargetType] = useState('raw'); // 'raw' | 'finished'
  const [productSku, setProductSku] = useState('');
  const [type, setType] = useState('Addition');
  const [quantity, setQuantity] = useState(1);
  const [reason, setReason] = useState('Physical Count Variance');
  const [warehouse, setWarehouse] = useState('Main Warehouse');
  const [reference, setReference] = useState('');
  const [status, setStatus] = useState('Applied');
  const [notes, setNotes] = useState('');

  useEffect(() => {
    if (initialData) {
      setAdjCode(initialData.adjCode || '');
      setDate(initialData.date || new Date().toISOString().split('T')[0]);
      setTargetType(initialData.targetType || 'finished');
      setProductSku(initialData.productSku || '');
      setType(initialData.type || 'Addition');
      setQuantity(initialData.quantity ?? 1);
      setReason(initialData.reason || 'Physical Count Variance');
      setWarehouse(initialData.warehouse || 'Main Warehouse');
      setReference(initialData.reference || '');
      setStatus(initialData.status || 'Applied');
      setNotes(initialData.notes || '');
    } else {
      setAdjCode(`ADJ-${Math.floor(1000 + Math.random() * 9000)}`);
      setDate(new Date().toISOString().split('T')[0]);
      if (rawMaterialsList.length > 0) {
        setTargetType('raw');
        setProductSku(rawMaterialsList[0].code || '');
      } else if (productsList.length > 0) {
        setTargetType('finished');
        setProductSku(productsList[0].sku || '');
      }
    }
  }, [initialData, productsList, rawMaterialsList]);

  const activeItems = targetType === 'raw' ? rawMaterialsList : productsList;
  const selectedItem = activeItems.find(item =>
    targetType === 'raw' ? item.code === productSku : item.sku === productSku
  ) || null;
  const selectedUnit = selectedItem
    ? (targetType === 'raw' ? (selectedItem.baseUnit || 'METERS') : (selectedItem.unit || 'PCS'))
    : 'PCS';

  const handleTargetTypeChange = (nextType) => {
    setTargetType(nextType);
    const nextList = nextType === 'raw' ? rawMaterialsList : productsList;
    if (nextList.length > 0) {
      setProductSku(nextType === 'raw' ? nextList[0].code : nextList[0].sku);
    } else {
      setProductSku('');
    }
  };

  // Compute baseline stock before this adjustment so edits preview the true resulting stock
  const getBaseStock = () => {
    if (!selectedItem) return 0;
    const current = Number(targetType === 'raw' ? selectedItem.warehouseStock : selectedItem.stock) || 0;
    const oldTargetType = initialData?.targetType || 'finished';
    if (
      initialData &&
      initialData.status === 'Applied' &&
      oldTargetType === targetType &&
      initialData.productSku === productSku
    ) {
      const oldQty = Number(initialData.quantity) || 0;
      const oldDelta = initialData.type === 'Addition' ? oldQty : -oldQty;
      return Math.max(0, current - oldDelta);
    }
    return current;
  };

  const baseStock = getBaseStock();
  const parsedQty = Math.max(0, targetType === 'raw' ? (parseFloat(quantity) || 0) : (parseInt(quantity, 10) || 0));
  const formatQty = (val) => targetType === 'raw' ? Number(val).toFixed(2) : String(Math.round(val));
  const projectedStock = status === 'Applied'
    ? (type === 'Addition' ? Number((baseStock + parsedQty).toFixed(2)) : Math.max(0, Number((baseStock - parsedQty).toFixed(2))))
    : baseStock;

  const isProjectedLow = selectedItem
    ? projectedStock < (Number(selectedItem.lowStockThreshold) || 10)
    : false;

  const handleSubmit = (e) => {
    e.preventDefault();

    if (!adjCode.trim()) { alert('Adjustment Code is required.'); return; }
    if (!date) { alert('Adjustment Date is required.'); return; }
    if (!selectedItem) { alert('Please select an item.'); return; }
    if (parsedQty <= 0) { alert('Adjustment quantity must be greater than 0.'); return; }
    if (status === 'Applied' && type === 'Reduction' && parsedQty > baseStock) {
      if (!confirm(`Reduction quantity (${parsedQty}) exceeds available stock (${baseStock}). Stock will be set to 0. Continue?`)) {
        return;
      }
    }

    const formData = {
      id: initialData?.id || `adj-${Date.now()}`,
      adjCode: adjCode.trim(),
      date,
      targetType,
      productSku: targetType === 'raw' ? selectedItem.code : selectedItem.sku,
      productName: selectedItem.name,
      unit: selectedUnit,
      type,
      quantity: parsedQty,
      previousStock: baseStock,
      newStock: projectedStock,
      reason,
      warehouse: warehouse.trim() || 'Main Warehouse',
      reference: reference.trim(),
      status,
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
            <Warehouse className="h-5 w-5" />
          </div>
          <div>
            <h2 className="text-base font-bold text-slate-800">
              {initialData ? 'Edit Stock Adjustment' : 'Record Stock Adjustment'}
            </h2>
            <p className="text-xs text-slate-400">Adjust product inventory quantities with full audit trail</p>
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
            <Save className="h-3.5 w-3.5" /> Save Adjustment
          </button>
        </div>
      </div>

      <div className="p-6 space-y-6">
        {/* Section 1: Adjustment Identity */}
        <div className="space-y-4 p-4 border border-slate-100 rounded-lg bg-slate-50/50">
          <h3 className="text-sm font-bold text-slate-700 uppercase tracking-wider border-b border-slate-200 pb-1.5">
            Adjustment Details
          </h3>
          <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
            <div>
              <label className="block text-xs font-bold text-slate-500 uppercase mb-1">Adjustment Code *</label>
              <input
                type="text"
                required
                value={adjCode}
                onChange={(e) => setAdjCode(e.target.value)}
                placeholder="ADJ-1001"
                className="w-full p-2.5 bg-white border border-slate-200 rounded-lg text-sm font-mono font-semibold focus:outline-none focus:ring-1 focus:ring-emerald-700"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-500 uppercase mb-1">Date *</label>
              <input
                type="date"
                required
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="w-full p-2.5 bg-white border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-1 focus:ring-emerald-700"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-500 uppercase mb-1">Warehouse / Location</label>
              <input
                type="text"
                value={warehouse}
                onChange={(e) => setWarehouse(e.target.value)}
                placeholder="e.g. Main Warehouse"
                className="w-full p-2.5 bg-white border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-1 focus:ring-emerald-700"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-500 uppercase mb-1">Status</label>
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value)}
                className="w-full p-2.5 bg-white border border-slate-200 rounded-lg text-sm font-medium focus:outline-none focus:ring-1 focus:ring-emerald-700"
              >
                <option value="Applied">Applied (Update Stock)</option>
                <option value="Draft">Draft (Pending Review)</option>
              </select>
            </div>
          </div>
        </div>

        {/* Section 2: Inventory Target & Quantity Adjustment */}
        <div className="space-y-4 p-4 border border-slate-100 rounded-lg bg-slate-50/50">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 border-b border-slate-200 pb-1.5">
            <h3 className="text-sm font-bold text-slate-700 uppercase tracking-wider flex items-center gap-1.5">
              <Package className="h-4 w-4 text-slate-400" /> Inventory Item &amp; Quantity Impact
            </h3>

            {/* Inventory Category Toggle */}
            <div className="inline-flex rounded-lg border border-slate-200 bg-white p-0.5 text-xs font-bold">
              <button
                type="button"
                onClick={() => handleTargetTypeChange('raw')}
                className={`px-3 py-1 rounded-md transition-colors cursor-pointer ${
                  targetType === 'raw' ? 'bg-emerald-600 text-white' : 'text-slate-500 hover:text-slate-700'
                }`}
              >
                Raw Material
              </button>
              <button
                type="button"
                onClick={() => handleTargetTypeChange('finished')}
                className={`px-3 py-1 rounded-md transition-colors cursor-pointer ${
                  targetType === 'finished' ? 'bg-emerald-600 text-white' : 'text-slate-500 hover:text-slate-700'
                }`}
              >
                Finished Product
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="md:col-span-2">
              <label className="block text-xs font-bold text-slate-500 uppercase mb-1">
                {targetType === 'raw' ? 'Select Raw Material *' : 'Select Finished Product *'}
              </label>
              <select
                required
                value={productSku}
                onChange={(e) => setProductSku(e.target.value)}
                className="w-full p-2.5 bg-white border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-1 focus:ring-emerald-700"
              >
                <option value="">
                  {targetType === 'raw' ? '-- Choose a raw material --' : '-- Choose a finished product --'}
                </option>
                {activeItems.map(item => {
                  const key = targetType === 'raw' ? item.code : item.sku;
                  const stockVal = targetType === 'raw' ? (item.warehouseStock || 0) : (item.stock || 0);
                  const unitLabel = targetType === 'raw' ? (item.baseUnit || 'METERS') : (item.unit || 'PCS');
                  return (
                    <option key={key} value={key}>
                      {item.name} ({key}) — Current: {stockVal} {unitLabel}
                    </option>
                  );
                })}
              </select>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-500 uppercase mb-1">Quantity ({selectedUnit}) *</label>
              <input
                type="number"
                min={targetType === 'raw' ? '0.01' : '1'}
                step={targetType === 'raw' ? 'any' : '1'}
                required
                value={quantity}
                onChange={(e) => setQuantity(e.target.value)}
                className="w-full p-2.5 bg-white border border-slate-200 rounded-lg text-sm font-mono font-bold focus:outline-none focus:ring-1 focus:ring-emerald-700"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-1">
            <div>
              <label className="block text-xs font-bold text-slate-500 uppercase mb-1.5">Adjustment Type *</label>
              <div className="grid grid-cols-2 gap-3">
                <button
                  type="button"
                  onClick={() => setType('Addition')}
                  className={`flex items-center justify-center gap-2 p-2.5 rounded-lg border text-xs font-bold transition-all cursor-pointer ${
                    type === 'Addition'
                      ? 'bg-emerald-50 border-emerald-500 text-emerald-700 ring-1 ring-emerald-500'
                      : 'bg-white border-slate-200 text-slate-500 hover:bg-slate-50'
                  }`}
                >
                  <ArrowUpCircle className="h-4 w-4 shrink-0" />
                  Stock In (+ Addition)
                </button>
                <button
                  type="button"
                  onClick={() => setType('Reduction')}
                  className={`flex items-center justify-center gap-2 p-2.5 rounded-lg border text-xs font-bold transition-all cursor-pointer ${
                    type === 'Reduction'
                      ? 'bg-rose-50 border-rose-500 text-rose-700 ring-1 ring-rose-500'
                      : 'bg-white border-slate-200 text-slate-500 hover:bg-slate-50'
                  }`}
                >
                  <ArrowDownCircle className="h-4 w-4 shrink-0" />
                  Stock Out (- Reduction)
                </button>
              </div>
            </div>

            {/* Live Stock Calculation Preview */}
            <div className="bg-white border border-slate-200 rounded-lg p-3 flex items-center justify-between">
              <div className="text-center px-2">
                <span className="block text-[10px] font-bold text-slate-400 uppercase">Current</span>
                <span className="text-sm font-mono font-bold text-slate-700">
                  {selectedItem ? `${formatQty(baseStock)} ${selectedUnit}` : '—'}
                </span>
              </div>
              <div className={`text-xs font-mono font-bold px-2 py-0.5 rounded ${
                type === 'Addition' ? 'bg-emerald-50 text-emerald-700' : 'bg-rose-50 text-rose-700'
              }`}>
                {status === 'Applied' ? (type === 'Addition' ? `+${parsedQty}` : `-${parsedQty}`) : 'Draft (0)'}
              </div>
              <div className="text-center px-2">
                <span className="block text-[10px] font-bold text-slate-400 uppercase">New Stock</span>
                <span className={`text-sm font-mono font-bold inline-flex items-center gap-1 ${
                  isProjectedLow ? 'text-amber-600' : 'text-emerald-700'
                }`}>
                  {selectedItem ? `${formatQty(projectedStock)} ${selectedUnit}` : '—'}
                  {isProjectedLow && <AlertTriangle className="h-3.5 w-3.5 text-amber-500" title="Below low stock threshold" />}
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* Section 3: Reason & Audit Remarks */}
        <div className="space-y-4 p-4 border border-slate-100 rounded-lg bg-slate-50/50">
          <h3 className="text-sm font-bold text-slate-700 uppercase tracking-wider border-b border-slate-200 pb-1.5">
            Reason &amp; Audit Notes
          </h3>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold text-slate-500 uppercase mb-1">Reason *</label>
              <select
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                className="w-full p-2.5 bg-white border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-1 focus:ring-emerald-700"
              >
                {REASONS.map(r => (
                  <option key={r} value={r}>{r}</option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-500 uppercase mb-1">Reference Doc / Batch No</label>
              <input
                type="text"
                value={reference}
                onChange={(e) => setReference(e.target.value)}
                placeholder="e.g. PUR-0001 / AUDIT-Q2"
                className="w-full p-2.5 bg-white border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-1 focus:ring-emerald-700"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-500 uppercase mb-1">Remarks / Notes</label>
            <textarea
              rows={3}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Provide explanation or physical audit findings for this stock change..."
              className="w-full p-2.5 bg-white border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-1 focus:ring-emerald-700 resize-none"
            />
          </div>
        </div>
      </div>
    </form>
  );
}
