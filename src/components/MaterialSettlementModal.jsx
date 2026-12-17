import React, { useState, useEffect } from 'react';
import {
  X, PackageCheck, RotateCcw, AlertTriangle, CheckCircle, Layers, Package
} from 'lucide-react';

export default function MaterialSettlementModal({
  issue,
  productsList = [],
  onConfirm,
  onCancel
}) {
  const [receiptDate, setReceiptDate] = useState(new Date().toISOString().split('T')[0]);
  const [targetProductSku, setTargetProductSku] = useState('');
  const [receivedQty, setReceivedQty] = useState(0);
  const [jobWorkCharges, setJobWorkCharges] = useState(0);
  const [settlementNotes, setSettlementNotes] = useState('');
  const [reconciliation, setReconciliation] = useState([]);

  useEffect(() => {
    if (!issue) return;
    setReceiptDate(new Date().toISOString().split('T')[0]);
    setTargetProductSku(issue.targetProductSku || '');
    setReceivedQty(issue.expectedOutputQty || 0);
    setJobWorkCharges(0);
    setSettlementNotes('');

    setReconciliation(
      (issue.items || []).map(it => ({
        rawMaterialCode: it.rawMaterialCode,
        materialName: it.materialName,
        baseUnit: it.baseUnit || 'METERS',
        issuedQty: Number(it.qty) || 0,
        unitCost: Number(it.unitCost) || 0,
        returnedQty: 0,
        wastageQty: 0
      }))
    );
  }, [issue]);

  if (!issue) return null;

  const selectedProduct = productsList.find(p => p.sku === targetProductSku) || null;

  const handleRowChange = (index, field, val) => {
    const updated = [...reconciliation];
    const row = { ...updated[index] };
    const parsed = Math.max(0, parseFloat(val) || 0);

    if (field === 'returnedQty') {
      row.returnedQty = Math.min(row.issuedQty, parsed);
      if (row.returnedQty + row.wastageQty > row.issuedQty) {
        row.wastageQty = Math.max(0, Number((row.issuedQty - row.returnedQty).toFixed(2)));
      }
    } else if (field === 'wastageQty') {
      row.wastageQty = Math.min(row.issuedQty, parsed);
      if (row.returnedQty + row.wastageQty > row.issuedQty) {
        row.returnedQty = Math.max(0, Number((row.issuedQty - row.wastageQty).toFixed(2)));
      }
    }
    updated[index] = row;
    setReconciliation(updated);
  };

  const handleSubmit = (e) => {
    e.preventDefault();

    const qtyReceivedNum = Math.max(0, parseInt(receivedQty, 10) || 0);
    if (qtyReceivedNum > 0 && !selectedProduct) {
      alert('Please select which Finished Product received the output stock.');
      return;
    }

    for (const row of reconciliation) {
      if (row.returnedQty + row.wastageQty > row.issuedQty + 0.0001) {
        alert(`Returned + Wastage cannot exceed Issued quantity for ${row.materialName}.`);
        return;
      }
    }

    const finalReconciliation = reconciliation.map(row => {
      const returned = Number((Number(row.returnedQty) || 0).toFixed(2));
      const wastage = Number((Number(row.wastageQty) || 0).toFixed(2));
      const consumed = Math.max(0, Number((row.issuedQty - returned - wastage).toFixed(2)));
      return {
        ...row,
        returnedQty: returned,
        wastageQty: wastage,
        consumedQty: consumed
      };
    });

    onConfirm({
      issueId: issue.id,
      receiptDate,
      receivedProductSku: selectedProduct ? selectedProduct.sku : '',
      receivedProductName: selectedProduct ? selectedProduct.name : '',
      receivedProductUnit: selectedProduct ? (selectedProduct.unit || 'PCS') : '',
      receivedQty: qtyReceivedNum,
      jobWorkCharges: Math.max(0, parseFloat(jobWorkCharges) || 0),
      settlementNotes: settlementNotes.trim(),
      reconciliation: finalReconciliation
    });
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4">
      <form
        onSubmit={handleSubmit}
        className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl shadow-xl w-full max-w-4xl max-h-[92vh] flex flex-col overflow-hidden"
      >
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/60 shrink-0">
          <div className="flex items-center gap-2.5">
            <div className="p-2 bg-emerald-50 text-emerald-700 rounded-lg">
              <PackageCheck className="h-5 w-5" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-slate-800 dark:text-slate-100 uppercase tracking-wider">
                Receive Finished Goods &amp; Settle Vendor WIP
              </h3>
              <p className="text-[11px] text-slate-500 mt-0.5 font-mono">
                Challan: {issue.issueCode} · Vendor: {issue.vendorName}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onCancel}
            className="p-1.5 text-slate-400 hover:text-slate-600 rounded-lg cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Body */}
        <div className="p-6 overflow-y-auto space-y-5 custom-scrollbar">
          {/* Finished Goods Output Section */}
          <div className="p-4 border border-slate-200 rounded-lg bg-slate-50/60 space-y-3">
            <h4 className="text-xs font-bold text-slate-700 uppercase tracking-wider flex items-center gap-1.5 border-b border-slate-200 pb-1.5">
              <Package className="h-4 w-4 text-emerald-600" /> 1. Finished Product Received (Credits Ready Stock)
            </h4>
            <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
              <div className="sm:col-span-2">
                <label className="block text-[10px] font-bold text-slate-500 uppercase mb-1">Finished Product</label>
                <select
                  value={targetProductSku}
                  onChange={(e) => setTargetProductSku(e.target.value)}
                  className="w-full p-2 bg-white border border-slate-200 rounded-lg text-xs font-semibold text-slate-700 focus:outline-none focus:ring-1 focus:ring-emerald-600"
                >
                  <option value="">-- No Finished Output (Return Only) --</option>
                  {productsList.map(p => (
                    <option key={p.sku} value={p.sku}>
                      {p.name} ({p.sku}) — Cur Stock: {p.stock || 0} {p.unit || 'PCS'}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-[10px] font-bold text-slate-500 uppercase mb-1">
                  Qty Received ({selectedProduct?.unit || 'PCS'})
                </label>
                <input
                  type="number"
                  min="0"
                  value={receivedQty}
                  onChange={(e) => setReceivedQty(e.target.value)}
                  className="w-full p-2 bg-white border border-slate-200 rounded-lg text-xs font-mono font-bold text-emerald-700 focus:outline-none focus:ring-1 focus:ring-emerald-600"
                />
              </div>

              <div>
                <label className="block text-[10px] font-bold text-slate-500 uppercase mb-1">Receipt Date *</label>
                <input
                  type="date"
                  required
                  value={receiptDate}
                  onChange={(e) => setReceiptDate(e.target.value)}
                  className="w-full p-2 bg-white border border-slate-200 rounded-lg text-xs font-mono font-semibold focus:outline-none focus:ring-1 focus:ring-emerald-600"
                />
              </div>
            </div>
          </div>

          {/* Raw Material Reconciliation Section */}
          <div className="p-4 border border-slate-200 rounded-lg bg-slate-50/60 space-y-3">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1 border-b border-slate-200 pb-1.5">
              <h4 className="text-xs font-bold text-slate-700 uppercase tracking-wider flex items-center gap-1.5">
                <Layers className="h-4 w-4 text-emerald-600" /> 2. Raw Materials Reconciliation (Clears Vendor WIP)
              </h4>
              <span className="text-[10px] text-slate-500">
                Leftover returned goes back to Warehouse Stock; remaining is marked Consumed.
              </span>
            </div>

            <div className="overflow-x-auto bg-white border border-slate-200 rounded-lg">
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="bg-slate-50 text-slate-400 font-bold uppercase border-b border-slate-200">
                    <th className="py-2.5 px-3">Raw Material</th>
                    <th className="py-2.5 px-3 text-right">Issued (WIP)</th>
                    <th className="py-2.5 px-3 text-right">Returned to WH</th>
                    <th className="py-2.5 px-3 text-right">Wastage / Scrap</th>
                    <th className="py-2.5 px-3 text-right">Consumed</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {reconciliation.map((row, idx) => {
                    const consumed = Math.max(
                      0,
                      Number((row.issuedQty - (Number(row.returnedQty) || 0) - (Number(row.wastageQty) || 0)).toFixed(2))
                    );
                    return (
                      <tr key={row.rawMaterialCode || idx}>
                        <td className="py-2.5 px-3">
                          <span className="font-bold text-slate-800 block">{row.materialName}</span>
                          <span className="text-[10px] font-mono text-slate-400">{row.rawMaterialCode}</span>
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono font-bold text-amber-700">
                          {row.issuedQty.toFixed(2)} {row.baseUnit}
                        </td>
                        <td className="py-2.5 px-3 text-right">
                          <div className="inline-flex items-center gap-1">
                            <RotateCcw className="h-3 w-3 text-emerald-600 shrink-0" />
                            <input
                              type="number"
                              step="any"
                              min="0"
                              max={row.issuedQty}
                              value={row.returnedQty}
                              onChange={(e) => handleRowChange(idx, 'returnedQty', e.target.value)}
                              className="w-24 p-1.5 text-right bg-emerald-50/40 border border-emerald-200 rounded font-mono font-bold text-emerald-700 focus:outline-none focus:ring-1 focus:ring-emerald-600"
                            />
                          </div>
                        </td>
                        <td className="py-2.5 px-3 text-right">
                          <div className="inline-flex items-center gap-1">
                            <AlertTriangle className="h-3 w-3 text-rose-500 shrink-0" />
                            <input
                              type="number"
                              step="any"
                              min="0"
                              max={row.issuedQty}
                              value={row.wastageQty}
                              onChange={(e) => handleRowChange(idx, 'wastageQty', e.target.value)}
                              className="w-24 p-1.5 text-right bg-rose-50/40 border border-rose-200 rounded font-mono font-bold text-rose-700 focus:outline-none focus:ring-1 focus:ring-rose-500"
                            />
                          </div>
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono font-bold text-slate-800">
                          {consumed.toFixed(2)} {row.baseUnit}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>

          {/* Job Work Cost & Settlement Notes */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-[10px] font-bold text-slate-500 uppercase mb-1">Job-Work Labor Charges (₹)</label>
              <input
                type="number"
                step="0.01"
                min="0"
                value={jobWorkCharges}
                onChange={(e) => setJobWorkCharges(e.target.value)}
                className="w-full p-2 bg-white border border-slate-200 rounded-lg text-xs font-mono font-bold focus:outline-none focus:ring-1 focus:ring-emerald-600"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="block text-[10px] font-bold text-slate-500 uppercase mb-1">Settlement / QC Notes</label>
              <input
                type="text"
                value={settlementNotes}
                onChange={(e) => setSettlementNotes(e.target.value)}
                placeholder="e.g. Received 40 bags passed QC; 4.5m fabric returned to store."
                className="w-full p-2 bg-white border border-slate-200 rounded-lg text-xs focus:outline-none focus:ring-1 focus:ring-emerald-600"
              />
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="flex items-center justify-end gap-3 px-6 py-4 border-t border-slate-100 dark:border-slate-800 bg-slate-50/60 shrink-0">
          <button
            type="button"
            onClick={onCancel}
            className="px-4 py-2 text-xs font-semibold text-slate-600 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="submit"
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-sidebar hover:bg-sidebar-accent rounded-lg shadow-sm cursor-pointer"
          >
            <CheckCircle className="h-4 w-4" />
            Complete Settlement &amp; Update Stocks
          </button>
        </div>
      </form>
    </div>
  );
}
