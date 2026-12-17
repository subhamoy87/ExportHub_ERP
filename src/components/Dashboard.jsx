import React, { useState } from 'react';
import { 
  DollarSign, TrendingUp, FileText, Activity, Users, Package, 
  UserCog, Warehouse, ArrowUpRight, ArrowDownRight, Plus, Eye 
} from 'lucide-react';

export default function Dashboard({
  setActiveTab,
  stats,
  onNewDocument,
  documents,
  stockAdjustmentsCount = 5,
  products = [],
  rawMaterials = []
}) {
  const [dropdownOpen, setDropdownOpen] = useState(false);

  // Seed invoices from screenshot
  const seedInvoices = [
    { id: 'seed-ci-8', docNumber: 'CI-2026-0008', buyerName: 'Atlas Industries', grandTotal: 195.00, date: '2026-06-28', status: 'Draft', docType: 'commercial' },
    { id: 'seed-pi-4', docNumber: 'PI-2026-0004', buyerName: 'Global Trading Co.', grandTotal: 250.00, date: '2026-06-28', status: 'Draft', docType: 'proforma' },
    { id: 'seed-pi-3', docNumber: 'PI-2026-0003', buyerName: 'Test Customer Alpha', grandTotal: 0.00, date: '2026-06-28', status: 'Draft', docType: 'proforma' },
    { id: 'seed-pl-1', docNumber: 'PL-2026-0001', buyerName: 'Global Trading Co.', grandTotal: 0.00, date: '2026-06-15', status: 'Sent', docType: 'packing' },
    { id: 'seed-po-1', docNumber: 'PO-2026-0001', buyerName: 'Atlas Industries', grandTotal: 24412.50, date: '2026-06-15', status: 'Sent', docType: 'purchase' }
  ];

  // Merge dynamic local storage documents (excluding seeds if they are already present)
  // Prepend new documents created by user
  const displayInvoices = [
    ...documents.filter(d => !d.id.startsWith('seed-')),
    ...seedInvoices
  ].slice(0, 5); // Limit to top 5

  // Calculations for dashboard counters (merging seeds with user documents)
  const userPaidAmount = documents
    .filter(d => d.status === 'Completed' || d.status === 'Paid')
    .reduce((sum, d) => sum + (parseFloat(d.grandTotal) || 0), 0);

  const userOutstandingAmount = documents
    .filter(d => d.status === 'Draft' || d.status === 'Pending')
    .reduce((sum, d) => sum + (parseFloat(d.grandTotal) || 0), 0);

  const totalRevenue = 64371.00 + userPaidAmount;
  const totalOutstanding = 49003.00 + userOutstandingAmount;
  const totalExpenses = 64020.00;
  const netProfit = totalRevenue - totalOutstanding - totalExpenses;

  // Document Counts by Type
  const seedLocalInvoices = [
    { id: 'seed-li-1', docType: 'local' },
    { id: 'seed-li-2', docType: 'local' }
  ];

  const countDocs = (type) => {
    const seedCount = (type === 'local' ? seedLocalInvoices : seedInvoices.filter(d => d.docType === type)).length;
    const userCount = documents.filter(d => d.docType === type && !d.id.startsWith('seed-')).length;
    return seedCount + userCount;
  };

  const proformaCount = countDocs('proforma');
  const purchaseCount = countDocs('purchase');
  const commercialCount = countDocs('commercial');
  const packingCount = countDocs('packing');
  const localCount = countDocs('local');

  const totalDocsCount = proformaCount + purchaseCount + commercialCount + packingCount + localCount;

  // Donut chart stroke-dasharray math
  // Circumference: 2 * pi * r = 2 * 3.14159 * 50 = 314
  const c = 314;
  const pPct = proformaCount / totalDocsCount;
  const poPct = purchaseCount / totalDocsCount;
  const cPct = commercialCount / totalDocsCount;
  const plPct = packingCount / totalDocsCount;
  const lPct = localCount / totalDocsCount;

  const pDash = pPct * c;
  const poDash = poPct * c;
  const cDash = cPct * c;
  const plDash = plPct * c;
  const lDash = lPct * c;

  const pOffset = 0;
  const poOffset = pDash;
  const cOffset = poOffset + poDash;
  const plOffset = cOffset + cDash;
  const lOffset = plOffset + plDash;

  // Format date helper for listings
  const getFormatListingDate = (dateStr) => {
    if (!dateStr) return '';
    const parts = dateStr.split('-');
    if (parts.length === 3) {
      const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
      return `${parts[2]} ${months[parseInt(parts[1]) - 1]} ${parts[0]}`;
    }
    return dateStr;
  };

  const handleCreateDocument = (type) => {
    setDropdownOpen(false);
    onNewDocument(type);
  };

  return (
    <div className="space-y-6 animate-fade-in pb-12">
      {/* Header and Welcome */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div className="flex flex-col">
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-800">Dashboard</h1>
          <p className="text-sm text-slate-500 mt-0.5">Real-time overview of your export business operations.</p>
        </div>

        {/* Quick action dropdown */}
        <div className="relative">
          <button
            onClick={() => setDropdownOpen(!dropdownOpen)}
            className="inline-flex items-center justify-center gap-2 bg-[#062e20] hover:bg-[#0f513b] text-white font-medium text-sm px-4 py-2.5 rounded-lg shadow-sm transition-colors cursor-pointer"
          >
            <Plus className="h-4 w-4" />
            New Invoice
          </button>

          {dropdownOpen && (
            <>
              <div 
                className="fixed inset-0 z-40" 
                onClick={() => setDropdownOpen(false)}
              ></div>
              <div className="absolute right-0 mt-2 w-56 rounded-lg bg-white border border-slate-200 shadow-lg py-1.5 z-50 animate-fade-in origin-top-right">
                <button
                  type="button"
                  onClick={() => handleCreateDocument('proforma')}
                  className="w-full text-left px-4 py-2.5 text-xs text-slate-700 hover:bg-slate-50 hover:text-emerald-700 font-semibold transition-colors flex items-center justify-between"
                >
                  <span>Proforma Invoice</span>
                  <span className="text-[10px] bg-slate-100 text-slate-500 px-1.5 py-0.5 rounded font-mono uppercase">PI</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleCreateDocument('commercial')}
                  className="w-full text-left px-4 py-2.5 text-xs text-slate-700 hover:bg-slate-50 hover:text-emerald-700 font-semibold transition-colors flex items-center justify-between"
                >
                  <span>Commercial Invoice</span>
                  <span className="text-[10px] bg-slate-100 text-slate-500 px-1.5 py-0.5 rounded font-mono uppercase">CI</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleCreateDocument('purchase')}
                  className="w-full text-left px-4 py-2.5 text-xs text-slate-700 hover:bg-slate-50 hover:text-emerald-700 font-semibold transition-colors flex items-center justify-between"
                >
                  <span>Purchase Order</span>
                  <span className="text-[10px] bg-slate-100 text-slate-500 px-1.5 py-0.5 rounded font-mono uppercase">PO</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleCreateDocument('packing')}
                  className="w-full text-left px-4 py-2.5 text-xs text-slate-700 hover:bg-slate-50 hover:text-emerald-700 font-semibold transition-colors flex items-center justify-between"
                >
                  <span>Packing List</span>
                  <span className="text-[10px] bg-slate-100 text-slate-500 px-1.5 py-0.5 rounded font-mono uppercase">PL</span>
                </button>
              </div>
            </>
          )}
        </div>
      </div>

      {/* Row 1: Top Stats Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
        
        {/* Total Revenue */}
        <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-2xs flex justify-between items-start">
          <div className="space-y-2">
            <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Total Revenue</p>
            <p className="text-2xl font-bold text-slate-800">
              ${totalRevenue.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
            </p>
            <span className="inline-flex items-center gap-0.5 px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-50 text-emerald-600">
              <ArrowUpRight className="h-3 w-3" /> 12.5% <span className="text-slate-400 font-normal ml-0.5">vs last month</span>
            </span>
          </div>
          <div className="h-10 w-10 bg-emerald-50 rounded-full flex items-center justify-center text-emerald-600">
            <DollarSign className="h-5 w-5" />
          </div>
        </div>

        {/* Outstanding */}
        <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-2xs flex justify-between items-start">
          <div className="space-y-2">
            <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Outstanding</p>
            <p className="text-2xl font-bold text-slate-800">
              ${totalOutstanding.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
            </p>
            <span className="inline-flex items-center gap-0.5 px-2 py-0.5 rounded-full text-[10px] font-bold bg-rose-50 text-rose-600">
              <ArrowDownRight className="h-3 w-3" /> 4.2% <span className="text-slate-400 font-normal ml-0.5">vs last month</span>
            </span>
          </div>
          <div className="h-10 w-10 bg-amber-50 rounded-full flex items-center justify-center text-amber-600">
            <TrendingUp className="h-5 w-5" />
          </div>
        </div>

        {/* Total Expenses */}
        <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-2xs flex justify-between items-start">
          <div className="space-y-2">
            <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Total Expenses</p>
            <p className="text-2xl font-bold text-slate-800">
              ${totalExpenses.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
            </p>
            <span className="text-[10px] text-slate-400 block pt-0.5">
              Payroll: <strong className="text-slate-600 font-semibold">$111,750.00</strong>
            </span>
          </div>
          <div className="h-10 w-10 bg-rose-50 rounded-full flex items-center justify-center text-rose-600">
            <FileText className="h-5 w-5" />
          </div>
        </div>

        {/* Net Profit */}
        <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-2xs flex justify-between items-start">
          <div className="space-y-2">
            <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Net Profit</p>
            <p className={`text-2xl font-bold ${netProfit >= 0 ? 'text-slate-800' : 'text-rose-600'}`}>
              {netProfit >= 0 ? '' : '-'}${Math.abs(netProfit).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
            </p>
            <span className="inline-flex items-center gap-0.5 px-2 py-0.5 rounded-full text-[10px] font-bold bg-teal-50 text-teal-600">
              <ArrowUpRight className="h-3 w-3" /> 8.3% <span className="text-slate-400 font-normal ml-0.5">vs last month</span>
            </span>
          </div>
          <div className="h-10 w-10 bg-teal-50 rounded-full flex items-center justify-center text-teal-600">
            <Activity className="h-5 w-5" />
          </div>
        </div>

      </div>

      {/* Row 2: Charts Section */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        
        {/* Revenue vs Expenses Line Chart */}
        <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-2xs lg:col-span-2 flex flex-col justify-between">
          <div className="border-b border-slate-100 pb-3 mb-4">
            <h3 className="text-sm font-bold text-slate-800 tracking-tight">Revenue vs Expenses</h3>
            <p className="text-[11px] text-slate-400 mt-0.5">Last 6 months performance</p>
          </div>
          
          {/* Custom SVG Line Chart */}
          <div className="w-full relative" style={{ height: '220px' }}>
            <svg viewBox="0 0 600 220" className="w-full h-full">
              {/* Definitions for gradients */}
              <defs>
                <linearGradient id="revGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#ef4444" stopOpacity="0.25" />
                  <stop offset="100%" stopColor="#ef4444" stopOpacity="0.0" />
                </linearGradient>
                <linearGradient id="expGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#10b981" stopOpacity="0.25" />
                  <stop offset="100%" stopColor="#10b981" stopOpacity="0.0" />
                </linearGradient>
              </defs>

              {/* Grid Lines */}
              <line x1="50" y1="30" x2="550" y2="30" stroke="#f1f5f9" strokeWidth="1" />
              <line x1="50" y1="65" x2="550" y2="65" stroke="#f1f5f9" strokeWidth="1" />
              <line x1="50" y1="100" x2="550" y2="100" stroke="#f1f5f9" strokeWidth="1" />
              <line x1="50" y1="135" x2="550" y2="135" stroke="#f1f5f9" strokeWidth="1" />
              <line x1="50" y1="170" x2="550" y2="170" stroke="#e2e8f0" strokeWidth="1.5" />

              {/* Y Axis Labels */}
              <text x="40" y="34" fill="#94a3b8" fontSize="9" textAnchor="end">$20k</text>
              <text x="40" y="69" fill="#94a3b8" fontSize="9" textAnchor="end">$15k</text>
              <text x="40" y="104" fill="#94a3b8" fontSize="9" textAnchor="end">$10k</text>
              <text x="40" y="139" fill="#94a3b8" fontSize="9" textAnchor="end">$5k</text>
              <text x="40" y="174" fill="#94a3b8" fontSize="9" textAnchor="end">$0k</text>

              {/* X Axis Labels */}
              <text x="50" y="195" fill="#94a3b8" fontSize="10" textAnchor="middle">Jan</text>
              <text x="150" y="195" fill="#94a3b8" fontSize="10" textAnchor="middle">Feb</text>
              <text x="250" y="195" fill="#94a3b8" fontSize="10" textAnchor="middle">Mar</text>
              <text x="350" y="195" fill="#94a3b8" fontSize="10" textAnchor="middle">Apr</text>
              <text x="450" y="195" fill="#94a3b8" fontSize="10" textAnchor="middle">May</text>
              <text x="550" y="195" fill="#94a3b8" fontSize="10" textAnchor="middle">Jun</text>

              {/* Area Under Lines (Gradients) */}
              {/* Revenue Area (Red) */}
              <path d="M 50 105 C 100 110, 100 120, 150 122 C 200 124, 200 80, 250 71 C 300 62, 300 105, 350 96 C 400 87, 400 85, 450 79 C 500 73, 500 30, 550 28 L 550 170 L 50 170 Z" fill="url(#revGrad)" />
              {/* Expenses Area (Green) */}
              <path d="M 50 139 C 100 139, 100 139, 150 139 C 200 139, 200 95, 250 88 C 300 81, 300 130, 350 122 C 400 114, 400 60, 450 54 C 500 48, 500 80, 550 88 L 550 170 L 50 170 Z" fill="url(#expGrad)" />

              {/* Line Charts (Strokes) */}
              {/* Expenses Line (Green) */}
              <path d="M 50 139 C 100 139, 100 139, 150 139 C 200 139, 200 95, 250 88 C 300 81, 300 130, 350 122 C 400 114, 400 60, 450 54 C 500 48, 500 80, 550 88" fill="none" stroke="#10b981" strokeWidth="2.5" strokeLinecap="round" />
              {/* Revenue Line (Red) */}
              <path d="M 50 105 C 100 110, 100 120, 150 122 C 200 124, 200 80, 250 71 C 300 62, 300 105, 350 96 C 400 87, 400 85, 450 79 C 500 73, 500 30, 550 28" fill="none" stroke="#ef4444" strokeWidth="2.5" strokeLinecap="round" />

              {/* Data points dots */}
              <circle cx="550" cy="28" r="4.5" fill="#ef4444" stroke="#ffffff" strokeWidth="1.5" />
              <circle cx="550" cy="88" r="4.5" fill="#10b981" stroke="#ffffff" strokeWidth="1.5" />
            </svg>
          </div>
        </div>

        {/* Documents by Type Donut Chart */}
        <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-2xs flex flex-col justify-between">
          <div className="border-b border-slate-100 pb-3 mb-4">
            <h3 className="text-sm font-bold text-slate-800 tracking-tight">Documents by Type</h3>
            <p className="text-[11px] text-slate-400 mt-0.5">{totalDocsCount} total documents</p>
          </div>

          {/* Donut Layout */}
          <div className="flex flex-col items-center justify-center flex-1 space-y-4">
            <div className="h-32 w-32 relative">
              <svg viewBox="0 0 120 120" className="w-full h-full transform -rotate-90">
                {/* Segments */}
                {/* Proforma Segment */}
                <circle 
                  cx="60" cy="60" r="50" 
                  fill="transparent" 
                  stroke="#10b981" 
                  strokeWidth="12" 
                  strokeDasharray={`${pDash} ${c}`} 
                  strokeDashoffset={-pOffset}
                />
                {/* Purchase Order Segment */}
                <circle 
                  cx="60" cy="60" r="50" 
                  fill="transparent" 
                  stroke="#0ea5e9" 
                  strokeWidth="12" 
                  strokeDasharray={`${poDash} ${c}`} 
                  strokeDashoffset={-poOffset}
                />
                {/* Commercial Segment */}
                <circle 
                  cx="60" cy="60" r="50" 
                  fill="transparent" 
                  stroke="#f97316" 
                  strokeWidth="12" 
                  strokeDasharray={`${cDash} ${c}`} 
                  strokeDashoffset={-cOffset}
                />
                {/* Packing List Segment */}
                <circle 
                  cx="60" cy="60" r="50" 
                  fill="transparent" 
                  stroke="#f43f5e" 
                  strokeWidth="12" 
                  strokeDasharray={`${plDash} ${c}`} 
                  strokeDashoffset={-plOffset}
                />
                {/* Local Invoice Segment */}
                <circle 
                  cx="60" cy="60" r="50" 
                  fill="transparent" 
                  stroke="#8b5cf6" 
                  strokeWidth="12" 
                  strokeDasharray={`${lDash} ${c}`} 
                  strokeDashoffset={-lOffset}
                />
              </svg>
              {/* Donut Center Count */}
              <div className="absolute inset-0 flex flex-col items-center justify-center bg-white rounded-full m-4">
                <span className="text-xl font-bold text-slate-800">{totalDocsCount}</span>
                <span className="text-[9px] text-slate-400 uppercase tracking-wider font-semibold">Total</span>
              </div>
            </div>

            {/* Chart Legend list */}
            <div className="w-full text-xs space-y-1.5 pt-2">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2 text-slate-500">
                  <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 shrink-0"></span>
                  <span>Proforma</span>
                </div>
                <span className="font-bold text-slate-700">{proformaCount}</span>
              </div>
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2 text-slate-500">
                  <span className="w-2.5 h-2.5 rounded-full bg-sky-500 shrink-0"></span>
                  <span>Purchase Order</span>
                </div>
                <span className="font-bold text-slate-700">{purchaseCount}</span>
              </div>
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2 text-slate-500">
                  <span className="w-2.5 h-2.5 rounded-full bg-orange-500 shrink-0"></span>
                  <span>Commercial</span>
                </div>
                <span className="font-bold text-slate-700">{commercialCount}</span>
              </div>
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2 text-slate-500">
                  <span className="w-2.5 h-2.5 rounded-full bg-rose-500 shrink-0"></span>
                  <span>Packing List</span>
                </div>
                <span className="font-bold text-slate-700">{packingCount}</span>
              </div>
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2 text-slate-500">
                  <span className="w-2.5 h-2.5 rounded-full bg-violet-500 shrink-0"></span>
                  <span>Local</span>
                </div>
                <span className="font-bold text-slate-700">{localCount}</span>
              </div>
            </div>
          </div>
        </div>

      </div>

      {/* Row 3: Square Stats Row */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-5">
        
        {/* Customers */}
        <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-2xs flex justify-between items-center">
          <div className="space-y-1">
            <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Customers</p>
            <p className="text-xl font-bold text-slate-800">6</p>
            <span className="text-[10px] text-slate-400 block font-medium">Active accounts</span>
          </div>
          <div className="h-10 w-10 bg-sky-50 rounded-xl flex items-center justify-center text-sky-500">
            <Users className="h-5 w-5" />
          </div>
        </div>

        {/* Products */}
        <div
          onClick={() => setActiveTab && setActiveTab('products')}
          className="bg-white p-5 rounded-xl border border-slate-200 shadow-2xs flex justify-between items-center cursor-pointer hover:border-emerald-300 transition-colors"
        >
          <div className="space-y-1">
            <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Finished Products</p>
            <p className="text-xl font-bold text-slate-800">{products.length > 0 ? products.length : 8}</p>
            <span className="text-[10px] text-slate-400 block font-medium">In catalog</span>
          </div>
          <div className="h-10 w-10 bg-emerald-50 rounded-xl flex items-center justify-center text-emerald-600">
            <Package className="h-5 w-5" />
          </div>
        </div>

        {/* Employees */}
        <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-2xs flex justify-between items-center">
          <div className="space-y-1">
            <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Employees</p>
            <p className="text-xl font-bold text-slate-800">5</p>
            <span className="text-[10px] text-slate-400 block font-medium">Active staff</span>
          </div>
          <div className="h-10 w-10 bg-teal-50 rounded-xl flex items-center justify-center text-teal-600">
            <UserCog className="h-5 w-5" />
          </div>
        </div>

        {/* Stock Adjustments */}
        <div
          onClick={() => setActiveTab && setActiveTab('stock')}
          className="bg-white p-5 rounded-xl border border-slate-200 shadow-2xs flex justify-between items-center cursor-pointer hover:border-emerald-300 transition-colors"
        >
          <div className="space-y-1">
            <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Stock Adj.</p>
            <p className="text-xl font-bold text-slate-800">{stockAdjustmentsCount}</p>
            <span className="text-[10px] text-slate-400 block font-medium">Total adjustments</span>
          </div>
          <div className="h-10 w-10 bg-amber-50 rounded-xl flex items-center justify-center text-amber-500">
            <Warehouse className="h-5 w-5" />
          </div>
        </div>

      </div>

      {/* Row 4: Recent Invoices & Low Stock Alert */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        
        {/* Recent Invoices */}
        <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-2xs flex flex-col justify-between">
          <div className="flex items-center justify-between border-b border-slate-100 pb-3 mb-4">
            <div>
              <h3 className="text-sm font-bold text-slate-800 tracking-tight">Recent Invoices</h3>
              <p className="text-[11px] text-slate-400 mt-0.5">Latest documents created</p>
            </div>
            <button
              onClick={() => handleCreateDocument('commercial')}
              className="text-xs font-semibold text-emerald-700 hover:text-emerald-800 transition-colors"
            >
              View all →
            </button>
          </div>

          <div className="space-y-3.5 flex-1">
            {displayInvoices.map((invoice, index) => {
              const statusClass = 
                invoice.status === 'Draft' ? 'text-amber-700 bg-amber-50 border-amber-200' :
                invoice.status === 'Sent' ? 'text-emerald-700 bg-emerald-50 border-emerald-200' :
                'text-slate-600 bg-slate-50 border-slate-200';
              
              const isPL = invoice.docType === 'packing';
              const symbol = isPL ? '' : invoice.currencySymbol || '$';

              return (
                <div key={invoice.id || index} className="flex items-center justify-between border-b border-slate-50 pb-3 last:border-b-0 last:pb-0">
                  <div className="flex items-center gap-3">
                    <div className={`h-9 w-9 rounded-full flex items-center justify-center text-emerald-600 ${isPL ? 'bg-teal-50' : 'bg-emerald-50'}`}>
                      {isPL ? <Warehouse className="h-4.5 w-4.5" /> : <FileText className="h-4.5 w-4.5" />}
                    </div>
                    <div className="flex flex-col">
                      <span className="text-xs font-bold text-slate-800 leading-tight">
                        {invoice.docNumber || invoice.inv_number || invoice.ci_inv_number || invoice.po_number || 'N/A'}
                      </span>
                      <span className="text-[10px] text-slate-400 mt-0.5">{invoice.buyerName || invoice.b_name || 'N/A'}</span>
                    </div>
                  </div>

                  <div className="flex items-center gap-4 text-right">
                    <div className="flex flex-col">
                      <span className="text-xs font-bold text-slate-800 leading-tight">
                        {isPL ? `${invoice.totalPackages || 12} pkgs` : `${symbol}${Number(invoice.grandTotal || 0).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`}
                      </span>
                      <span className="text-[10px] text-slate-400 mt-0.5">{getFormatListingDate(invoice.date || invoice.inv_date || invoice.ci_inv_date || invoice.po_date)}</span>
                    </div>

                    <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[9px] font-bold border ${statusClass}`}>
                      <span className="w-1 h-1 rounded-full bg-current mr-1"></span>
                      {invoice.status || 'Draft'}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Low Stock Alert */}
        <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-2xs flex flex-col justify-between">
          <div className="flex items-center justify-between border-b border-slate-100 pb-3 mb-4">
            <div>
              <h3 className="text-sm font-bold text-slate-800 tracking-tight flex items-center gap-1.5">
                <span className="text-amber-500">⚠️</span> Low Stock Alert
              </h3>
              <p className="text-[11px] text-slate-400 mt-0.5">Raw materials &amp; finished items below reorder level</p>
            </div>
            <button
              onClick={() => setActiveTab && setActiveTab('raw-materials')}
              className="text-xs font-semibold text-emerald-700 hover:text-emerald-800 transition-colors cursor-pointer"
            >
              View Stock →
            </button>
          </div>

          <div className="space-y-4 flex-1 justify-start">
            {(() => {
              const lowRaw = rawMaterials
                .filter(m => (Number(m.warehouseStock) || 0) < (Number(m.lowStockThreshold) || 0))
                .map(m => ({
                  key: m.code,
                  kind: 'RAW',
                  tab: 'raw-materials',
                  name: m.name,
                  code: m.code,
                  stock: Number(m.warehouseStock) || 0,
                  threshold: Math.max(1, Number(m.lowStockThreshold) || 1),
                  unit: m.baseUnit || 'METERS'
                }));
              const lowFin = products
                .filter(p => (Number(p.stock) || 0) < (Number(p.lowStockThreshold) || 10))
                .map(p => ({
                  key: p.sku,
                  kind: 'FINISHED',
                  tab: 'products',
                  name: p.name,
                  code: p.sku,
                  stock: Number(p.stock) || 0,
                  threshold: Math.max(1, Number(p.lowStockThreshold) || 10),
                  unit: p.unit || 'PCS'
                }));
              const alerts = [...lowRaw, ...lowFin].slice(0, 3);

              if (alerts.length === 0) {
                return (
                  <div className="py-8 text-center text-xs text-slate-400">
                    All raw materials and finished products are above reorder levels.
                  </div>
                );
              }

              return alerts.map((item) => {
                const pct = Math.min(100, Math.max(4, (item.stock / item.threshold) * 100));
                return (
                  <div
                    key={item.key}
                    onClick={() => setActiveTab && setActiveTab(item.tab)}
                    className="space-y-1.5 cursor-pointer group"
                  >
                    <div className="flex items-center justify-between text-xs">
                      <div className="flex flex-col">
                        <div className="flex items-center gap-1.5">
                          <span className="font-bold text-slate-700 group-hover:text-emerald-700 transition-colors">
                            {item.name}
                          </span>
                          <span className={`px-1.5 py-0.5 rounded text-[9px] font-bold uppercase border ${
                            item.kind === 'RAW'
                              ? 'bg-sky-50 text-sky-700 border-sky-200'
                              : 'bg-emerald-50 text-emerald-700 border-emerald-200'
                          }`}>
                            {item.kind}
                          </span>
                        </div>
                        <span className="text-[10px] text-slate-400 mt-0.5 font-mono">
                          {item.code} · Reorder below {item.threshold} {item.unit}
                        </span>
                      </div>
                      <span className="font-bold font-mono text-slate-800 bg-slate-50 px-2 py-1 border border-slate-200 rounded">
                        {item.kind === 'RAW' ? item.stock.toFixed(2) : item.stock} {item.unit}
                      </span>
                    </div>
                    <div className="w-full bg-slate-100 h-2 rounded-full overflow-hidden">
                      <div
                        className={`${pct <= 35 ? 'bg-rose-500' : 'bg-amber-500'} h-full rounded-full transition-all`}
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>
                );
              });
            })()}
          </div>
        </div>

      </div>

      {/* Row 5: Recent Expenses */}
      <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-2xs">
        <div className="flex items-center justify-between border-b border-slate-100 pb-3 mb-4">
          <div>
            <h3 className="text-sm font-bold text-slate-800 tracking-tight">Recent Expenses</h3>
            <p className="text-[11px] text-slate-400 mt-0.5">Latest expense vouchers</p>
          </div>
          <button
            onClick={() => setActiveTab && setActiveTab('expenses')}
            className="text-xs font-semibold text-emerald-700 hover:text-emerald-800 transition-colors cursor-pointer"
          >
            View all →
          </button>
        </div>

        {/* Scrollable vouchers container */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
          
          {/* Voucher 1 */}
          <div className="bg-slate-50/40 p-4 border border-slate-150 rounded-lg flex flex-col justify-between h-[115px] hover:bg-slate-100/10 transition-colors">
            <div className="flex items-start justify-between gap-2">
              <div className="flex flex-col min-w-0">
                <span className="text-xs font-bold text-slate-800 leading-tight truncate">Office Supplies</span>
                <span className="text-[9px] text-slate-400 font-semibold font-mono mt-0.5">EXP-0021</span>
              </div>
              <span className="text-[9px] font-bold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded border border-emerald-200 shrink-0">● Approved</span>
            </div>
            <div className="flex items-center justify-between mt-3">
              <span className="text-[9px] font-bold text-slate-500 bg-slate-100 border border-slate-200 px-2 py-0.5 rounded uppercase">Office</span>
              <span className="text-xs font-black text-rose-600 font-mono">-$320.00</span>
            </div>
          </div>

          {/* Voucher 2 */}
          <div className="bg-slate-50/40 p-4 border border-slate-150 rounded-lg flex flex-col justify-between h-[115px] hover:bg-slate-100/10 transition-colors">
            <div className="flex items-start justify-between gap-2">
              <div className="flex flex-col min-w-0">
                <span className="text-xs font-bold text-slate-800 leading-tight truncate">Staff Travel</span>
                <span className="text-[9px] text-slate-400 font-semibold font-mono mt-0.5">EXP-0020</span>
              </div>
              <span className="text-[9px] font-bold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded border border-emerald-200 shrink-0">● Approved</span>
            </div>
            <div className="flex items-center justify-between mt-3">
              <span className="text-[9px] font-bold text-slate-500 bg-slate-100 border border-slate-200 px-2 py-0.5 rounded uppercase">Travel</span>
              <span className="text-xs font-black text-rose-600 font-mono">-$1,450.00</span>
            </div>
          </div>

          {/* Voucher 3 */}
          <div className="bg-slate-50/40 p-4 border border-slate-150 rounded-lg flex flex-col justify-between h-[115px] hover:bg-slate-100/10 transition-colors">
            <div className="flex items-start justify-between gap-2">
              <div className="flex flex-col min-w-0">
                <span className="text-xs font-bold text-slate-800 leading-tight truncate">Trade Show - Global Expo</span>
                <span className="text-[9px] text-slate-400 font-semibold font-mono mt-0.5">EXP-0019</span>
              </div>
              <span className="text-[9px] font-bold text-orange-700 bg-orange-50 px-2 py-0.5 rounded border border-orange-200 shrink-0">● Pending</span>
            </div>
            <div className="flex items-center justify-between mt-3">
              <span className="text-[9px] font-bold text-slate-500 bg-slate-100 border border-slate-200 px-2 py-0.5 rounded uppercase">Marketing</span>
              <span className="text-xs font-black text-rose-600 font-mono">-$3,500.00</span>
            </div>
          </div>

          {/* Voucher 4 */}
          <div className="bg-slate-50/40 p-4 border border-slate-150 rounded-lg flex flex-col justify-between h-[115px] hover:bg-slate-100/10 transition-colors">
            <div className="flex items-start justify-between gap-2">
              <div className="flex flex-col min-w-0">
                <span className="text-xs font-bold text-slate-800 leading-tight truncate">Container Shipping - Hamburg</span>
                <span className="text-[9px] text-slate-400 font-semibold font-mono mt-0.5">EXP-0017</span>
              </div>
              <span className="text-[9px] font-bold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded border border-emerald-200 shrink-0">● Approved</span>
            </div>
            <div className="flex items-center justify-between mt-3">
              <span className="text-[9px] font-bold text-slate-500 bg-slate-100 border border-slate-200 px-2 py-0.5 rounded uppercase">Logistics</span>
              <span className="text-xs font-black text-rose-600 font-mono">-$8,800.00</span>
            </div>
          </div>

          {/* Voucher 5 */}
          <div className="bg-slate-50/40 p-4 border border-slate-150 rounded-lg flex flex-col justify-between h-[115px] hover:bg-slate-100/10 transition-colors">
            <div className="flex items-start justify-between gap-2">
              <div className="flex flex-col min-w-0">
                <span className="text-xs font-bold text-slate-800 leading-tight truncate">Office Utilities</span>
                <span className="text-[9px] text-slate-400 font-semibold font-mono mt-0.5">EXP-0018</span>
              </div>
              <span className="text-[9px] font-bold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded border border-emerald-200 shrink-0">● Approved</span>
            </div>
            <div className="flex items-center justify-between mt-3">
              <span className="text-[9px] font-bold text-slate-500 bg-slate-100 border border-slate-200 px-2 py-0.5 rounded uppercase">Utilities</span>
              <span className="text-xs font-black text-rose-600 font-mono">-$680.00</span>
            </div>
          </div>

        </div>
      </div>
    </div>
  );
}
