import React, { useState, useEffect } from 'react';
import { Save, X, Package, Tag, Layers } from 'lucide-react';

export default function ProductForm({ initialData, onSave, onCancel }) {
  const [name, setName] = useState('');
  const [sku, setSku] = useState('');
  const [hsCode, setHsCode] = useState('');
  const [category, setCategory] = useState('Textiles');
  const [unit, setUnit] = useState('PCS');
  
  const [cost, setCost] = useState(0);
  const [salePrice, setSalePrice] = useState(0);
  const [status, setStatus] = useState('Active');
  
  const [stock, setStock] = useState(0);
  const [lowStockThreshold, setLowStockThreshold] = useState(10);

  useEffect(() => {
    if (initialData) {
      setName(initialData.name || '');
      setSku(initialData.sku || '');
      setHsCode(initialData.hsCode || '');
      setCategory(initialData.category || 'Textiles');
      setUnit(initialData.unit || 'PCS');
      
      setCost(initialData.cost || 0);
      setSalePrice(initialData.salePrice || 0);
      setStatus(initialData.status || 'Active');
      
      setStock(initialData.stock || 0);
      setLowStockThreshold(initialData.lowStockThreshold || 10);
    } else {
      // Auto generate SKU code
      setSku(`SKU-${Math.floor(1000 + Math.random() * 9000)}`);
    }
  }, [initialData]);

  const handleSubmit = (e) => {
    e.preventDefault();

    if (!name) { alert('Product Name is required.'); return; }
    if (!sku) { alert('SKU Code is required.'); return; }
    if (!hsCode) { alert('HS Code is required.'); return; }

    const formData = {
      name,
      sku,
      hsCode,
      category,
      unit,
      cost: parseFloat(cost) || 0,
      salePrice: parseFloat(salePrice) || 0,
      status,
      stock: parseInt(stock) || 0,
      lowStockThreshold: parseInt(lowStockThreshold) || 10
    };

    onSave(formData);
  };

  return (
    <form onSubmit={handleSubmit} className="bg-white border border-slate-200 rounded-xl shadow-xs overflow-hidden max-w-5xl mx-auto animate-fade-in pb-8">
      {/* Form Header */}
      <div className="bg-slate-50 border-b border-slate-200 px-6 py-4 flex items-center justify-between">
        <div className="flex items-center gap-2.5">
          <div className="h-9 w-9 bg-emerald-50 text-emerald-700 rounded-lg flex items-center justify-center">
            <Package className="h-5 w-5" />
          </div>
          <div>
            <h2 className="text-base font-bold text-slate-800">
              {initialData ? 'Edit Product Catalog Item' : 'Add New Catalog Product'}
            </h2>
            <p className="text-xs text-slate-400">Establish product taxonomy, tax categorization, and standard pricing</p>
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
            <Save className="h-3.5 w-3.5" /> Save Product
          </button>
        </div>
      </div>

      <div className="p-6 space-y-6">
        
        {/* Section 1: General Info & Categorization */}
        <div className="space-y-4 p-4 border border-slate-100 rounded-lg bg-slate-50/50">
          <h3 className="text-sm font-bold text-slate-700 uppercase tracking-wider border-b border-slate-200 pb-1.5">Product Identity &amp; Classification</h3>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="md:col-span-2">
              <label className="block text-xs font-bold text-slate-500 uppercase mb-1">Product Name *</label>
              <input
                type="text"
                required
                placeholder="e.g. Cotton Textile Roll"
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full p-2.5 bg-white border border-slate-200 rounded-lg text-sm text-slate-700 focus:outline-none focus:ring-1 focus:ring-emerald-600 focus:border-emerald-600 transition-shadow"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-500 uppercase mb-1">SKU Code *</label>
              <input
                type="text"
                required
                value={sku}
                onChange={(e) => setSku(e.target.value)}
                className="w-full p-2.5 bg-white border border-slate-200 rounded-lg text-sm text-slate-700 focus:outline-none focus:ring-1 focus:ring-emerald-600 focus:border-emerald-600 transition-shadow font-mono font-semibold"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-500 uppercase mb-1">HS Code *</label>
              <input
                type="text"
                required
                placeholder="e.g. 5208.52"
                value={hsCode}
                onChange={(e) => setHsCode(e.target.value)}
                className="w-full p-2.5 bg-white border border-slate-200 rounded-lg text-sm text-slate-700 focus:outline-none focus:ring-1 focus:ring-emerald-600 focus:border-emerald-600 transition-shadow font-mono font-semibold"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-500 uppercase mb-1">Category</label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="w-full p-2.5 bg-white border border-slate-200 rounded-lg text-sm text-slate-700 focus:outline-none focus:ring-1 focus:ring-emerald-600 focus:border-emerald-600 transition-shadow font-semibold"
              >
                <option value="Textiles">Textiles</option>
                <option value="Metals">Metals</option>
                <option value="Food &amp; Beverage">Food &amp; Beverage</option>
                <option value="Accessories">Accessories</option>
                <option value="Hardware">Hardware</option>
                <option value="Home Decor">Home Decor</option>
                <option value="Others">Others</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-500 uppercase mb-1">Unit of Measure (UOM)</label>
              <select
                value={unit}
                onChange={(e) => setUnit(e.target.value)}
                className="w-full p-2.5 bg-white border border-slate-200 rounded-lg text-sm text-slate-700 focus:outline-none focus:ring-1 focus:ring-emerald-600 focus:border-emerald-600 transition-shadow font-semibold"
              >
                <option value="ROLL">ROLL</option>
                <option value="SHEET">SHEET</option>
                <option value="KG">KG</option>
                <option value="PCS">PCS</option>
                <option value="SET">SET</option>
                <option value="BOX">BOX</option>
                <option value="METERS">METERS</option>
                <option value="LITERS">LITERS</option>
              </select>
            </div>
          </div>
        </div>

        {/* Section 2: Pricing & Inventory */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          
          {/* Pricing settings */}
          <div className="space-y-4 p-4 border border-slate-100 rounded-lg bg-slate-50/50 flex flex-col justify-between">
            <h3 className="text-sm font-bold text-slate-700 uppercase tracking-wider border-b border-slate-200 pb-1.5 flex items-center gap-1">
              <Tag className="h-4 w-4 text-slate-400 shrink-0" /> Pricing Structure
            </h3>
            <div className="grid grid-cols-2 gap-4 pt-2 flex-1">
              <div>
                <label className="block text-xs font-bold text-slate-500 uppercase mb-1">Cost Price ($) *</label>
                <input
                  type="number"
                  required
                  step="0.01"
                  min="0"
                  value={cost}
                  onChange={(e) => setCost(e.target.value)}
                  className="w-full p-2.5 bg-white border border-slate-200 rounded-lg text-sm text-slate-700 focus:outline-none focus:ring-1 focus:ring-emerald-600 focus:border-emerald-600 transition-shadow font-mono font-semibold"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-500 uppercase mb-1">Sale Price ($) *</label>
                <input
                  type="number"
                  required
                  step="0.01"
                  min="0"
                  value={salePrice}
                  onChange={(e) => setSalePrice(e.target.value)}
                  className="w-full p-2.5 bg-white border border-slate-200 rounded-lg text-sm text-slate-700 focus:outline-none focus:ring-1 focus:ring-emerald-600 focus:border-emerald-600 transition-shadow font-mono font-semibold"
                />
              </div>
              <div className="col-span-2">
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
            </div>
          </div>

          {/* Stock control */}
          <div className="space-y-4 p-4 border border-slate-100 rounded-lg bg-slate-50/50 flex flex-col justify-between">
            <h3 className="text-sm font-bold text-slate-700 uppercase tracking-wider border-b border-slate-200 pb-1.5 flex items-center gap-1">
              <Layers className="h-4 w-4 text-slate-400 shrink-0" /> Inventory &amp; Thresholds
            </h3>
            <div className="grid grid-cols-2 gap-4 pt-2 flex-1">
              <div>
                <label className="block text-xs font-bold text-slate-500 uppercase mb-1">Opening Stock Quantity *</label>
                <input
                  type="number"
                  required
                  min="0"
                  value={stock}
                  onChange={(e) => setStock(e.target.value)}
                  className="w-full p-2.5 bg-white border border-slate-200 rounded-lg text-sm text-slate-700 focus:outline-none focus:ring-1 focus:ring-emerald-600 focus:border-emerald-600 transition-shadow font-mono font-semibold"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-500 uppercase mb-1">Low Stock Alert Level *</label>
                <input
                  type="number"
                  required
                  min="0"
                  value={lowStockThreshold}
                  onChange={(e) => setLowStockThreshold(e.target.value)}
                  className="w-full p-2.5 bg-white border border-slate-200 rounded-lg text-sm text-slate-700 focus:outline-none focus:ring-1 focus:ring-emerald-600 focus:border-emerald-600 transition-shadow font-mono font-semibold"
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
          Save Product
        </button>
      </div>

    </form>
  );
}
