import React, { useState, useEffect } from 'react';
import { Save, X, Layers, Scale, Tag, Warehouse, Calculator } from 'lucide-react';

const RAW_CATEGORIES = [
  'Fabric',
  'Leather',
  'Metals & Hardware',
  'Thread & Yarn',
  'Chemical & Dye',
  'Packaging',
  'Trims & Accessories',
  'Other'
];

const PURCHASE_UNITS = ['ROLL', 'BOX', 'KG', 'CONE', 'BUNDLE', 'SHEET', 'BAG', 'DRUM', 'PCS', 'LITER'];
const BASE_UNITS = ['METERS', 'CM', 'YARDS', 'GRAMS', 'KG', 'PCS', 'CONES', 'SQFT', 'ML', 'LITERS'];

export default function RawMaterialForm({ sellersList = [], initialData, onSave, onCancel }) {
  const [name, setName] = useState('');
  const [code, setCode] = useState('');
  const [category, setCategory] = useState('Fabric');
  const [defaultSupplier, setDefaultSupplier] = useState('');
  const [status, setStatus] = useState('Active');

  // Dual UOM setup
  const [purchaseUnit, setPurchaseUnit] = useState('ROLL');
  const [baseUnit, setBaseUnit] = useState('METERS');
  const [conversionFactor, setConversionFactor] = useState(100);

  // Stock & Pricing (stored in Base Unit with decimal precision)
  const [warehouseStock, setWarehouseStock] = useState(0);
  const [vendorStock, setVendorStock] = useState(0);
  const [lowStockThreshold, setLowStockThreshold] = useState(50);
  const [costPerPurchaseUnit, setCostPerPurchaseUnit] = useState(0);
  const [quickPurchaseQty, setQuickPurchaseQty] = useState('');
  const [notes, setNotes] = useState('');

  useEffect(() => {
    if (initialData) {
      setName(initialData.name || '');
      setCode(initialData.code || '');
      setCategory(initialData.category || 'Fabric');
      setDefaultSupplier(initialData.defaultSupplier || '');
      setStatus(initialData.status || 'Active');

      setPurchaseUnit(initialData.purchaseUnit || 'ROLL');
      setBaseUnit(initialData.baseUnit || 'METERS');
      setConversionFactor(initialData.conversionFactor ?? 100);

      setWarehouseStock(initialData.warehouseStock ?? 0);
      setVendorStock(initialData.vendorStock ?? 0);
      setLowStockThreshold(initialData.lowStockThreshold ?? 50);
      setCostPerPurchaseUnit(initialData.costPerPurchaseUnit ?? 0);
      setNotes(initialData.notes || '');
    } else {
      setCode(`RM-${Math.floor(1000 + Math.random() * 9000)}`);
    }
  }, [initialData]);

  const parsedFactor = Math.max(0.0001, parseFloat(conversionFactor) || 1);
  const parsedWarehouse = Math.max(0, parseFloat(warehouseStock) || 0);
  const parsedVendor = Math.max(0, parseFloat(vendorStock) || 0);
  const parsedCostPerPurchase = Math.max(0, parseFloat(costPerPurchaseUnit) || 0);
  const costPerBaseUnit = parsedCostPerPurchase / parsedFactor;
  const equivalentPurchaseUnits = parsedWarehouse / parsedFactor;

  const handleApplyQuickConvert = () => {
    const qty = parseFloat(quickPurchaseQty);
    if (isNaN(qty) || qty < 0) return;
    setWarehouseStock(Number((qty * parsedFactor).toFixed(2)));
    setQuickPurchaseQty('');
  };

  const handleSubmit = (e) => {
    e.preventDefault();

    if (!name.trim()) { alert('Raw Material Name is required.'); return; }
    if (!code.trim()) { alert('Material Code is required.'); return; }
    if ((parseFloat(conversionFactor) || 0) <= 0) {
      alert('Conversion Factor must be greater than 0.');
      return;
    }

    const formData = {
      id: initialData?.id || `rm-${Date.now()}`,
      name: name.trim(),
      code: code.trim(),
      category,
      defaultSupplier: defaultSupplier.trim(),
      status,
      purchaseUnit,
      baseUnit,
      conversionFactor: parseFloat(conversionFactor) || 1,
      warehouseStock: Number((parseFloat(warehouseStock) || 0).toFixed(2)),
      vendorStock: Number((parseFloat(vendorStock) || 0).toFixed(2)),
      lowStockThreshold: Number((parseFloat(lowStockThreshold) || 0).toFixed(2)),
      costPerPurchaseUnit: Number((parseFloat(costPerPurchaseUnit) || 0).toFixed(2)),
      costPerBaseUnit: Number(costPerBaseUnit.toFixed(4)),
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
            <Layers className="h-5 w-5" />
          </div>
          <div>
            <h2 className="text-base font-bold text-slate-800">
              {initialData ? 'Edit Raw Material' : 'Add New Raw Material'}
            </h2>
            <p className="text-xs text-slate-400">
              Define bulk purchase unit, base issue unit conversion, and warehouse stock levels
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
            <Save className="h-3.5 w-3.5" /> Save Raw Material
          </button>
        </div>
      </div>

      <div className="p-6 space-y-6">
        {/* Section 1: Identity & Classification */}
        <div className="space-y-4 p-4 border border-slate-100 rounded-lg bg-slate-50/50">
          <h3 className="text-sm font-bold text-slate-700 uppercase tracking-wider border-b border-slate-200 pb-1.5">
            Material Identity &amp; Classification
          </h3>
          <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
            <div className="md:col-span-2">
              <label className="block text-xs font-bold text-slate-500 uppercase mb-1">Material Name *</label>
              <input
                type="text"
                required
                placeholder="e.g. Cotton Fabric 60-Inch"
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full p-2.5 bg-white border border-slate-200 rounded-lg text-sm text-slate-700 focus:outline-none focus:ring-1 focus:ring-emerald-600"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-500 uppercase mb-1">Material Code *</label>
              <input
                type="text"
                required
                value={code}
                onChange={(e) => setCode(e.target.value)}
                placeholder="RM-1001"
                className="w-full p-2.5 bg-white border border-slate-200 rounded-lg text-sm font-mono font-semibold text-slate-700 focus:outline-none focus:ring-1 focus:ring-emerald-600"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-500 uppercase mb-1">Status</label>
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value)}
                className="w-full p-2.5 bg-white border border-slate-200 rounded-lg text-sm font-semibold text-slate-700 focus:outline-none focus:ring-1 focus:ring-emerald-600"
              >
                <option value="Active">Active</option>
                <option value="Inactive">Inactive</option>
              </select>
            </div>

            <div className="md:col-span-2">
              <label className="block text-xs font-bold text-slate-500 uppercase mb-1">Category</label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="w-full p-2.5 bg-white border border-slate-200 rounded-lg text-sm font-semibold text-slate-700 focus:outline-none focus:ring-1 focus:ring-emerald-600"
              >
                {RAW_CATEGORIES.map(c => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </select>
            </div>

            <div className="md:col-span-2">
              <label className="block text-xs font-bold text-slate-500 uppercase mb-1">Default Market Supplier</label>
              <input
                type="text"
                list="rm-suppliers-list"
                placeholder="e.g. Surat Textile Mills"
                value={defaultSupplier}
                onChange={(e) => setDefaultSupplier(e.target.value)}
                className="w-full p-2.5 bg-white border border-slate-200 rounded-lg text-sm text-slate-700 focus:outline-none focus:ring-1 focus:ring-emerald-600"
              />
              <datalist id="rm-suppliers-list">
                {sellersList.map((s, idx) => (
                  <option key={idx} value={s.name} />
                ))}
              </datalist>
            </div>
          </div>
        </div>

        {/* Section 2: Dual Unit of Measure (Purchase UOM -> Base Stock UOM) */}
        <div className="space-y-4 p-4 border border-slate-100 rounded-lg bg-slate-50/50">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 border-b border-slate-200 pb-1.5">
            <h3 className="text-sm font-bold text-slate-700 uppercase tracking-wider flex items-center gap-1.5">
              <Scale className="h-4 w-4 text-slate-400" /> Dual Unit Conversion (Buy Bulk → Issue Small)
            </h3>
            <span className="inline-flex items-center px-2.5 py-1 rounded-md text-xs font-mono font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
              1 {purchaseUnit} = {conversionFactor || 0} {baseUnit}
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-bold text-slate-500 uppercase mb-1">Purchase Unit (Buy From Market)</label>
              <select
                value={purchaseUnit}
                onChange={(e) => setPurchaseUnit(e.target.value)}
                className="w-full p-2.5 bg-white border border-slate-200 rounded-lg text-sm font-semibold text-slate-700 focus:outline-none focus:ring-1 focus:ring-emerald-600"
              >
                {PURCHASE_UNITS.map(u => (
                  <option key={u} value={u}>{u}</option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-500 uppercase mb-1">Base / Issue Unit (To Vendors)</label>
              <select
                value={baseUnit}
                onChange={(e) => setBaseUnit(e.target.value)}
                className="w-full p-2.5 bg-white border border-slate-200 rounded-lg text-sm font-semibold text-slate-700 focus:outline-none focus:ring-1 focus:ring-emerald-600"
              >
                {BASE_UNITS.map(u => (
                  <option key={u} value={u}>{u}</option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-500 uppercase mb-1">
                {baseUnit} per 1 {purchaseUnit} *
              </label>
              <input
                type="number"
                required
                step="any"
                min="0.0001"
                value={conversionFactor}
                onChange={(e) => setConversionFactor(e.target.value)}
                placeholder="e.g. 100"
                className="w-full p-2.5 bg-white border border-slate-200 rounded-lg text-sm font-mono font-bold text-slate-700 focus:outline-none focus:ring-1 focus:ring-emerald-600"
              />
            </div>
          </div>

          <p className="text-[11px] text-slate-500">
            Stock is stored internally in <strong>{baseUnit}</strong> with decimal precision so partial issues to multiple vendors stay 100% accurate.
          </p>
        </div>

        {/* Section 3: Pricing & Warehouse Stock */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {/* Pricing Card */}
          <div className="space-y-4 p-4 border border-slate-100 rounded-lg bg-slate-50/50">
            <h3 className="text-sm font-bold text-slate-700 uppercase tracking-wider border-b border-slate-200 pb-1.5 flex items-center gap-1.5">
              <Tag className="h-4 w-4 text-slate-400" /> Cost Structure
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-bold text-slate-500 uppercase mb-1">
                  Cost per {purchaseUnit} (₹)
                </label>
                <input
                  type="number"
                  step="0.01"
                  min="0"
                  value={costPerPurchaseUnit}
                  onChange={(e) => setCostPerPurchaseUnit(e.target.value)}
                  className="w-full p-2.5 bg-white border border-slate-200 rounded-lg text-sm font-mono font-bold text-slate-700 focus:outline-none focus:ring-1 focus:ring-emerald-600"
                />
              </div>

              <div className="bg-white border border-slate-200 rounded-lg p-2.5 flex flex-col justify-center">
                <span className="text-[10px] font-bold text-slate-400 uppercase">Cost per {baseUnit}</span>
                <span className="text-base font-mono font-bold text-emerald-700">
                  ₹{costPerBaseUnit.toFixed(4)}
                </span>
              </div>
            </div>

            <div className="bg-white border border-slate-200 rounded-lg p-3 flex items-center justify-between text-xs">
              <span className="font-semibold text-slate-500">Total Warehouse Stock Value:</span>
              <span className="font-mono font-bold text-slate-800 text-sm">
                ₹{(parsedWarehouse * costPerBaseUnit).toFixed(2)}
              </span>
            </div>
          </div>

          {/* Stock Control Card */}
          <div className="space-y-4 p-4 border border-slate-100 rounded-lg bg-slate-50/50">
            <h3 className="text-sm font-bold text-slate-700 uppercase tracking-wider border-b border-slate-200 pb-1.5 flex items-center gap-1.5">
              <Warehouse className="h-4 w-4 text-slate-400" /> Inventory Balances ({baseUnit})
            </h3>

            {/* Quick converter helper */}
            <div className="flex items-center gap-2 bg-white border border-slate-200 rounded-lg p-2">
              <Calculator className="h-4 w-4 text-emerald-600 shrink-0 ml-1" />
              <input
                type="number"
                step="any"
                min="0"
                placeholder={`Qty in ${purchaseUnit}s (e.g. 10)`}
                value={quickPurchaseQty}
                onChange={(e) => setQuickPurchaseQty(e.target.value)}
                className="flex-1 text-xs p-1.5 bg-slate-50 border border-slate-200 rounded focus:outline-none focus:ring-1 focus:ring-emerald-600 font-mono"
              />
              <button
                type="button"
                onClick={handleApplyQuickConvert}
                className="px-2.5 py-1.5 bg-emerald-50 hover:bg-emerald-100 text-emerald-700 font-bold text-[11px] rounded transition-colors cursor-pointer shrink-0"
              >
                Convert to {baseUnit}
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="block text-[10px] font-bold text-slate-500 uppercase mb-1">
                  Warehouse Stock ({baseUnit})
                </label>
                <input
                  type="number"
                  step="0.01"
                  min="0"
                  value={warehouseStock}
                  onChange={(e) => setWarehouseStock(e.target.value)}
                  className="w-full p-2 bg-white border border-slate-200 rounded-lg text-sm font-mono font-bold text-slate-700 focus:outline-none focus:ring-1 focus:ring-emerald-600"
                />
                <span className="block text-[10px] text-slate-400 mt-0.5 font-mono">
                  ≈ {equivalentPurchaseUnits.toFixed(2)} {purchaseUnit}
                </span>
              </div>

              <div>
                <label className="block text-[10px] font-bold text-slate-500 uppercase mb-1">
                  With Vendors ({baseUnit})
                </label>
                <input
                  type="number"
                  step="0.01"
                  min="0"
                  value={vendorStock}
                  onChange={(e) => setVendorStock(e.target.value)}
                  className="w-full p-2 bg-white border border-slate-200 rounded-lg text-sm font-mono font-bold text-amber-700 focus:outline-none focus:ring-1 focus:ring-emerald-600"
                />
                <span className="block text-[10px] text-slate-400 mt-0.5 font-mono">
                  Total Owned: {(parsedWarehouse + parsedVendor).toFixed(2)}
                </span>
              </div>

              <div>
                <label className="block text-[10px] font-bold text-slate-500 uppercase mb-1">
                  Reorder Alert ({baseUnit})
                </label>
                <input
                  type="number"
                  step="0.01"
                  min="0"
                  value={lowStockThreshold}
                  onChange={(e) => setLowStockThreshold(e.target.value)}
                  className="w-full p-2 bg-white border border-slate-200 rounded-lg text-sm font-mono font-bold text-slate-700 focus:outline-none focus:ring-1 focus:ring-emerald-600"
                />
              </div>
            </div>
          </div>
        </div>

        {/* Section 4: Notes */}
        <div className="space-y-2 p-4 border border-slate-100 rounded-lg bg-slate-50/50">
          <label className="block text-xs font-bold text-slate-500 uppercase">Material Specifications / Remarks</label>
          <textarea
            rows={2}
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="e.g. 240 GSM combed cotton, 60-inch width, natural off-white dye lot..."
            className="w-full p-2.5 bg-white border border-slate-200 rounded-lg text-sm text-slate-700 focus:outline-none focus:ring-1 focus:ring-emerald-600 resize-none"
          />
        </div>
      </div>
    </form>
  );
}
