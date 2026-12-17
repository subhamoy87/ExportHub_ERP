import React from 'react';
import { X, BookOpen, ArrowUpCircle, ArrowDownCircle, Layers } from 'lucide-react';

export default function RawMaterialLedgerModal({
  material,
  purchases = [],
  materialIssues = [],
  stockAdjustments = [],
  onClose
}) {
  if (!material) return null;

  const entries = [];
  const code = material.code;
  const unit = material.baseUnit || 'METERS';

  // 1. Received Market Purchases
  purchases.forEach(p => {
    if (p.stockStatus !== 'Received' || !Array.isArray(p.items)) return;
    p.items.forEach(it => {
      if (it.rawMaterialCode !== code) return;
      const qty = it.baseQty !== undefined
        ? (Number(it.baseQty) || 0)
        : (Number(it.qty) || 0) * (Number(it.conversionFactor) || 1);
      if (qty <= 0) return;

      entries.push({
        date: p.date || '',
        refCode: p.purchaseCode || 'PUR',
        kind: 'Purchase Inward',
        party: p.supplier || 'Market Supplier',
        detail: `${it.qty} ${it.purchaseUnit || material.purchaseUnit} converted to ${qty.toFixed(2)} ${unit}`,
        whDelta: qty,
        wipDelta: 0
      });
    });
  });

  // 2. Material Issues & Vendor Settlements
  materialIssues.forEach(iss => {
    if ((iss.status !== 'Issued' && iss.status !== 'Completed') || !Array.isArray(iss.items)) return;

    iss.items.forEach(it => {
      if (it.rawMaterialCode !== code) return;
      const qty = Number(it.qty) || 0;
      if (qty <= 0) return;

      entries.push({
        date: iss.date || '',
        refCode: iss.issueCode || 'ISS',
        kind: 'Issued to Vendor',
        party: iss.vendorName || 'Vendor',
        detail: iss.targetProductName ? `For: ${iss.targetProductName}` : 'Job Work Issue',
        whDelta: -qty,
        wipDelta: qty
      });
    });

    if (iss.status === 'Completed' && iss.settlement && Array.isArray(iss.settlement.reconciliation)) {
      iss.settlement.reconciliation.forEach(rec => {
        if (rec.rawMaterialCode !== code) return;
        const ret = Number(rec.returnedQty) || 0;
        const waste = Number(rec.wastageQty) || 0;
        const cons = Number(rec.consumedQty) || 0;
        const issued = Number(rec.issuedQty) || 0;

        if (ret > 0) {
          entries.push({
            date: iss.settlement.receiptDate || iss.date || '',
            refCode: iss.issueCode || 'RET',
            kind: 'Vendor Return',
            party: iss.vendorName || 'Vendor',
            detail: `Leftover returned back to Warehouse`,
            whDelta: ret,
            wipDelta: -ret
          });
        }

        const settledOut = Number((cons + waste).toFixed(2));
        if (settledOut > 0 || (issued > 0 && ret === 0)) {
          entries.push({
            date: iss.settlement.receiptDate || iss.date || '',
            refCode: iss.issueCode || 'SET',
            kind: 'Production Settled',
            party: iss.vendorName || 'Vendor',
            detail: `Consumed: ${cons.toFixed(2)} ${unit}${waste > 0 ? ` · Wastage: ${waste.toFixed(2)} ${unit}` : ''}`,
            whDelta: 0,
            wipDelta: -settledOut
          });
        }
      });
    }
  });

  // 3. Stock Adjustments targeting Raw Materials
  stockAdjustments.forEach(adj => {
    const targetType = adj.targetType || (String(adj.productSku || '').startsWith('RM-') ? 'raw' : 'finished');
    if (targetType !== 'raw' || adj.status !== 'Applied' || adj.productSku !== code) return;
    const qty = Number(adj.quantity) || 0;
    if (qty <= 0) return;

    const delta = adj.type === 'Addition' ? qty : -qty;
    entries.push({
      date: adj.date || '',
      refCode: adj.adjCode || 'ADJ',
      kind: adj.type === 'Addition' ? 'Stock Adjustment (+)' : 'Stock Adjustment (-)',
      party: adj.warehouse || 'Main Warehouse',
      detail: adj.reason || 'Manual Adjustment',
      whDelta: delta,
      wipDelta: 0
    });
  });

  // Sort newest first
  entries.sort((a, b) => (b.date || '').localeCompare(a.date || ''));

  const curWh = Number(material.warehouseStock) || 0;
  const curWip = Number(material.vendorStock) || 0;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4">
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl shadow-xl w-full max-w-4xl max-h-[90vh] flex flex-col overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/60 shrink-0">
          <div className="flex items-center gap-2.5">
            <div className="p-2 bg-emerald-50 text-emerald-700 rounded-lg">
              <BookOpen className="h-5 w-5" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-slate-800 dark:text-slate-100 uppercase tracking-wider">
                Stock Movement Ledger — {material.name}
              </h3>
              <p className="text-[11px] text-slate-500 mt-0.5 font-mono">
                {material.code} · 1 {material.purchaseUnit} = {material.conversionFactor} {unit}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 text-slate-400 hover:text-slate-600 rounded-lg cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Summary Strip */}
        <div className="grid grid-cols-3 gap-4 px-6 py-4 bg-slate-50/40 border-b border-slate-100 shrink-0">
          <div className="bg-white border border-slate-200 rounded-lg p-3">
            <span className="block text-[10px] font-bold text-slate-400 uppercase">Current In Warehouse</span>
            <span className="text-base font-mono font-bold text-emerald-700">{curWh.toFixed(2)} {unit}</span>
          </div>
          <div className="bg-white border border-slate-200 rounded-lg p-3">
            <span className="block text-[10px] font-bold text-slate-400 uppercase">Current With Vendors (WIP)</span>
            <span className="text-base font-mono font-bold text-amber-700">{curWip.toFixed(2)} {unit}</span>
          </div>
          <div className="bg-white border border-slate-200 rounded-lg p-3">
            <span className="block text-[10px] font-bold text-slate-400 uppercase">Total Owned Stock</span>
            <span className="text-base font-mono font-bold text-slate-800">{(curWh + curWip).toFixed(2)} {unit}</span>
          </div>
        </div>

        {/* Entries Table */}
        <div className="flex-1 overflow-y-auto p-6 custom-scrollbar">
          {entries.length === 0 ? (
            <div className="py-12 text-center text-slate-400 space-y-2">
              <Layers className="h-8 w-8 mx-auto text-slate-300" />
              <p className="text-xs font-medium">
                No recorded purchase, vendor issue, or adjustment transactions yet for {material.name}.
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto border border-slate-200 rounded-lg">
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="bg-slate-50 text-slate-400 font-bold uppercase border-b border-slate-200">
                    <th className="py-2.5 px-4">Date &amp; Ref</th>
                    <th className="py-2.5 px-4">Movement Type</th>
                    <th className="py-2.5 px-4">Party / Context</th>
                    <th className="py-2.5 px-4 text-right">Warehouse ({unit})</th>
                    <th className="py-2.5 px-4 text-right">Vendor WIP ({unit})</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {entries.map((entry, idx) => (
                    <tr key={idx} className="hover:bg-slate-50/50">
                      <td className="py-3 px-4">
                        <span className="font-mono font-bold text-slate-800 block">{entry.refCode}</span>
                        <span className="text-[10px] text-slate-400">{entry.date || '—'}</span>
                      </td>
                      <td className="py-3 px-4">
                        <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold border ${
                          entry.whDelta > 0
                            ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                            : entry.whDelta < 0
                              ? 'bg-amber-50 text-amber-700 border-amber-200'
                              : 'bg-slate-50 text-slate-700 border-slate-200'
                        }`}>
                          {entry.whDelta > 0 ? <ArrowUpCircle className="h-3 w-3" /> : entry.whDelta < 0 ? <ArrowDownCircle className="h-3 w-3" /> : null}
                          {entry.kind}
                        </span>
                      </td>
                      <td className="py-3 px-4">
                        <span className="font-semibold text-slate-700 block">{entry.party}</span>
                        <span className="text-[10px] text-slate-400">{entry.detail}</span>
                      </td>
                      <td className="py-3 px-4 text-right font-mono font-bold">
                        {entry.whDelta === 0 ? (
                          <span className="text-slate-300">—</span>
                        ) : (
                          <span className={entry.whDelta > 0 ? 'text-emerald-700' : 'text-rose-600'}>
                            {entry.whDelta > 0 ? `+${entry.whDelta.toFixed(2)}` : entry.whDelta.toFixed(2)}
                          </span>
                        )}
                      </td>
                      <td className="py-3 px-4 text-right font-mono font-bold">
                        {entry.wipDelta === 0 ? (
                          <span className="text-slate-300">—</span>
                        ) : (
                          <span className={entry.wipDelta > 0 ? 'text-amber-700' : 'text-slate-600'}>
                            {entry.wipDelta > 0 ? `+${entry.wipDelta.toFixed(2)}` : entry.wipDelta.toFixed(2)}
                          </span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex items-center justify-end px-6 py-3.5 border-t border-slate-100 bg-slate-50/50 shrink-0">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 text-xs font-semibold text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 cursor-pointer"
          >
            Close Ledger
          </button>
        </div>
      </div>
    </div>
  );
}
