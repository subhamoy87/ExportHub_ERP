import React, { useState, useEffect } from 'react';
import { Save, X, Plus, Trash2, Upload, AlertCircle, ShoppingBag, Calendar, Paperclip, FileText, Layers, PackageCheck } from 'lucide-react';
import { compressImageFile } from '../utils/imageCompressor';

export default function PurchaseForm({
  sellersList = [],
  productsList = [],
  rawMaterialsList = [],
  initialData,
  onSave,
  onCancel
}) {
  const [purchaseCode, setPurchaseCode] = useState('');
  const [date, setDate] = useState('');
  const [supplier, setSupplier] = useState('');
  const [category, setCategory] = useState('Raw Materials');
  const [paymentMode, setPaymentMode] = useState('Bank');
  const [status, setStatus] = useState('Paid');
  const [stockStatus, setStockStatus] = useState('Received'); // 'Received' | 'Pending'
  const [remarks, setRemarks] = useState('');
  
  // Dynamic list of items
  const [items, setItems] = useState([{
    name: '',
    rawMaterialCode: '',
    productSku: '',
    purchaseUnit: 'PCS',
    baseUnit: 'PCS',
    conversionFactor: 1,
    qty: 1,
    baseQty: 1,
    price: 0
  }]);
  
  // File uploader state
  const [billAttachment, setBillAttachment] = useState(null); // { name, type, size, data }
  const [isDragOver, setIsDragOver] = useState(false);

  useEffect(() => {
    if (initialData) {
      setPurchaseCode(initialData.purchaseCode || '');
      setDate(initialData.date || '');
      setSupplier(initialData.supplier || '');
      setCategory(initialData.category || 'Inventory');
      setPaymentMode(initialData.paymentMode || 'Bank');
      setStatus(initialData.status || 'Paid');
      // Legacy seed records without stockStatus default to 'Pending' so editing notes does not alter opening balances
      setStockStatus(initialData.stockStatus || 'Pending');
      setRemarks(initialData.remarks || '');
      setItems(initialData.items && initialData.items.length > 0 
        ? initialData.items.map(it => ({
            name: it.name || '',
            rawMaterialCode: it.rawMaterialCode || '',
            productSku: it.productSku || '',
            purchaseUnit: it.purchaseUnit || 'PCS',
            baseUnit: it.baseUnit || it.purchaseUnit || 'PCS',
            conversionFactor: it.conversionFactor || 1,
            qty: it.qty ?? 1,
            baseQty: it.baseQty ?? (Number(it.qty || 0) * Number(it.conversionFactor || 1)),
            price: it.price ?? 0
          }))
        : [{ name: '', rawMaterialCode: '', productSku: '', purchaseUnit: 'PCS', baseUnit: 'PCS', conversionFactor: 1, qty: 1, baseQty: 1, price: 0 }]
      );
      setBillAttachment(initialData.billAttachment || null);
    } else {
      // Auto generate Purchase code
      setPurchaseCode(`PUR-${Math.floor(1000 + Math.random() * 9000)}`);
      setDate(new Date().toISOString().split('T')[0]);
      setCategory('Raw Materials');
      setStockStatus('Received');
    }
  }, [initialData]);

  // Add a new item row
  const addItemRow = () => {
    setItems([...items, {
      name: '',
      rawMaterialCode: '',
      productSku: '',
      purchaseUnit: category === 'Raw Materials' ? 'ROLL' : 'PCS',
      baseUnit: category === 'Raw Materials' ? 'METERS' : 'PCS',
      conversionFactor: 1,
      qty: 1,
      baseQty: 1,
      price: 0
    }]);
  };

  // Remove an item row
  const removeItemRow = (index) => {
    if (items.length === 1) {
      alert('A purchase must have at least one item.');
      return;
    }
    const newItems = items.filter((_, i) => i !== index);
    setItems(newItems);
  };

  // Handle item change (supports decimal purchase qty & editable actual baseQty)
  const handleItemChange = (index, field, value) => {
    const newItems = [...items];
    const current = { ...newItems[index] };

    if (field === 'qty') {
      const parsedQty = Math.max(0, parseFloat(value) || 0);
      current.qty = parsedQty;
      const factor = Math.max(0.0001, Number(current.conversionFactor) || 1);
      current.baseQty = Number((parsedQty * factor).toFixed(2));
    } else if (field === 'baseQty') {
      current.baseQty = Math.max(0, parseFloat(value) || 0);
    } else if (field === 'price') {
      current.price = Math.max(0, parseFloat(value) || 0);
    } else {
      current[field] = value;
    }

    newItems[index] = current;
    setItems(newItems);
  };

  // Select linked Raw Material or Finished Product (keeps inventories strictly separate)
  const handleCatalogSelect = (index, selectedKey) => {
    const newItems = [...items];
    const current = { ...newItems[index] };

    if (!selectedKey) {
      current.rawMaterialCode = '';
      current.productSku = '';
      current.purchaseUnit = 'PCS';
      current.baseUnit = 'PCS';
      current.conversionFactor = 1;
      current.baseQty = current.qty;
      newItems[index] = current;
      setItems(newItems);
      return;
    }

    const rawMat = rawMaterialsList.find(m => m.code === selectedKey);
    if (rawMat) {
      const factor = Math.max(0.0001, Number(rawMat.conversionFactor) || 1);
      const qtyVal = Number(current.qty) || 1;
      current.rawMaterialCode = rawMat.code;
      current.productSku = '';
      current.name = rawMat.name;
      current.purchaseUnit = rawMat.purchaseUnit || 'ROLL';
      current.baseUnit = rawMat.baseUnit || 'METERS';
      current.conversionFactor = factor;
      current.price = Number(rawMat.costPerPurchaseUnit) || 0;
      current.baseQty = Number((qtyVal * factor).toFixed(2));
      newItems[index] = current;
      setItems(newItems);
      return;
    }

    const finishedProd = productsList.find(p => p.sku === selectedKey);
    if (finishedProd) {
      const qtyVal = Math.max(1, parseInt(current.qty, 10) || 1);
      current.productSku = finishedProd.sku;
      current.rawMaterialCode = '';
      current.name = finishedProd.name;
      current.purchaseUnit = finishedProd.unit || 'PCS';
      current.baseUnit = finishedProd.unit || 'PCS';
      current.conversionFactor = 1;
      current.qty = qtyVal;
      current.baseQty = qtyVal;
      current.price = Number(finishedProd.cost) || 0;
      newItems[index] = current;
      setItems(newItems);
    }
  };

  // File Upload Helper (converts to base64 Data URL with automatic image compression)
  const processFile = async (file) => {
    if (!file) return;

    if (file.type && file.type.startsWith('image/')) {
      try {
        const compressed = await compressImageFile(file, { maxWidth: 1000, maxHeight: 1000, quality: 0.75 });
        setBillAttachment({
          name: file.name,
          type: file.type,
          size: Math.round((compressed.length * 3) / 4),
          data: compressed
        });
        return;
      } catch (err) {
        console.warn('Bill attachment image compression failed, falling back:', err);
      }
    }

    // Check size limit: 2MB (2,097,152 bytes) for non-image files
    if (file.size > 2 * 1024 * 1024) {
      alert('Reference bill file size exceeds 2MB limit. Please upload a smaller file.');
      return;
    }

    const reader = new FileReader();
    reader.onload = (e) => {
      setBillAttachment({
        name: file.name,
        type: file.type,
        size: file.size,
        data: e.target.result // Base64 Data URL
      });
    };
    reader.readAsDataURL(file);
  };

  const handleFileChange = (e) => {
    const file = e.target.files[0];
    processFile(file);
  };

  const handleDragOver = (e) => {
    e.preventDefault();
    setIsDragOver(true);
  };

  const handleDragLeave = () => {
    setIsDragOver(false);
  };

  const handleDrop = (e) => {
    e.preventDefault();
    setIsDragOver(false);
    const file = e.dataTransfer.files[0];
    processFile(file);
  };

  const removeAttachment = () => {
    setBillAttachment(null);
  };

  // Format File Size Helper
  const formatFileSize = (bytes) => {
    if (bytes === 0) return '0 Bytes';
    const k = 1024;
    const sizes = ['Bytes', 'KB', 'MB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
  };

  // Grand Total Calculation
  const grandTotal = items.reduce((sum, item) => sum + (item.qty * item.price), 0);

  const handleSubmit = (e) => {
    e.preventDefault();

    if (!supplier) {
      alert('Supplier is required.');
      return;
    }
    if (!purchaseCode) {
      alert('Purchase Code is required.');
      return;
    }
    if (!date) {
      alert('Date is required.');
      return;
    }

    // Verify items
    const invalidItems = items.some(item => !item.name.trim() || item.qty <= 0 || item.price <= 0);
    if (invalidItems) {
      alert('All items must have a name, quantity greater than 0, and cost greater than 0.');
      return;
    }

    const formData = {
      purchaseCode,
      date,
      supplier,
      category,
      paymentMode,
      status,
      stockStatus,
      remarks,
      items,
      amount: grandTotal,
      billAttachment
    };

    onSave(formData);
  };

  return (
    <form onSubmit={handleSubmit} className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl shadow-xs overflow-hidden max-w-5xl mx-auto animate-fade-in pb-8">
      {/* Form Header */}
      <div className="bg-slate-50 dark:bg-slate-900/60 border-b border-slate-200 dark:border-slate-800 px-6 py-4 flex items-center justify-between">
        <div className="flex items-center gap-2.5">
          <div className="h-9 w-9 bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-450 rounded-lg flex items-center justify-center">
            <ShoppingBag className="h-5 w-5" />
          </div>
          <div>
            <h2 className="text-base font-bold text-slate-800 dark:text-slate-100">
              {initialData ? 'Edit Purchase Record' : 'Record New Purchase'}
            </h2>
            <p className="text-xs text-slate-400 dark:text-slate-500">Record inventory intake, itemized purchase logs, and upload reference bills</p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onCancel}
            className="px-3.5 py-2 text-xs font-semibold text-slate-500 hover:text-slate-700 dark:hover:text-slate-350 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg transition-colors flex items-center gap-1.5 cursor-pointer"
          >
            <X className="h-3.5 w-3.5" /> Cancel
          </button>
          <button
            type="submit"
            className="px-3.5 py-2 text-xs font-semibold text-white bg-emerald-700 hover:bg-emerald-800 dark:bg-emerald-600 dark:hover:bg-emerald-700 rounded-lg shadow-2xs transition-colors flex items-center gap-1.5 cursor-pointer"
          >
            <Save className="h-3.5 w-3.5" /> Save Purchase
          </button>
        </div>
      </div>

      <div className="p-6 space-y-6">
        
        {/* Section 1: General Info */}
        <div className="space-y-4 p-4 border border-slate-100 dark:border-slate-800 rounded-lg bg-slate-50/50 dark:bg-slate-900/30">
          <h3 className="text-sm font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider border-b border-slate-200 dark:border-slate-800 pb-1.5">General Information</h3>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-bold text-slate-500 dark:text-slate-400 uppercase mb-1">Purchase Code *</label>
              <input
                type="text"
                required
                value={purchaseCode}
                onChange={(e) => setPurchaseCode(e.target.value)}
                className="w-full p-2.5 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-sm text-slate-700 dark:text-slate-200 focus:outline-none focus:ring-1 focus:ring-emerald-600 focus:border-emerald-600 transition-shadow font-mono font-semibold"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-500 dark:text-slate-400 uppercase mb-1">Supplier / Vendor Name *</label>
              <div className="relative">
                <input
                  type="text"
                  required
                  placeholder="Type or select supplier..."
                  list="sellers-datalist"
                  value={supplier}
                  onChange={(e) => setSupplier(e.target.value)}
                  className="w-full p-2.5 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-sm text-slate-700 dark:text-slate-200 focus:outline-none focus:ring-1 focus:ring-emerald-600 focus:border-emerald-600 transition-shadow font-medium"
                />
                <datalist id="sellers-datalist">
                  {sellersList.map((s, idx) => (
                    <option key={idx} value={s.name} />
                  ))}
                </datalist>
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-500 dark:text-slate-400 uppercase mb-1">Purchase Date *</label>
              <div className="relative">
                <Calendar className="absolute left-2.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400 pointer-events-none" />
                <input
                  type="date"
                  required
                  value={date}
                  onChange={(e) => setDate(e.target.value)}
                  className="w-full pl-9 pr-2.5 py-2.5 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-sm text-slate-700 dark:text-slate-200 focus:outline-none focus:ring-1 focus:ring-emerald-600 focus:border-emerald-600 transition-shadow font-semibold font-mono"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-500 dark:text-slate-400 uppercase mb-1">Category</label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="w-full p-2.5 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-sm text-slate-700 dark:text-slate-200 focus:outline-none focus:ring-1 focus:ring-emerald-600 focus:border-emerald-600 transition-shadow font-semibold"
              >
                <option value="Inventory">Inventory</option>
                <option value="Raw Materials">Raw Materials</option>
                <option value="Equipment">Equipment</option>
                <option value="Software">Software</option>
                <option value="Services">Services</option>
                <option value="Office Supplies">Office Supplies</option>
                <option value="Packaging Materials">Packaging Materials</option>
                <option value="Others">Others</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-500 dark:text-slate-400 uppercase mb-1">Payment Mode</label>
              <select
                value={paymentMode}
                onChange={(e) => setPaymentMode(e.target.value)}
                className="w-full p-2.5 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-sm text-slate-700 dark:text-slate-200 focus:outline-none focus:ring-1 focus:ring-emerald-600 focus:border-emerald-600 transition-shadow font-semibold"
              >
                <option value="Bank">Bank Transfer</option>
                <option value="Card">Credit/Debit Card</option>
                <option value="Cash">Cash</option>
                <option value="Credit">Supplier Credit</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-500 dark:text-slate-400 uppercase mb-1">Payment Status</label>
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value)}
                className="w-full p-2.5 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-sm text-slate-700 dark:text-slate-200 focus:outline-none focus:ring-1 focus:ring-emerald-600 focus:border-emerald-600 transition-shadow font-semibold"
              >
                <option value="Paid">Paid</option>
                <option value="Pending">Pending</option>
                <option value="Partially Paid">Partially Paid</option>
              </select>
            </div>

            <div className="md:col-span-3">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-3 bg-white dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 rounded-lg">
                <div className="flex items-center gap-2.5">
                  <PackageCheck className={`h-5 w-5 shrink-0 ${stockStatus === 'Received' ? 'text-emerald-600' : 'text-amber-500'}`} />
                  <div>
                    <span className="block text-xs font-bold text-slate-700 dark:text-slate-200 uppercase">Inventory Stock Intake</span>
                    <span className="block text-[11px] text-slate-500 dark:text-slate-400">
                      {stockStatus === 'Received'
                        ? 'Saving this purchase will automatically credit converted base units (e.g. Meters) into Warehouse Stock.'
                        : 'Stock will not be modified until delivery is marked Received.'}
                    </span>
                  </div>
                </div>
                <select
                  value={stockStatus}
                  onChange={(e) => setStockStatus(e.target.value)}
                  className={`p-2 rounded-lg text-xs font-bold border focus:outline-none focus:ring-1 focus:ring-emerald-600 shrink-0 ${
                    stockStatus === 'Received'
                      ? 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/30 dark:text-emerald-400 dark:border-emerald-800'
                      : 'bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-950/30 dark:text-amber-400 dark:border-amber-800'
                  }`}
                >
                  <option value="Received">Received (Credit Stock)</option>
                  <option value="Pending">Pending Delivery (No Stock Change)</option>
                </select>
              </div>
            </div>
          </div>
        </div>

        {/* Section 2: Purchase Line Items */}
        <div className="space-y-4 p-4 border border-slate-100 dark:border-slate-800 rounded-lg bg-slate-50/50 dark:bg-slate-900/30">
          <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 pb-1.5">
            <div>
              <h3 className="text-sm font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider flex items-center gap-1.5">
                <Layers className="h-4 w-4 text-emerald-600" /> Purchase Items &amp; Dual-UOM Conversion
              </h3>
              <p className="text-[11px] text-slate-400 mt-0.5">
                Buy in bulk units (e.g. Rolls) and auto-convert to Base Stock units (e.g. Meters). Edit credited stock if roll lengths vary.
              </p>
            </div>
            <button
              type="button"
              onClick={addItemRow}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-emerald-50 dark:bg-emerald-950/40 hover:bg-emerald-100 dark:hover:bg-emerald-900/40 text-emerald-700 dark:text-emerald-450 font-bold text-xs rounded-lg transition-colors cursor-pointer shrink-0"
            >
              <Plus className="h-3.5 w-3.5" /> Add Item Row
            </button>
          </div>

          <div className="space-y-2.5">
            {items.map((item, idx) => {
              const selectedKey = item.rawMaterialCode || item.productSku || '';
              const isRawLinked = Boolean(item.rawMaterialCode);
              const isProdLinked = Boolean(item.productSku);

              return (
                <div key={idx} className="grid grid-cols-1 md:grid-cols-12 gap-3 items-end bg-white dark:bg-slate-900 p-3 rounded-lg border border-slate-150 dark:border-slate-800/80 shadow-3xs">
                  {/* Link Raw Material / Product or Type Description */}
                  <div className="md:col-span-4 space-y-1.5">
                    <label className="block text-[10px] font-bold text-slate-400 uppercase">
                      Link Material / Product *
                    </label>
                    <select
                      value={selectedKey}
                      onChange={(e) => handleCatalogSelect(idx, e.target.value)}
                      className="w-full p-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-md text-xs text-slate-750 dark:text-slate-200 focus:outline-none focus:ring-1 focus:ring-emerald-600 font-semibold"
                    >
                      <option value="">-- Custom / Non-Stock Item --</option>
                      {rawMaterialsList.length > 0 && (
                        <optgroup label="Raw Materials (Auto-Credits Raw Stock)">
                          {rawMaterialsList.map(m => (
                            <option key={m.code} value={m.code}>
                              {m.name} ({m.code}) · 1 {m.purchaseUnit} = {m.conversionFactor} {m.baseUnit}
                            </option>
                          ))}
                        </optgroup>
                      )}
                      {category === 'Inventory' && productsList.length > 0 && (
                        <optgroup label="Finished Products (Auto-Credits Ready Stock)">
                          {productsList.map(p => (
                            <option key={p.sku} value={p.sku}>
                              {p.name} ({p.sku}) · {p.unit || 'PCS'}
                            </option>
                          ))}
                        </optgroup>
                      )}
                    </select>
                    {!isRawLinked && !isProdLinked && (
                      <input
                        type="text"
                        required
                        placeholder="Enter custom item description..."
                        value={item.name}
                        onChange={(e) => handleItemChange(idx, 'name', e.target.value)}
                        className="w-full p-2 bg-white dark:bg-slate-855 border border-slate-200 dark:border-slate-700 rounded-md text-xs text-slate-750 dark:text-slate-200 focus:outline-none focus:ring-1 focus:ring-emerald-600"
                      />
                    )}
                  </div>

                  {/* Purchase Qty */}
                  <div className="md:col-span-2">
                    <label className="block text-[10px] font-bold text-slate-400 uppercase mb-1">
                      Buy Qty ({item.purchaseUnit || 'PCS'}) *
                    </label>
                    <input
                      type="number"
                      required
                      step={isRawLinked ? 'any' : '1'}
                      min="0.01"
                      value={item.qty}
                      onChange={(e) => handleItemChange(idx, 'qty', e.target.value)}
                      className="w-full p-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-md text-xs text-slate-750 dark:text-slate-200 focus:outline-none focus:ring-1 focus:ring-emerald-600 font-mono font-semibold"
                    />
                  </div>

                  {/* Converted Base Stock Qty */}
                  <div className="md:col-span-2">
                    <label className="block text-[10px] font-bold text-slate-400 uppercase mb-1">
                      Stock In ({item.baseUnit || 'PCS'})
                    </label>
                    <input
                      type="number"
                      step={isRawLinked ? '0.01' : '1'}
                      min="0"
                      disabled={!isRawLinked && !isProdLinked}
                      value={isRawLinked || isProdLinked ? item.baseQty : item.qty}
                      onChange={(e) => handleItemChange(idx, 'baseQty', e.target.value)}
                      title="Actual quantity to credit into warehouse stock (editable for variable roll lengths)"
                      className={`w-full p-2 border rounded-md text-xs font-mono font-bold focus:outline-none focus:ring-1 focus:ring-emerald-600 ${
                        isRawLinked || isProdLinked
                          ? 'bg-emerald-50/40 dark:bg-emerald-950/20 border-emerald-200 dark:border-emerald-800 text-emerald-700 dark:text-emerald-400'
                          : 'bg-slate-100 dark:bg-slate-800/50 border-slate-200 dark:border-slate-700 text-slate-400 cursor-not-allowed'
                      }`}
                    />
                  </div>

                  {/* Price */}
                  <div className="md:col-span-2">
                    <label className="block text-[10px] font-bold text-slate-400 uppercase mb-1">
                      Cost / {item.purchaseUnit || 'Unit'} (₹) *
                    </label>
                    <input
                      type="number"
                      required
                      step="0.01"
                      min="0"
                      value={item.price}
                      onChange={(e) => handleItemChange(idx, 'price', e.target.value)}
                      className="w-full p-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-md text-xs text-slate-750 dark:text-slate-200 focus:outline-none focus:ring-1 focus:ring-emerald-600 font-mono font-semibold"
                    />
                  </div>

                  {/* Calculated Line Total */}
                  <div className="md:col-span-1 flex flex-col justify-end">
                    <label className="block text-[10px] font-bold text-slate-400 uppercase mb-1">Total</label>
                    <span className="p-2 font-mono font-bold text-slate-750 dark:text-slate-350 text-xs text-right bg-slate-100/50 dark:bg-slate-800 rounded-md block border border-transparent truncate">
                      ₹{(item.qty * item.price).toFixed(2)}
                    </span>
                  </div>

                  {/* Remove button */}
                  <div className="md:col-span-1 flex justify-center pb-1">
                    <button
                      type="button"
                      onClick={() => removeItemRow(idx)}
                      className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/20 rounded transition-colors cursor-pointer"
                      title="Remove item"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Subtotal Display */}
          <div className="flex justify-end pt-2">
            <div className="w-full md:w-64 bg-slate-100 dark:bg-slate-850 p-4 rounded-xl border border-slate-200 dark:border-slate-800 flex justify-between items-center">
              <span className="text-xs font-bold text-slate-500 dark:text-slate-400 uppercase">Grand Total (INR):</span>
              <span className="text-lg font-bold font-mono text-emerald-700 dark:text-emerald-450">₹{grandTotal.toFixed(2)}</span>
            </div>
          </div>
        </div>

        {/* Section 3: File Attachment & Remarks */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {/* Remarks */}
          <div className="space-y-4 p-4 border border-slate-100 dark:border-slate-800 rounded-lg bg-slate-50/50 dark:bg-slate-900/30 flex flex-col justify-between">
            <div>
              <h3 className="text-sm font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider border-b border-slate-200 dark:border-slate-800 pb-1.5">Purchase Remarks / Notes</h3>
              <div className="mt-3">
                <label className="block text-xs font-bold text-slate-500 dark:text-slate-400 uppercase mb-1">Remarks &amp; Notes</label>
                <textarea
                  rows={4}
                  placeholder="Record internal purchase notes or supply conditions..."
                  value={remarks}
                  onChange={(e) => setRemarks(e.target.value)}
                  className="w-full p-2.5 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-sm text-slate-700 dark:text-slate-250 focus:outline-none focus:ring-1 focus:ring-emerald-600 focus:border-emerald-600 transition-shadow resize-none"
                />
              </div>
            </div>
          </div>

          {/* Reference Bill Uploader */}
          <div className="space-y-4 p-4 border border-slate-100 dark:border-slate-800 rounded-lg bg-slate-50/50 dark:bg-slate-900/30 flex flex-col justify-between">
            <div>
              <h3 className="text-sm font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider border-b border-slate-200 dark:border-slate-800 pb-1.5 flex items-center gap-1.5">
                <Paperclip className="h-4 w-4 text-emerald-650" /> Reference Bill Upload
              </h3>
              
              {!billAttachment ? (
                // Upload Zone
                <div
                  onDragOver={handleDragOver}
                  onDragLeave={handleDragLeave}
                  onDrop={handleDrop}
                  className={`mt-4 border-2 border-dashed rounded-xl p-6 text-center cursor-pointer transition-all ${
                    isDragOver
                      ? 'border-emerald-500 bg-emerald-50/40 dark:bg-emerald-950/20'
                      : 'border-slate-300 hover:border-emerald-500 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800/40'
                  }`}
                >
                  <input
                    type="file"
                    id="purchase-bill-upload"
                    className="hidden"
                    accept="image/*,application/pdf"
                    onChange={handleFileChange}
                  />
                  <label htmlFor="purchase-bill-upload" className="cursor-pointer flex flex-col items-center gap-2">
                    <Upload className="h-8 w-8 text-slate-400 dark:text-slate-500 animate-bounce" />
                    <span className="text-xs font-bold text-slate-700 dark:text-slate-300 font-sans">Drag &amp; Drop bill file here or <span className="text-emerald-700 dark:text-emerald-450 hover:underline">browse</span></span>
                    <span className="text-[10px] text-slate-400 dark:text-slate-500 font-semibold uppercase tracking-wider">Supports PDF &amp; Images (Max size: 2MB)</span>
                  </label>
                </div>
              ) : (
                // Attachment Preview Card
                <div className="mt-4 flex flex-col space-y-3">
                  <div className="flex items-center gap-3 p-3 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl shadow-3xs">
                    {billAttachment.type.startsWith('image/') ? (
                      <div className="h-12 w-12 rounded-lg border border-slate-100 dark:border-slate-800 overflow-hidden shrink-0 bg-slate-50 flex items-center justify-center">
                        <img 
                          src={billAttachment.data} 
                          alt="Uploaded Bill Thumbnail" 
                          className="h-full w-full object-cover"
                        />
                      </div>
                    ) : (
                      <div className="h-12 w-12 rounded-lg border border-slate-100 dark:border-slate-800 shrink-0 bg-rose-50 dark:bg-rose-950/20 text-rose-600 dark:text-rose-400 flex items-center justify-center">
                        <FileText className="h-6 w-6" />
                      </div>
                    )}

                    <div className="flex-1 min-w-0 font-sans">
                      <p className="text-xs font-bold text-slate-800 dark:text-slate-200 truncate leading-snug">{billAttachment.name}</p>
                      <div className="flex items-center gap-2 mt-1">
                        <span className="text-[9px] bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400 px-1.5 py-0.5 rounded font-mono font-semibold uppercase">{billAttachment.type.split('/')[1] || 'FILE'}</span>
                        <span className="text-[10px] text-slate-400 font-semibold">{formatFileSize(billAttachment.size)}</span>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={removeAttachment}
                      className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/20 rounded transition-colors cursor-pointer shrink-0"
                      title="Delete bill attachment"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>

                  {/* Actions for uploaded file */}
                  <div className="flex items-center gap-2">
                    <a
                      href={billAttachment.data}
                      download={billAttachment.name}
                      className="inline-flex items-center justify-center gap-1.5 px-3 py-1.5 bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-350 text-[10px] font-bold uppercase rounded-lg border border-slate-200 dark:border-slate-700 transition-colors w-1/2 cursor-pointer text-center"
                    >
                      Download Bill
                    </a>
                    <button
                      type="button"
                      onClick={() => {
                        const win = window.open();
                        if (win) {
                          win.document.write(
                            `<iframe src="${billAttachment.data}" frameborder="0" style="border:0; top:0px; left:0px; bottom:0px; right:0px; width:100%; height:100%;" allowfullscreen></iframe>`
                          );
                        } else {
                          alert('Popup blocked. Please allow popups or download file directly.');
                        }
                      }}
                      className="inline-flex items-center justify-center gap-1.5 px-3 py-1.5 bg-emerald-50 hover:bg-emerald-100 dark:bg-emerald-950/20 dark:hover:bg-emerald-900/20 text-emerald-700 dark:text-emerald-450 text-[10px] font-bold uppercase rounded-lg border border-emerald-100 dark:border-emerald-900/30 transition-colors w-1/2 cursor-pointer"
                    >
                      Open in Tab
                    </button>
                  </div>
                </div>
              )}
            </div>
            
            {/* Warning alert about localStorage limit */}
            <div className="flex gap-2 p-2.5 bg-amber-50/50 dark:bg-amber-950/10 border border-amber-200/40 dark:border-amber-900/20 rounded-lg text-amber-800 dark:text-amber-450 mt-4">
              <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
              <p className="text-[10px] leading-relaxed font-semibold">
                Bill attachments are stored locally within the browser database. Using large files can reach the limit quickly. Consider uploading optimized receipts/PDF bills.
              </p>
            </div>
          </div>
        </div>

      </div>

      {/* Form Footer */}
      <div className="flex items-center justify-end gap-3 border-t border-slate-100 dark:border-slate-800 pt-6 px-6">
        <button
          type="button"
          onClick={onCancel}
          className="px-4 py-2.5 text-sm font-semibold text-slate-600 hover:text-slate-800 hover:bg-slate-50 dark:text-slate-350 dark:hover:text-slate-100 dark:hover:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg transition-colors cursor-pointer"
        >
          Cancel
        </button>
        <button
          type="submit"
          className="inline-flex items-center gap-2 bg-[#062e20] hover:bg-[#0f513b] dark:bg-emerald-600 dark:hover:bg-emerald-700 text-white font-semibold text-sm px-6 py-2.5 rounded-lg shadow-sm transition-colors cursor-pointer"
        >
          <Save className="h-4 w-4" />
          Save Purchase
        </button>
      </div>

    </form>
  );
}
