import React, { useState, useEffect } from 'react';
import html2pdf from 'html2pdf.js';
import {
  Boxes, LayoutDashboard, FileText, ShoppingCart, FileCheck, Box,
  Receipt, Users, Package, Warehouse, UserCog, Wallet, ShieldCheck,
  Menu, Globe, Moon, Sun, Bell, Command, ChevronRight, X, AlertCircle,
  Building2, Mail, Paperclip, Send, Loader2, User, Settings, HelpCircle,
  LogOut, ShoppingBag, Layers, ArrowLeftRight
} from 'lucide-react';

import Dashboard from './components/Dashboard';
import DocumentManager from './components/DocumentManager';
import ProformaInvoiceForm from './components/ProformaInvoiceForm';
import CommercialInvoiceForm from './components/CommercialInvoiceForm';
import PackingListForm from './components/PackingListForm';
import PurchaseOrderForm from './components/PurchaseOrderForm';
import LocalInvoiceForm from './components/LocalInvoiceForm';
import SellerForm from './components/SellerForm';
import SellerManager from './components/SellerManager';
import CustomerForm from './components/CustomerForm';
import CustomerManager from './components/CustomerManager';
import EmployeeForm from './components/EmployeeForm';
import EmployeeManager from './components/EmployeeManager';
import UserForm from './components/UserForm';
import UserManager from './components/UserManager';
import EmailSettings from './components/EmailSettings';
import ProductForm from './components/ProductForm';
import ProductManager from './components/ProductManager';
import ExpenseForm from './components/ExpenseForm';
import ExpenseManager from './components/ExpenseManager';
import PayrollForm from './components/PayrollForm';
import PayrollManager from './components/PayrollManager';
import PurchaseForm from './components/PurchaseForm';
import PurchaseManager from './components/PurchaseManager';
import RawMaterialForm from './components/RawMaterialForm';
import RawMaterialManager from './components/RawMaterialManager';
import MaterialIssueForm from './components/MaterialIssueForm';
import MaterialIssueManager from './components/MaterialIssueManager';
import MaterialSettlementModal from './components/MaterialSettlementModal';
import RawMaterialLedgerModal from './components/RawMaterialLedgerModal';
import StockAdjustmentForm from './components/StockAdjustmentForm';
import StockAdjustmentManager from './components/StockAdjustmentManager';
import PDFEditorModal from './components/PDFEditorModal';

import {
  ProformaInvoicePDF,
  CommercialInvoicePDF,
  PackingListPDF,
  PurchaseOrderPDF,
  LocalInvoicePDF,
  generateProformaInvoicePDF,
  generatePurchaseOrderPDF,
  generateCommercialInvoicePDF,
  generatePackingListPDF,
  generateLocalInvoicePDF,
  generateModernLocalInvoicePDF,
  generateMaterialIssuePDF
} from './components/PDFTemplates';
import { idbGet, idbSet, safeLocalStorageSet, saveDocuments, healLocalStorage } from './utils/storage';
import { formatLocalInvoiceFilename } from './utils/invoiceNumberGenerator';
import { compressBase64Image } from './utils/imageCompressor';

// Self-contained SMTPJS client implementation to prevent external CDN script loading failures due to ad-blockers
const EmailClient = {
  send: function (a) {
    return new Promise(function (resolve, reject) {
      a.nocache = Math.random();
      var d = JSON.stringify(a);
      EmailClient.ajax("https://smtpjs.com/v3/smtpjs.aspx", d, function (e) {
        resolve(e);
      });
    });
  },
  ajax: function (a, b, c) {
    var d = EmailClient.createCORSRequest("POST", a);
    if (!d) {
      c("CORS not supported");
      return;
    }
    d.setRequestHeader("Content-type", "application/x-www-form-urlencoded");
    d.onload = function () {
      var a = d.responseText;
      if (c) c(a);
    };
    d.onerror = function () {
      c("Network Connection Error occurred while relaying SMTP message.");
    };
    d.send(b);
  },
  createCORSRequest: function (a, b) {
    var c = new XMLHttpRequest();
    if ("withCredentials" in c) {
      c.open(a, b, true);
    } else if (typeof XDomainRequest !== "undefined") {
      c = new XDomainRequest();
      c.open(a, b);
    } else {
      c = null;
    }
    return c;
  }
};

export default function App() {
  const [activeTab, setActiveTab] = useState('dashboard');
  const [documents, setDocuments] = useState([]);
  const [currentForm, setCurrentForm] = useState(null); // { mode: 'create'|'edit', type: 'proforma'|..., data?: doc }
  const [activePDFDoc, setActivePDFDoc] = useState(null); // { type: 'proforma'|..., data: doc, action?: 'download'|'preview'|'print' }
  const [pdfEditorDoc, setPdfEditorDoc] = useState(null); // Document to open in floating signature PDF editor
  const [emailModal, setEmailModal] = useState(null); // { doc, to, subject, message }
  const [sendingEmail, setSendingEmail] = useState(false);
  const [sendingStep, setSendingStep] = useState(0); // 0: Idle, 1: Generating PDF, 2: Connecting, 3: Sending, 4: Done
  const [emailToast, setEmailToast] = useState(null); // { message }
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [darkMode, setDarkMode] = useState(false);
  const [userMenuOpen, setUserMenuOpen] = useState(false);
  const [theme, setTheme] = useState(() => {
    return localStorage.getItem('exporthub_theme') || 'emerald';
  });

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
    localStorage.setItem('exporthub_theme', theme);
  }, [theme]);

  useEffect(() => {
    if (!userMenuOpen) return;
    const handleClose = () => setUserMenuOpen(false);
    document.addEventListener('click', handleClose);
    return () => document.removeEventListener('click', handleClose);
  }, [userMenuOpen]);
  const [sellers, setSellers] = useState([]);
  const [customers, setCustomers] = useState([]);
  const [employees, setEmployees] = useState([]);
  const [users, setUsers] = useState([]);
  const [products, setProducts] = useState([]);
  const [expenses, setExpenses] = useState([]);
  const [payrolls, setPayrolls] = useState([]);
  const [purchases, setPurchases] = useState([]);
  const [rawMaterials, setRawMaterials] = useState([]);
  const [stockAdjustments, setStockAdjustments] = useState([]);

  useEffect(() => {
    const savedRaw = localStorage.getItem('exporthub_raw_materials');
    if (savedRaw) {
      try {
        setRawMaterials(JSON.parse(savedRaw));
      } catch (e) {
        console.error('Error loading raw materials', e);
      }
    } else {
      const seedRawMaterials = [
        { id: 'rm-1', code: 'RM-0001', name: 'Cotton Fabric 60-Inch', category: 'Fabric', purchaseUnit: 'ROLL', baseUnit: 'METERS', conversionFactor: 100, warehouseStock: 860.5, vendorStock: 139.5, lowStockThreshold: 150, costPerPurchaseUnit: 85, costPerBaseUnit: 0.85, defaultSupplier: 'Spotdeal Enterprises', status: 'Active', notes: '240 GSM combed cotton, 60-inch width' },
        { id: 'rm-2', code: 'RM-0002', name: 'Full Grain Vegetable Leather', category: 'Leather', purchaseUnit: 'BUNDLE', baseUnit: 'SQFT', conversionFactor: 50, warehouseStock: 215, vendorStock: 35, lowStockThreshold: 60, costPerPurchaseUnit: 175, costPerBaseUnit: 3.5, defaultSupplier: 'Global Exports Pvt Ltd', status: 'Active', notes: '1.6mm thickness, cognac brown finish' },
        { id: 'rm-3', code: 'RM-0003', name: 'Antique Brass Zipper #5', category: 'Metals & Hardware', purchaseUnit: 'BOX', baseUnit: 'PCS', conversionFactor: 200, warehouseStock: 740, vendorStock: 60, lowStockThreshold: 150, costPerPurchaseUnit: 60, costPerBaseUnit: 0.3, defaultSupplier: 'Spotdeal Enterprises', status: 'Active', notes: '8-inch antique brass teeth with puller' },
        { id: 'rm-4', code: 'RM-0004', name: 'Heavy Duty Nylon Stitching Thread', category: 'Thread & Yarn', purchaseUnit: 'BOX', baseUnit: 'CONES', conversionFactor: 12, warehouseStock: 38, vendorStock: 10, lowStockThreshold: 15, costPerPurchaseUnit: 36, costPerBaseUnit: 3, defaultSupplier: 'Global Exports Pvt Ltd', status: 'Active', notes: 'Bonded nylon 3-ply industrial thread' },
        { id: 'rm-5', code: 'RM-0005', name: '5-Ply Corrugated Master Carton', category: 'Packaging', purchaseUnit: 'BUNDLE', baseUnit: 'PCS', conversionFactor: 25, warehouseStock: 120, vendorStock: 0, lowStockThreshold: 50, costPerPurchaseUnit: 45, costPerBaseUnit: 1.8, defaultSupplier: 'Spotdeal Enterprises', status: 'Active', notes: 'Export grade moisture resistant master box' }
      ];
      setRawMaterials(seedRawMaterials);
      localStorage.setItem('exporthub_raw_materials', JSON.stringify(seedRawMaterials));
    }

    idbGet('exporthub_raw_materials').then((idbRaw) => {
      if (Array.isArray(idbRaw) && idbRaw.length > 0) {
        setRawMaterials(idbRaw);
      }
    }).catch(() => { });
  }, []);

  const saveRawMaterialsToLocalStorage = (newMaterials) => {
    setRawMaterials(newMaterials);
    safeLocalStorageSet('exporthub_raw_materials', newMaterials);
    idbSet('exporthub_raw_materials', newMaterials);
  };

  const [materialIssues, setMaterialIssues] = useState([]);
  const [settlingIssue, setSettlingIssue] = useState(null);
  const [ledgerMaterial, setLedgerMaterial] = useState(null);

  useEffect(() => {
    const savedIssues = localStorage.getItem('exporthub_material_issues');
    if (savedIssues) {
      try {
        setMaterialIssues(JSON.parse(savedIssues));
      } catch (e) {
        console.error('Error loading material issues', e);
      }
    } else {
      const seedIssues = [
        {
          id: 'iss-1',
          issueCode: 'ISS-0002',
          date: '2026-06-21',
          expectedReturnDate: '2026-06-30',
          vendorName: 'Artisan Crafts Workshop',
          vendorPhone: '+91 98311 22440',
          targetProductSku: 'SKU-0004',
          targetProductName: 'Leather Wallet Handmade',
          targetProductUnit: 'PCS',
          expectedOutputQty: 40,
          status: 'Issued',
          items: [
            { rawMaterialCode: 'RM-0002', materialName: 'Full Grain Vegetable Leather', baseUnit: 'SQFT', qty: 35, unitCost: 3.5 },
            { rawMaterialCode: 'RM-0001', materialName: 'Cotton Fabric 60-Inch', baseUnit: 'METERS', qty: 54.5, unitCost: 0.85 },
            { rawMaterialCode: 'RM-0003', materialName: 'Antique Brass Zipper #5', baseUnit: 'PCS', qty: 20, unitCost: 0.3 },
            { rawMaterialCode: 'RM-0004', materialName: 'Heavy Duty Nylon Stitching Thread', baseUnit: 'CONES', qty: 4, unitCost: 3 }
          ],
          totalValue: 186.83,
          notes: 'Use cotton lining inside wallet pockets; return leftover fabric cuts.'
        },
        {
          id: 'iss-2',
          issueCode: 'ISS-0001',
          date: '2026-06-18',
          expectedReturnDate: '2026-06-28',
          vendorName: 'Royal Stitchers Pvt Ltd',
          vendorPhone: '+91 98300 55112',
          targetProductSku: 'SKU-0001',
          targetProductName: 'Cotton Textile Roll',
          targetProductUnit: 'ROLL',
          expectedOutputQty: 25,
          status: 'Issued',
          items: [
            { rawMaterialCode: 'RM-0001', materialName: 'Cotton Fabric 60-Inch', baseUnit: 'METERS', qty: 85, unitCost: 0.85 },
            { rawMaterialCode: 'RM-0003', materialName: 'Antique Brass Zipper #5', baseUnit: 'PCS', qty: 40, unitCost: 0.3 },
            { rawMaterialCode: 'RM-0004', materialName: 'Heavy Duty Nylon Stitching Thread', baseUnit: 'CONES', qty: 6, unitCost: 3 }
          ],
          totalValue: 102.25,
          notes: 'Double-stitch seams with bonded nylon thread.'
        }
      ];
      setMaterialIssues(seedIssues);
      localStorage.setItem('exporthub_material_issues', JSON.stringify(seedIssues));
    }

    idbGet('exporthub_material_issues').then((idbIss) => {
      if (Array.isArray(idbIss) && idbIss.length > 0) {
        setMaterialIssues(idbIss);
      }
    }).catch(() => { });
  }, []);

  const saveMaterialIssuesToLocalStorage = (newIssues) => {
    setMaterialIssues(newIssues);
    safeLocalStorageSet('exporthub_material_issues', newIssues);
    idbSet('exporthub_material_issues', newIssues);
  };

  useEffect(() => {
    const savedAdjustments = localStorage.getItem('exporthub_stock_adjustments');
    if (savedAdjustments) {
      try {
        setStockAdjustments(JSON.parse(savedAdjustments));
      } catch (e) {
        console.error('Error loading stock adjustments', e);
      }
    } else {
      const seedAdjustments = [
        { id: 'adj-1', adjCode: 'ADJ-0005', date: '2026-06-22', productSku: 'SKU-0001', productName: 'Cotton Textile Roll', unit: 'ROLL', type: 'Addition', quantity: 50, previousStock: 270, newStock: 320, reason: 'Purchase Restock', warehouse: 'Main Warehouse', reference: 'PUR-0001', status: 'Applied', notes: 'Received bulk cotton textile shipment.' },
        { id: 'adj-2', adjCode: 'ADJ-0004', date: '2026-06-18', productSku: 'SKU-0004', productName: 'Leather Wallet Handmade', unit: 'PCS', type: 'Reduction', quantity: 7, previousStock: 15, newStock: 8, reason: 'Sample / Promotional', warehouse: 'Main Warehouse', reference: 'EXP-SHOW', status: 'Applied', notes: 'Dispatched sample pieces to European buyer.' },
        { id: 'adj-3', adjCode: 'ADJ-0003', date: '2026-06-14', productSku: 'SKU-0007', productName: 'Spice Gift Box Set', unit: 'BOX', type: 'Reduction', quantity: 4, previousStock: 10, newStock: 6, reason: 'Damaged Goods', warehouse: 'Kolkata Hub', reference: 'QC-0614', status: 'Applied', notes: 'Outer packaging damaged during handling.' },
        { id: 'adj-4', adjCode: 'ADJ-0002', date: '2026-06-10', productSku: 'SKU-0003', productName: 'Organic Tea Premium', unit: 'KG', type: 'Addition', quantity: 40, previousStock: 500, newStock: 540, reason: 'Physical Count Variance', warehouse: 'Main Warehouse', reference: 'AUD-Q2', status: 'Applied', notes: 'Reconciled surplus inventory during Q2 count.' },
        { id: 'adj-5', adjCode: 'ADJ-0001', date: '2026-06-05', productSku: 'SKU-0002', productName: 'Stainless Steel Sheet 304', unit: 'SHEET', type: 'Reduction', quantity: 5, previousStock: 90, newStock: 85, reason: 'Damaged Goods', warehouse: 'Main Warehouse', reference: 'QC-0605', status: 'Applied', notes: 'Surface scratch defects isolated from export batch.' }
      ];
      setStockAdjustments(seedAdjustments);
      localStorage.setItem('exporthub_stock_adjustments', JSON.stringify(seedAdjustments));
    }

    idbGet('exporthub_stock_adjustments').then((idbAdj) => {
      if (Array.isArray(idbAdj) && idbAdj.length > 0) {
        setStockAdjustments(idbAdj);
      }
    }).catch(() => { });
  }, []);

  const saveStockAdjustmentsToLocalStorage = (newAdjustments) => {
    setStockAdjustments(newAdjustments);
    safeLocalStorageSet('exporthub_stock_adjustments', newAdjustments);
    idbSet('exporthub_stock_adjustments', newAdjustments);
  };

  // Load documents, sellers, customers, employees, users, products, expenses and payrolls from localStorage on mount
  useEffect(() => {
    const savedPayrolls = localStorage.getItem('exporthub_payrolls');
    if (savedPayrolls) {
      try {
        setPayrolls(JSON.parse(savedPayrolls));
      } catch (e) {
        console.error('Error loading payrolls', e);
      }
    } else {
      const seedPayrolls = [
        { payCode: 'PAY-0018', month: '2026-06', employeeCode: 'EMP-0006', employeeName: 'Nina Petrova', employeeRole: 'HR Coordinator', employeeDepartment: 'HR', basic: 5500, allowance: 950, bonus: 500, deductions: 350, netPay: 6600, status: 'Pending' },
        { payCode: 'PAY-0016', month: '2026-08', employeeCode: 'EMP-0004', employeeName: 'Lisa Garcia', employeeRole: 'Warehouse Supervisor', employeeDepartment: 'Warehouse', basic: 4200, allowance: 700, bonus: 500, deductions: 350, netPay: 5050, status: 'Paid' },
        { payCode: 'PAY-0017', month: '2026-06', employeeCode: 'EMP-0005', employeeName: 'Tom Anderson', employeeRole: 'Sales Representative', employeeDepartment: 'Sales', basic: 3800, allowance: 600, bonus: 500, deductions: 350, netPay: 4550, status: 'Pending' },
        { payCode: 'PAY-0014', month: '2026-08', employeeCode: 'EMP-0002', employeeName: 'Emily Brown', employeeRole: 'Ops Lead', employeeDepartment: 'Operations', basic: 5800, allowance: 1000, bonus: 500, deductions: 350, netPay: 6950, status: 'Paid' },
        { payCode: 'PAY-0015', month: '2026-06', employeeCode: 'EMP-0003', employeeName: 'Raj Patel', employeeRole: 'Accountant', employeeDepartment: 'Finance', basic: 5200, allowance: 900, bonus: 500, deductions: 350, netPay: 6250, status: 'Paid' },
        { payCode: 'PAY-0012', month: '2026-05', employeeCode: 'EMP-0006', employeeName: 'Nina Petrova', employeeRole: 'HR Coordinator', employeeDepartment: 'HR', basic: 5500, allowance: 950, bonus: 500, deductions: 350, netPay: 6600, status: 'Paid' }
      ];
      setPayrolls(seedPayrolls);
      localStorage.setItem('exporthub_payrolls', JSON.stringify(seedPayrolls));
    }
  }, []);

  const savePayrollsToLocalStorage = (newPayrolls) => {
    setPayrolls(newPayrolls);
    safeLocalStorageSet('exporthub_payrolls', newPayrolls);
    idbSet('exporthub_payrolls', newPayrolls);
  };

  useEffect(() => {
    const savedPurchases = localStorage.getItem('exporthub_purchases');
    if (savedPurchases) {
      try {
        setPurchases(JSON.parse(savedPurchases));
      } catch (e) {
        console.error('Error loading purchases', e);
      }
    } else {
      const seedPurchases = [
        { id: 'pur-1', purchaseCode: 'PUR-0001', date: '2026-06-10', supplier: 'Global Exports Pvt Ltd', category: 'Raw Materials', amount: 4500.00, paymentMode: 'Bank', status: 'Paid', remarks: 'Bulk cotton rolls purchase for summer production.', items: [{ name: 'Cotton Textile Roll', qty: 50, price: 90 }], billAttachment: null },
        { id: 'pur-2', purchaseCode: 'PUR-0002', date: '2026-06-18', supplier: 'Orient Trading Co', category: 'Packaging Materials', amount: 1200.00, paymentMode: 'Card', status: 'Paid', remarks: 'Kraft boxes with branding stamp.', items: [{ name: 'Custom Kraft Boxes', qty: 200, price: 6 }], billAttachment: null },
        { id: 'pur-3', purchaseCode: 'PUR-0003', date: '2026-07-02', supplier: 'Spotdeal Enterprises', category: 'Inventory', amount: 3500.00, paymentMode: 'Bank', status: 'Pending', remarks: 'Awaiting delivery of brass fittings.', items: [{ name: 'Brass Hardware Fittings', qty: 50, price: 70 }], billAttachment: null },
        { id: 'pur-4', purchaseCode: 'PUR-0004', date: '2026-07-08', supplier: 'Local Wholesale Supplier', category: 'Others', amount: 800.00, paymentMode: 'Cash', status: 'Partially Paid', remarks: 'Office safety upgrades and cleaning tools.', items: [{ name: 'Safety Equipment Kits', qty: 10, price: 80 }], billAttachment: null }
      ];
      setPurchases(seedPurchases);
      localStorage.setItem('exporthub_purchases', JSON.stringify(seedPurchases));
    }
  }, []);

  const savePurchasesToLocalStorage = (newPurchases) => {
    setPurchases(newPurchases);
    safeLocalStorageSet('exporthub_purchases', newPurchases);
    idbSet('exporthub_purchases', newPurchases);
  };

  // Load documents, sellers, customers, employees, users, products and expenses from localStorage on mount
  useEffect(() => {
    const savedExpenses = localStorage.getItem('exporthub_expenses');
    if (savedExpenses) {
      try {
        setExpenses(JSON.parse(savedExpenses));
      } catch (e) {
        console.error('Error loading expenses', e);
      }
    } else {
      const seedExpenses = [
        { voucherNo: 'EXP-0021', date: '2026-06-16', title: 'Office Supplies', vendor: 'Staples Business', category: 'Office', mode: 'Cash', amount: 320.00, status: 'Approved' },
        { voucherNo: 'EXP-0020', date: '2026-06-15', title: 'Staff Travel', vendor: 'Various', category: 'Travel', mode: 'Card', amount: 1450.00, status: 'Approved' },
        { voucherNo: 'EXP-0019', date: '2026-06-12', title: 'Trade Show - Global Expo', vendor: 'Expo Organizers', category: 'Marketing', mode: 'Card', amount: 3500.00, status: 'Pending' },
        { voucherNo: 'EXP-0017', date: '2026-06-08', title: 'Container Shipping - Hamburg', vendor: 'Maersk Logistics', category: 'Logistics', mode: 'Bank', amount: 8800.00, status: 'Approved' },
        { voucherNo: 'EXP-0018', date: '2026-06-05', title: 'Office Utilities', vendor: 'City Power', category: 'Utilities', mode: 'Bank', amount: 680.00, status: 'Approved' },
        { voucherNo: 'EXP-0016', date: '2026-06-01', title: 'Warehouse Rent - June', vendor: 'Industrial Properties Ltd', category: 'Rent', mode: 'Bank', amount: 4200.00, status: 'Approved' },
        { voucherNo: 'EXP-0014', date: '2026-05-12', title: 'Air Freight - Urgent', vendor: 'DHL', category: 'Logistics', mode: 'Bank', amount: 3200.00, status: 'Approved' },
        { voucherNo: 'EXP-0015', date: '2026-05-05', title: 'Utilities', vendor: 'City Power', category: 'Utilities', mode: 'Bank', amount: 720.00, status: 'Approved' },
        { voucherNo: 'EXP-0013', date: '2026-05-01', title: 'Warehouse Rent', vendor: 'Industrial Properties Ltd', category: 'Rent', mode: 'Bank', amount: 4200.00, status: 'Approved' },
        { voucherNo: 'EXP-0012', date: '2026-04-22', title: 'Client Entertainment', vendor: 'Various', category: 'Travel', mode: 'Card', amount: 850.00, status: 'Approved' },
        { voucherNo: 'EXP-0011', date: '2026-04-03', title: 'Online Marketing', vendor: 'Google Ads', category: 'Marketing', mode: 'Card', amount: 1500.00, status: 'Approved' },
        { voucherNo: 'EXP-0010', date: '2026-04-01', title: 'Warehouse Rent', vendor: 'Industrial Properties Ltd', category: 'Rent', mode: 'Bank', amount: 4200.00, status: 'Approved' },
        { voucherNo: 'EXP-0009', date: '2026-03-18', title: 'Office Supplies', vendor: 'Staples', category: 'Office', mode: 'Cash', amount: 420.00, status: 'Approved' },
        { voucherNo: 'EXP-0008', date: '2026-03-10', title: 'Container Shipping', vendor: 'Maersk', category: 'Logistics', mode: 'Bank', amount: 7500.00, status: 'Approved' },
        { voucherNo: 'EXP-0007', date: '2026-03-01', title: 'Warehouse Rent', vendor: 'Industrial Properties Ltd', category: 'Rent', mode: 'Bank', amount: 4200.00, status: 'Approved' },
        { voucherNo: 'EXP-0006', date: '2026-02-20', title: 'Staff Travel', vendor: 'Airlines', category: 'Travel', mode: 'Card', amount: 1200.00, status: 'Approved' },
        { voucherNo: 'EXP-0005', date: '2026-02-15', title: 'Trade Show Booth', vendor: 'Expo Org', category: 'Marketing', mode: 'Card', amount: 2800.00, status: 'Approved' },
        { voucherNo: 'EXP-0004', date: '2026-02-01', title: 'Warehouse Rent', vendor: 'Industrial Properties Ltd', category: 'Rent', mode: 'Bank', amount: 4200.00, status: 'Approved' },
        { voucherNo: 'EXP-0003', date: '2026-01-12', title: 'Logistics - Sea Freight', vendor: 'Maersk', category: 'Logistics', mode: 'Bank', amount: 5200.00, status: 'Approved' },
        { voucherNo: 'EXP-0002', date: '2026-01-05', title: 'Office Utilities', vendor: 'City Power', category: 'Utilities', mode: 'Bank', amount: 680.00, status: 'Approved' },
        { voucherNo: 'EXP-0001', date: '2026-01-01', title: 'Warehouse Rent', vendor: 'Industrial Properties Ltd', category: 'Rent', mode: 'Bank', amount: 4200.00, status: 'Approved' }
      ];
      setExpenses(seedExpenses);
      localStorage.setItem('exporthub_expenses', JSON.stringify(seedExpenses));
    }
  }, []);

  const saveExpensesToLocalStorage = (newExpenses) => {
    setExpenses(newExpenses);
    safeLocalStorageSet('exporthub_expenses', newExpenses);
    idbSet('exporthub_expenses', newExpenses);
  };

  useEffect(() => {
    const savedProducts = localStorage.getItem('exporthub_products');
    if (savedProducts) {
      try {
        setProducts(JSON.parse(savedProducts));
      } catch (e) {
        console.error('Error loading products', e);
      }
    } else {
      const seedProducts = [
        {
          name: 'Cotton Textile Roll',
          sku: 'SKU-0001',
          hsCode: '5208.52',
          category: 'Textiles',
          unit: 'ROLL',
          cost: 85.00,
          salePrice: 145.00,
          status: 'Active',
          stock: 320,
          lowStockThreshold: 10
        },
        {
          name: 'Stainless Steel Sheet 304',
          sku: 'SKU-0002',
          hsCode: '7219.21',
          category: 'Metals',
          unit: 'SHEET',
          cost: 120.00,
          salePrice: 195.00,
          status: 'Active',
          stock: 85,
          lowStockThreshold: 10
        },
        {
          name: 'Organic Tea Premium',
          sku: 'SKU-0003',
          hsCode: '0902.30',
          category: 'Food & Beverage',
          unit: 'KG',
          cost: 18.00,
          salePrice: 42.00,
          status: 'Active',
          stock: 540,
          lowStockThreshold: 10
        },
        {
          name: 'Leather Wallet Handmade',
          sku: 'SKU-0004',
          hsCode: '4202.31',
          category: 'Accessories',
          unit: 'PCS',
          cost: 22.00,
          salePrice: 58.00,
          status: 'Active',
          stock: 8,
          lowStockThreshold: 15
        },
        {
          name: 'Brass Hardware Fittings',
          sku: 'SKU-0005',
          hsCode: '8302.41',
          category: 'Hardware',
          unit: 'SET',
          cost: 38.00,
          salePrice: 75.00,
          status: 'Active',
          stock: 215,
          lowStockThreshold: 10
        },
        {
          name: 'Handwoven Carpet 4x6',
          sku: 'SKU-0006',
          hsCode: '5701.90',
          category: 'Home Decor',
          unit: 'PCS',
          cost: 280.00,
          salePrice: 580.00,
          status: 'Active',
          stock: 45,
          lowStockThreshold: 10
        },
        {
          name: 'Spice Gift Box Set',
          sku: 'SKU-0007',
          hsCode: '0910.99',
          category: 'Food & Beverage',
          unit: 'BOX',
          cost: 28.00,
          salePrice: 65.00,
          status: 'Active',
          stock: 6,
          lowStockThreshold: 12
        },
        {
          name: 'Ceramic Vase Premium',
          sku: 'SKU-0008',
          hsCode: '6913.10',
          category: 'Home Decor',
          unit: 'PCS',
          cost: 45.00,
          salePrice: 98.00,
          status: 'Active',
          stock: 125,
          lowStockThreshold: 10
        }
      ];
      setProducts(seedProducts);
      localStorage.setItem('exporthub_products', JSON.stringify(seedProducts));
    }
  }, []);

  const saveProductsToLocalStorage = (newProducts) => {
    setProducts(newProducts);
    safeLocalStorageSet('exporthub_products', newProducts);
    idbSet('exporthub_products', newProducts);
  };

  useEffect(() => {
    const savedUsers = localStorage.getItem('exporthub_users');
    if (savedUsers) {
      try {
        setUsers(JSON.parse(savedUsers));
      } catch (e) {
        console.error('Error loading users', e);
      }
    } else {
      const seedUsers = [
        {
          name: 'Admin User',
          email: 'admin@exporthub.com',
          role: 'Admin',
          phone: '+1-555-0100',
          lastLogin: 'Never',
          joined: '28 Jun 2026',
          status: 'Active',
          password: 'adminpassword',
          permissions: { invoicing: true, operations: true, hr: true, admin: true }
        },
        {
          name: 'Sarah Chen',
          email: 'sarah@exporthub.com',
          role: 'Manager',
          phone: '+1-555-0101',
          lastLogin: 'Never',
          joined: '28 Jun 2026',
          status: 'Active',
          password: 'managerpassword',
          permissions: { invoicing: true, operations: true, hr: true, admin: false }
        },
        {
          name: 'Mike Ross',
          email: 'mike@exporthub.com',
          role: 'Accountant',
          phone: '+1-555-0102',
          lastLogin: 'Never',
          joined: '28 Jun 2026',
          status: 'Active',
          password: 'accountantpassword',
          permissions: { invoicing: true, operations: false, hr: false, admin: false }
        },
        {
          name: 'Priya Sharma',
          email: 'priya@exporthub.com',
          role: 'Staff',
          phone: '+1-555-0103',
          lastLogin: 'Never',
          joined: '28 Jun 2026',
          status: 'Active',
          password: 'staffpassword',
          permissions: { invoicing: true, operations: false, hr: false, admin: false }
        }
      ];
      setUsers(seedUsers);
      localStorage.setItem('exporthub_users', JSON.stringify(seedUsers));
    }
  }, []);

  const saveUsersToLocalStorage = (newUsers) => {
    setUsers(newUsers);
    safeLocalStorageSet('exporthub_users', newUsers);
    idbSet('exporthub_users', newUsers);
  };

  useEffect(() => {
    const savedEmployees = localStorage.getItem('exporthub_employees');
    if (savedEmployees) {
      try {
        setEmployees(JSON.parse(savedEmployees));
      } catch (e) {
        console.error('Error loading employees', e);
      }
    } else {
      const seedEmployees = [
        {
          name: 'David Wilson',
          code: 'EMP-0001',
          role: 'Sales Manager',
          department: 'Sales',
          status: 'Active',
          email: 'david@exporthub.com',
          mobile: '+1-555-2001',
          address: '456 Sales Blvd, New York, USA',
          joinedDate: '2022-03-15',
          basicSalary: 6500,
          allowance: 1200
        },
        {
          name: 'Emily Brown',
          code: 'EMP-0002',
          role: 'Ops Lead',
          department: 'Operations',
          status: 'Active',
          email: 'emily@exporthub.com',
          mobile: '+1-555-2002',
          address: '789 Ops Way, Chicago, USA',
          joinedDate: '2021-08-22',
          basicSalary: 5800,
          allowance: 1000
        },
        {
          name: 'Raj Patel',
          code: 'EMP-0003',
          role: 'Accountant',
          department: 'Finance',
          status: 'Active',
          email: 'raj@exporthub.com',
          mobile: '+1-555-2003',
          address: '101 Finance St, Boston, USA',
          joinedDate: '2023-01-10',
          basicSalary: 5200,
          allowance: 900
        },
        {
          name: 'Lisa Garcia',
          code: 'EMP-0004',
          role: 'Warehouse Supervisor',
          department: 'Warehouse',
          status: 'Active',
          email: 'lisa@exporthub.com',
          mobile: '+1-555-2004',
          address: '202 Logistics Ln, Miami, USA',
          joinedDate: '2022-11-05',
          basicSalary: 4200,
          allowance: 700
        },
        {
          name: 'Tom Anderson',
          code: 'EMP-0005',
          role: 'Sales Representative',
          department: 'Sales',
          status: 'Active',
          email: 'tom@exporthub.com',
          mobile: '+1-555-2005',
          address: '303 HR Ave, Houston, USA',
          joinedDate: '2022-03-15',
          basicSalary: 3800,
          allowance: 600
        },
        {
          name: 'Nina Petrova',
          code: 'EMP-0006',
          role: 'HR Coordinator',
          department: 'HR',
          status: 'Active',
          email: 'nina@exporthub.com',
          mobile: '+1-555-2006',
          address: '404 Tech Rd, Seattle, USA',
          joinedDate: '2022-04-12',
          basicSalary: 5500,
          allowance: 950
        }
      ];
      setEmployees(seedEmployees);
      localStorage.setItem('exporthub_employees', JSON.stringify(seedEmployees));
    }
  }, []);

  const saveEmployeesToLocalStorage = (newEmployees) => {
    setEmployees(newEmployees);
    safeLocalStorageSet('exporthub_employees', newEmployees);
    idbSet('exporthub_employees', newEmployees);
  };

  // Load documents, sellers and customers from localStorage on mount
  useEffect(() => {
    const savedCustomers = localStorage.getItem('exporthub_customers');
    if (savedCustomers) {
      try {
        setCustomers(JSON.parse(savedCustomers));
      } catch (e) {
        console.error('Error loading customers', e);
      }
    } else {
      const seedCustomers = [
        {
          name: 'SC SERENIA SRL',
          code: 'CUST-0001',
          status: 'Active',
          contactPerson: 'John Doe',
          email: 'john@serenia.ro',
          mobile: '+40 722 123 456',
          address: 'Strada Mihai Eminescu, Nr. 12, Sector 1',
          city: 'Bucharest',
          state: 'Bucharest',
          country: 'Romania',
          zipCode: '010011',
          vatGstin: 'RO12345678',
          stateCodeName: 'Romania (99)',
          portDischarge: 'Constanta Port, Romania',
          finalDestination: 'Bucharest, Romania'
        },
        {
          name: 'Orient Trading Co',
          code: 'CUST-0002',
          status: 'Active',
          contactPerson: 'Mei Chen',
          email: 'mei@orienttrading.cn',
          mobile: '+86 138 0013 8000',
          address: 'Room 502, Bund Trade Zone',
          city: 'Shanghai',
          state: 'Shanghai',
          country: 'China',
          zipCode: '200002',
          vatGstin: 'CN88888888',
          stateCodeName: 'China (99)',
          portDischarge: 'Shanghai Port, China',
          finalDestination: 'Shanghai, China'
        },
        {
          name: 'Domestic Retailers Pvt Ltd',
          code: 'CUST-0003',
          status: 'Active',
          contactPerson: 'Amit Sharma',
          email: 'amit@domesticretailers.com',
          mobile: '9810098100',
          address: '45, Nehru Place, New Delhi',
          city: 'New Delhi',
          state: 'Delhi',
          country: 'India',
          zipCode: '110019',
          vatGstin: '07AAAAA3333C3Z3',
          stateCodeName: 'Delhi (07)',
          portDischarge: 'N/A',
          finalDestination: 'New Delhi, India'
        }
      ];
      setCustomers(seedCustomers);
      localStorage.setItem('exporthub_customers', JSON.stringify(seedCustomers));
    }
  }, []);

  const saveCustomersToLocalStorage = (newCustomers) => {
    setCustomers(newCustomers);
    safeLocalStorageSet('exporthub_customers', newCustomers);
    idbSet('exporthub_customers', newCustomers);
  };

  // Load documents and sellers from localStorage on mount
  useEffect(() => {
    const savedSellers = localStorage.getItem('exporthub_sellers');
    if (savedSellers) {
      try {
        setSellers(JSON.parse(savedSellers));
      } catch (e) {
        console.error('Error loading sellers', e);
      }
    } else {
      const seedSellers = [
        {
          name: 'Spotdeal Enterprises',
          code: 'SELL-0001',
          status: 'Active',
          contactPerson: 'Priya Paul',
          email: 'spotdealenterprises@gmail.com',
          mobile: '9830098300',
          city: 'Kolkata',
          country: 'India',
          address: '12, Park Street, Kolkata - 700016',
          gstin: '19AAAAA0000A1Z5',
          iec: 'AAAAA0000A',
          adCode: '0123456',
          pan: 'ELHPP5387P',
          bankName: 'HDFC BANK',
          accountNo: '50200012345678',
          ifscCode: 'HDFC0000123',
          swiftCode: 'HDFCINBBXXX',
          branchName: 'Nehru Place, New Delhi',
          signature: 'data:image/gif;base64,R0lGODlhAQABAAD/ACwAAAAAAQABAAACADs=',
          stamp: 'data:image/gif;base64,R0lGODlhAQABAAD/ACwAAAAAAQABAAACADs='
        },
        {
          name: 'Global Exports Pvt Ltd',
          code: 'SELL-0002',
          status: 'Active',
          contactPerson: 'Rajesh Kumar',
          email: 'rajesh@globalexports.in',
          mobile: '9820098200',
          city: 'Mumbai',
          country: 'India',
          address: 'Plot No 102, Nariman Point, Mumbai - 400021',
          gstin: '27BBBBB1111B1Z6',
          iec: 'BBBBB1111B',
          adCode: '0654321',
          pan: 'BBBBB1111B',
          bankName: 'State Bank of India',
          accountNo: '10023456789',
          ifscCode: 'SBIN0000123',
          swiftCode: 'SBININBB123',
          branchName: 'Nariman Point, Mumbai',
          signature: '',
          stamp: ''
        },
        {
          name: 'Orient Trading Co',
          code: 'SELL-0003',
          status: 'Active',
          contactPerson: 'Mei Chen',
          email: 'mei@orienttrading.cn',
          mobile: '+86 138 0013 8000',
          city: 'Shanghai',
          country: 'China',
          address: 'Room 502, Bund Trade Zone, Shanghai, China',
          gstin: '',
          iec: '',
          adCode: '',
          pan: '',
          bankName: 'Bank of China',
          accountNo: '98765432100',
          ifscCode: 'BKCH0000123',
          swiftCode: 'BKCHCNBJXXX',
          branchName: 'Bund, Shanghai',
          signature: '',
          stamp: ''
        }
      ];
      setSellers(seedSellers);
      localStorage.setItem('exporthub_sellers', JSON.stringify(seedSellers));
    }
  }, []);

  const saveSellersToLocalStorage = (newSellers) => {
    setSellers(newSellers);
    safeLocalStorageSet('exporthub_sellers', newSellers);
    idbSet('exporthub_sellers', newSellers);
  };

  // Load documents from localStorage and IndexedDB on mount
  useEffect(() => {
    let hasLoaded = false;
    const savedDocs = localStorage.getItem('exporthub_docs');
    if (savedDocs) {
      try {
        const parsed = JSON.parse(savedDocs);
        if (Array.isArray(parsed) && parsed.length > 0) {
          setDocuments(parsed);
          hasLoaded = true;
        }
      } catch (e) {
        console.error('Error loading documents from local storage', e);
      }
    }

    // Load full-fidelity documents from IndexedDB
    idbGet('exporthub_docs').then((idbDocs) => {
      if (Array.isArray(idbDocs) && idbDocs.length > 0) {
        setDocuments(idbDocs);
      } else if (!hasLoaded) {
        // Seed dummy document if empty, to match the "1 total packages" / Draft in user reference
        const seed = [
          {
            id: 'seed-pl-1',
            docType: 'packing',
            pl_inv_number: 'PL-2026-0001',
            pl_inv_date: '2026-06-15',
            pl_s_name: 'Spotdeal Enterprises',
            pl_s_contact: 'Priya Paul',
            pl_s_email: 'spotdealenterprises@gmail.com',
            pl_s_address: '12, Park Street, Kolkata - 700016',
            pl_b_name: 'Global Trading Co.',
            pl_b_address: 'CUST-0001 - London, United Kingdom',
            pl_b_contact: 'John Smith',
            pl_b_mobile: '+44 20 7946 0958',
            pl_pre_carriage: 'Road',
            pl_vessel: 'Ever Given',
            pl_port_load: 'Mumbai Port (INBOM)',
            pl_port_discharge: 'London Gateway',
            pl_final_dest: 'London, UK',
            pl_origin: 'India',
            pl_destination: 'United Kingdom',
            pl_terms: 'CIF London',
            pl_s_gstin: '19ELHPP5387P1ZW',
            pl_s_iec: 'ELHPP5387P',
            pl_s_rex: 'INREXELHPP5387PEC029',
            pl_s_ad_code: '051012A',
            pl_lut: 'AD190226012959Q',
            pl_s_ifsc: 'HDFC0000123',
            totalQty: 120,
            totalNetWeight: 1080,
            totalGrossWeight: 1220,
            totalPackages: 12,
            status: 'Draft',
            signature: 'data:image/gif;base64,R0lGODlhAQABAAD/ACwAAAAAAQABAAACADs=',
            products: [
              { marks: 'GTC/01-12', pkgs: '12 Pallets', desc: 'Premium Basmati Rice', qty: 120, nwt: 1080, gwt: 1220 }
            ]
          }
        ];
        setDocuments(seed);
        saveDocuments(seed);
      }
    }).catch(err => {
      console.warn('Error reading documents from IndexedDB:', err);
    });

    // Run self-healing to reclaim space from existing oversized localStorage items
    healLocalStorage();
  }, []);

  // Save documents to IndexedDB & safe localStorage when modified
  const saveToLocalStorage = (newDocs) => {
    setDocuments(newDocs);
    saveDocuments(newDocs);
  };

  // Switch tabs & reset active form view
  const handleTabChange = (tabId) => {
    setActiveTab(tabId);
    setCurrentForm(null);
    setSidebarOpen(false);
  };

  // CRUD actions
  const handleNewDocument = (type) => {
    setCurrentForm({ mode: 'create', type, data: null });
  };

  const handleEditDocument = (doc) => {
    setCurrentForm({ mode: 'edit', type: doc.docType, data: doc });
  };

  const handleDeleteDocument = (id) => {
    if (confirm('Are you sure you want to delete this document?')) {
      const updated = documents.filter(doc => doc.id !== id);
      saveToLocalStorage(updated);
    }
  };

  const handleSaveForm = async (formData) => {
    try {
      let processedData = { ...formData };
      if (processedData.signature && processedData.signature.length > 40000) {
        try {
          processedData.signature = await compressBase64Image(processedData.signature);
        } catch (e) {
          console.warn('Error compressing signature during handleSaveForm:', e);
        }
      }

      let updated;
      let savedDoc;
      if (currentForm.mode === 'create') {
        savedDoc = {
          ...processedData,
          id: `${processedData.docType}-${Date.now()}`
        };
        updated = [savedDoc, ...documents];
      } else {
        savedDoc = { ...currentForm.data, ...processedData };
        updated = documents.map(doc => doc.id === currentForm.data.id ? savedDoc : doc);
      }
      saveToLocalStorage(updated);
      setCurrentForm(null);
    } catch (err) {
      console.error('Error in handleSaveForm:', err);
      setCurrentForm(null);
    }
  };

  // Sellers CRUD handlers
  const handleSaveSellerForm = async (formData) => {
    try {
      let processed = { ...formData };
      if (processed.signature && processed.signature.length > 40000) {
        try {
          processed.signature = await compressBase64Image(processed.signature);
        } catch (e) {
          console.warn('Seller signature compression fallback:', e);
        }
      }
      if (processed.stamp && processed.stamp.length > 40000) {
        try {
          processed.stamp = await compressBase64Image(processed.stamp);
        } catch (e) {
          console.warn('Seller stamp compression fallback:', e);
        }
      }

      let updated;
      if (currentForm.mode === 'create') {
        // Avoid duplicate codes
        if (sellers.some(s => s.code === processed.code)) {
          processed.code = `SELL-${Math.floor(1000 + Math.random() * 9000)}`;
        }
        updated = [processed, ...sellers];
      } else {
        updated = sellers.map(s => s.code === currentForm.data.code ? processed : s);
      }
      saveSellersToLocalStorage(updated);
      setCurrentForm(null);
    } catch (err) {
      console.error('Error in handleSaveSellerForm:', err);
      setCurrentForm(null);
    }
  };

  const handleDeleteSeller = (code) => {
    if (confirm('Are you sure you want to delete this seller profile?')) {
      const updated = sellers.filter(s => s.code !== code);
      saveSellersToLocalStorage(updated);
    }
  };

  // Customers CRUD handlers
  const handleSaveCustomerForm = (formData) => {
    let updated;
    if (currentForm.mode === 'create') {
      if (customers.some(c => c.code === formData.code)) {
        formData.code = `CUST-${Math.floor(1000 + Math.random() * 9000)}`;
      }
      updated = [formData, ...customers];
    } else {
      updated = customers.map(c => c.code === currentForm.data.code ? formData : c);
    }
    saveCustomersToLocalStorage(updated);
    setCurrentForm(null);
  };

  const handleDeleteCustomer = (code) => {
    if (confirm('Are you sure you want to delete this customer profile?')) {
      const updated = customers.filter(c => c.code !== code);
      saveCustomersToLocalStorage(updated);
    }
  };

  // Employees CRUD handlers
  const handleSaveEmployeeForm = (formData) => {
    let updated;
    if (currentForm.mode === 'create') {
      if (employees.some(e => e.code === formData.code)) {
        formData.code = `EMP-${Math.floor(1000 + Math.random() * 9000)}`;
      }
      updated = [formData, ...employees];
    } else {
      updated = employees.map(e => e.code === currentForm.data.code ? formData : e);
    }
    saveEmployeesToLocalStorage(updated);
    setCurrentForm(null);
  };

  const handleDeleteEmployee = (code) => {
    if (confirm('Are you sure you want to delete this employee profile?')) {
      const updated = employees.filter(e => e.code !== code);
      saveEmployeesToLocalStorage(updated);
    }
  };

  // Users CRUD handlers
  const handleSaveUserForm = (formData) => {
    let updated;
    if (currentForm.mode === 'create') {
      updated = [formData, ...users];
    } else {
      updated = users.map(u => u.email === currentForm.data.email ? formData : u);
    }
    saveUsersToLocalStorage(updated);
    setCurrentForm(null);
  };

  const handleDeleteUser = (email) => {
    if (confirm('Are you sure you want to delete this user profile?')) {
      const updated = users.filter(u => u.email !== email);
      saveUsersToLocalStorage(updated);
    }
  };

  // Products CRUD handlers
  const handleSaveProductForm = (formData) => {
    let updated;
    if (currentForm.mode === 'create') {
      if (products.some(p => p.sku === formData.sku)) {
        formData.sku = `SKU-${Math.floor(1000 + Math.random() * 9000)}`;
      }
      updated = [formData, ...products];
    } else {
      updated = products.map(p => p.sku === currentForm.data.sku ? formData : p);
    }
    saveProductsToLocalStorage(updated);
    setCurrentForm(null);
  };

  const handleDeleteProduct = (sku) => {
    if (confirm('Are you sure you want to delete this product catalog item?')) {
      const updated = products.filter(p => p.sku !== sku);
      saveProductsToLocalStorage(updated);
    }
  };

  // Expenses CRUD handlers
  const handleSaveExpenseForm = (formData) => {
    let updated;
    if (currentForm.mode === 'create') {
      if (expenses.some(e => e.voucherNo === formData.voucherNo)) {
        formData.voucherNo = `EXP-${Math.floor(1000 + Math.random() * 9000)}`;
      }
      updated = [formData, ...expenses];
    } else {
      updated = expenses.map(e => e.voucherNo === currentForm.data.voucherNo ? formData : e);
    }
    saveExpensesToLocalStorage(updated);
    setCurrentForm(null);
  };

  const handleDeleteExpense = (voucherNo) => {
    if (confirm('Are you sure you want to delete this expense record?')) {
      const updated = expenses.filter(e => e.voucherNo !== voucherNo);
      saveExpensesToLocalStorage(updated);
    }
  };

  // Payroll CRUD handlers
  const handleSavePayrollForm = (formData) => {
    let updated;
    if (currentForm.mode === 'create') {
      if (payrolls.some(p => p.payCode === formData.payCode)) {
        formData.payCode = `PAY-${Math.floor(1000 + Math.random() * 9000)}`;
      }
      updated = [formData, ...payrolls];
    } else {
      updated = payrolls.map(p => p.payCode === currentForm.data.payCode ? formData : p);
    }
    savePayrollsToLocalStorage(updated);
    setCurrentForm(null);
  };

  const handleDeletePayroll = (payCode) => {
    if (confirm('Are you sure you want to delete this payroll record?')) {
      const updated = payrolls.filter(p => p.payCode !== payCode);
      savePayrollsToLocalStorage(updated);
    }
  };

  // Purchases CRUD handlers (auto-credits Raw Materials or Finished Products when stockStatus === 'Received')
  const getPurchaseStockDeltas = (purchase) => {
    const rawDeltas = {};
    const productDeltas = {};
    if (!purchase || purchase.stockStatus !== 'Received' || !Array.isArray(purchase.items)) {
      return { rawDeltas, productDeltas };
    }
    purchase.items.forEach(item => {
      const baseQty = item.baseQty !== undefined
        ? (Number(item.baseQty) || 0)
        : (Number(item.qty) || 0) * (Number(item.conversionFactor) || 1);
      if (baseQty <= 0) return;

      if (item.rawMaterialCode) {
        rawDeltas[item.rawMaterialCode] = (rawDeltas[item.rawMaterialCode] || 0) + baseQty;
      } else if (item.productSku) {
        productDeltas[item.productSku] = (productDeltas[item.productSku] || 0) + baseQty;
      }
    });
    return { rawDeltas, productDeltas };
  };

  const applyPurchaseStockDiff = (oldPurchase, newPurchase) => {
    const oldDeltas = getPurchaseStockDeltas(oldPurchase);
    const newDeltas = getPurchaseStockDeltas(newPurchase);

    const allRawCodes = new Set([
      ...Object.keys(oldDeltas.rawDeltas),
      ...Object.keys(newDeltas.rawDeltas)
    ]);
    if (allRawCodes.size > 0) {
      const updatedRaw = rawMaterials.map(m => {
        if (!allRawCodes.has(m.code)) return m;
        const net = (newDeltas.rawDeltas[m.code] || 0) - (oldDeltas.rawDeltas[m.code] || 0);
        const nextStock = Math.max(0, Number(((Number(m.warehouseStock) || 0) + net).toFixed(2)));
        return { ...m, warehouseStock: nextStock };
      });
      saveRawMaterialsToLocalStorage(updatedRaw);
    }

    const allProdSkus = new Set([
      ...Object.keys(oldDeltas.productDeltas),
      ...Object.keys(newDeltas.productDeltas)
    ]);
    if (allProdSkus.size > 0) {
      const updatedProds = products.map(p => {
        if (!allProdSkus.has(p.sku)) return p;
        const net = (newDeltas.productDeltas[p.sku] || 0) - (oldDeltas.productDeltas[p.sku] || 0);
        const nextStock = Math.max(0, Math.round((Number(p.stock) || 0) + net));
        return { ...p, stock: nextStock };
      });
      saveProductsToLocalStorage(updatedProds);
    }
  };

  const handleSavePurchaseForm = (formData) => {
    try {
      let updated;
      if (currentForm.mode === 'create') {
        const savedDoc = {
          ...formData,
          id: `pur-${Date.now()}`
        };
        if (purchases.some(p => p.purchaseCode === formData.purchaseCode)) {
          savedDoc.purchaseCode = `PUR-${Math.floor(1000 + Math.random() * 9000)}`;
        }
        applyPurchaseStockDiff(null, savedDoc);
        updated = [savedDoc, ...purchases];
      } else {
        const oldDoc = currentForm.data;
        const nextDoc = { ...oldDoc, ...formData };
        applyPurchaseStockDiff(oldDoc, nextDoc);
        updated = purchases.map(p => p.id === oldDoc.id ? nextDoc : p);
      }
      savePurchasesToLocalStorage(updated);
      setCurrentForm(null);
    } catch (err) {
      console.error('Error in handleSavePurchaseForm:', err);
      setCurrentForm(null);
    }
  };

  const handleDeletePurchase = (id) => {
    const target = purchases.find(p => p.id === id);
    if (!target) return;

    const hasCreditedStock = target.stockStatus === 'Received' &&
      target.items?.some(i => i.rawMaterialCode || i.productSku);
    const msg = hasCreditedStock
      ? 'Are you sure you want to delete this purchase record? Stock credited from this purchase will be deducted back from inventory.'
      : 'Are you sure you want to delete this purchase record?';

    if (confirm(msg)) {
      if (hasCreditedStock) {
        applyPurchaseStockDiff(target, null);
      }
      const updated = purchases.filter(p => p.id !== id);
      savePurchasesToLocalStorage(updated);
    }
  };

  // Raw Materials CRUD handlers
  const handleSaveRawMaterialForm = (formData) => {
    let updated;
    if (currentForm.mode === 'create') {
      const savedMaterial = {
        ...formData,
        id: formData.id || `rm-${Date.now()}`
      };
      if (rawMaterials.some(m => m.code === savedMaterial.code)) {
        savedMaterial.code = `RM-${Math.floor(1000 + Math.random() * 9000)}`;
      }
      updated = [savedMaterial, ...rawMaterials];
    } else {
      updated = rawMaterials.map(m =>
        (m.id === currentForm.data.id || m.code === currentForm.data.code) ? { ...currentForm.data, ...formData } : m
      );
    }
    saveRawMaterialsToLocalStorage(updated);
    setCurrentForm(null);
  };

  const handleDeleteRawMaterial = (idOrCode) => {
    if (confirm('Are you sure you want to delete this raw material?')) {
      const updated = rawMaterials.filter(m => m.id !== idOrCode && m.code !== idOrCode);
      saveRawMaterialsToLocalStorage(updated);
    }
  };

  // Material Issues CRUD handlers (moves Raw Material stock between Warehouse and Vendor WIP)
  const getIssueStockMap = (issue) => {
    const map = {};
    if (!issue || issue.status !== 'Issued' || !Array.isArray(issue.items)) return map;
    issue.items.forEach(it => {
      if (!it.rawMaterialCode) return;
      const qty = Number(it.qty) || 0;
      if (qty > 0) {
        map[it.rawMaterialCode] = (map[it.rawMaterialCode] || 0) + qty;
      }
    });
    return map;
  };

  const applyMaterialIssueStockDiff = (oldIssue, newIssue) => {
    const oldMap = getIssueStockMap(oldIssue);
    const newMap = getIssueStockMap(newIssue);
    const allCodes = new Set([...Object.keys(oldMap), ...Object.keys(newMap)]);
    if (allCodes.size === 0) return;

    const updatedRaw = rawMaterials.map(m => {
      if (!allCodes.has(m.code)) return m;
      const netIssued = (newMap[m.code] || 0) - (oldMap[m.code] || 0);
      if (netIssued === 0) return m;
      const nextWh = Math.max(0, Number(((Number(m.warehouseStock) || 0) - netIssued).toFixed(2)));
      const nextVendor = Math.max(0, Number(((Number(m.vendorStock) || 0) + netIssued).toFixed(2)));
      return { ...m, warehouseStock: nextWh, vendorStock: nextVendor };
    });
    saveRawMaterialsToLocalStorage(updatedRaw);
  };

  const handleSaveMaterialIssueForm = (formData) => {
    let updated;
    if (currentForm.mode === 'create') {
      const savedIssue = {
        ...formData,
        id: formData.id || `iss-${Date.now()}`
      };
      if (materialIssues.some(i => i.issueCode === savedIssue.issueCode)) {
        savedIssue.issueCode = `ISS-${Math.floor(1000 + Math.random() * 9000)}`;
      }
      applyMaterialIssueStockDiff(null, savedIssue);
      updated = [savedIssue, ...materialIssues];
    } else {
      const oldIssue = currentForm.data;
      const nextIssue = { ...oldIssue, ...formData };
      applyMaterialIssueStockDiff(oldIssue, nextIssue);
      updated = materialIssues.map(i =>
        (i.id === oldIssue.id || i.issueCode === oldIssue.issueCode) ? nextIssue : i
      );
    }
    saveMaterialIssuesToLocalStorage(updated);
    setCurrentForm(null);
  };

  const handleDeleteMaterialIssue = (idOrCode) => {
    const target = materialIssues.find(i => i.id === idOrCode || i.issueCode === idOrCode);
    if (!target) return;

    const msg = target.status === 'Issued'
      ? 'Are you sure you want to delete this active Material Issue? Issued raw material quantities will be returned from Vendor WIP back to Warehouse Stock.'
      : target.status === 'Completed'
        ? 'Are you sure you want to delete this settled Material Issue? Received Finished Goods stock and returned raw materials from this settlement will be reverted.'
        : 'Are you sure you want to delete this Material Issue record?';

    if (confirm(msg)) {
      if (target.status === 'Issued') {
        applyMaterialIssueStockDiff(target, null);
      } else if (target.status === 'Completed' && target.settlement) {
        // Revert finished goods stock received
        if (target.settlement.receivedQty > 0 && target.settlement.receivedProductSku) {
          const updatedProds = products.map(p =>
            p.sku === target.settlement.receivedProductSku
              ? { ...p, stock: Math.max(0, (Number(p.stock) || 0) - (Number(target.settlement.receivedQty) || 0)) }
              : p
          );
          saveProductsToLocalStorage(updatedProds);
        }
        // Revert returned raw materials & restore net warehouse stock as if issue never happened
        const returnMap = {};
        (target.settlement.reconciliation || []).forEach(r => {
          if (r.rawMaterialCode) {
            returnMap[r.rawMaterialCode] = (returnMap[r.rawMaterialCode] || 0) + ((Number(r.issuedQty) || 0) - (Number(r.returnedQty) || 0));
          }
        });
        if (Object.keys(returnMap).length > 0) {
          const updatedRaw = rawMaterials.map(m => {
            const diff = returnMap[m.code];
            if (!diff) return m;
            return { ...m, warehouseStock: Math.max(0, Number(((Number(m.warehouseStock) || 0) + diff).toFixed(2))) };
          });
          saveRawMaterialsToLocalStorage(updatedRaw);
        }
      }
      const updated = materialIssues.filter(i => i.id !== target.id);
      saveMaterialIssuesToLocalStorage(updated);
    }
  };

  // Settle Vendor WIP, return leftover Raw Materials to Warehouse, and credit Finished Products stock
  const handleConfirmSettlement = (settlementData) => {
    const targetIssue = materialIssues.find(i => i.id === settlementData.issueId);
    if (!targetIssue || targetIssue.status !== 'Issued') {
      setSettlingIssue(null);
      return;
    }

    // 1. Update Raw Materials: clear issued qty from Vendor WIP, return leftover qty to Warehouse
    const issuedMap = {};
    const returnedMap = {};
    (settlementData.reconciliation || []).forEach(rec => {
      if (!rec.rawMaterialCode) return;
      issuedMap[rec.rawMaterialCode] = (issuedMap[rec.rawMaterialCode] || 0) + (Number(rec.issuedQty) || 0);
      returnedMap[rec.rawMaterialCode] = (returnedMap[rec.rawMaterialCode] || 0) + (Number(rec.returnedQty) || 0);
    });

    const updatedRaw = rawMaterials.map(m => {
      const issQty = issuedMap[m.code] || 0;
      const retQty = returnedMap[m.code] || 0;
      if (issQty === 0 && retQty === 0) return m;
      const nextWh = Math.max(0, Number(((Number(m.warehouseStock) || 0) + retQty).toFixed(2)));
      const nextWip = Math.max(0, Number(((Number(m.vendorStock) || 0) - issQty).toFixed(2)));
      return { ...m, warehouseStock: nextWh, vendorStock: nextWip };
    });
    saveRawMaterialsToLocalStorage(updatedRaw);

    // 2. Credit Finished Product Ready Stock if output quantity > 0
    if (settlementData.receivedQty > 0 && settlementData.receivedProductSku) {
      const updatedProds = products.map(p => {
        if (p.sku === settlementData.receivedProductSku) {
          return { ...p, stock: (Number(p.stock) || 0) + (Number(settlementData.receivedQty) || 0) };
        }
        return p;
      });
      saveProductsToLocalStorage(updatedProds);
    }

    // 3. Mark Material Issue Challan Completed with full settlement details
    const updatedIssues = materialIssues.map(iss => {
      if (iss.id !== targetIssue.id) return iss;
      return {
        ...iss,
        status: 'Completed',
        settlement: settlementData
      };
    });
    saveMaterialIssuesToLocalStorage(updatedIssues);
    setSettlingIssue(null);
  };

  const handlePrintMaterialIssueSlip = (issue) => {
    const pdf = generateMaterialIssuePDF(issue, sellers);
    pdf.save(`Material_Issue_${issue.issueCode || 'Challan'}.pdf`);
  };

  // Stock Adjustments CRUD handlers (syncs Raw Materials or Finished Products inventory automatically when Applied)
  const getAdjustmentDelta = (adj) => {
    if (!adj || adj.status !== 'Applied') return 0;
    const qty = Number(adj.quantity) || 0;
    return adj.type === 'Addition' ? qty : -qty;
  };

  const resolveAdjustmentTargetType = (adj) => {
    if (!adj) return 'finished';
    return adj.targetType || (String(adj.productSku || '').startsWith('RM-') ? 'raw' : 'finished');
  };

  const handleSaveStockAdjustmentForm = (formData) => {
    let updatedAdjustments;
    let updatedProducts = [...products];
    let updatedRawMaterials = [...rawMaterials];
    let productsChanged = false;
    let rawChanged = false;

    if (currentForm.mode === 'create') {
      const savedAdj = {
        ...formData,
        id: formData.id || `adj-${Date.now()}`
      };
      if (stockAdjustments.some(a => a.adjCode === savedAdj.adjCode)) {
        savedAdj.adjCode = `ADJ-${Math.floor(1000 + Math.random() * 9000)}`;
      }
      const delta = getAdjustmentDelta(savedAdj);
      const targetType = resolveAdjustmentTargetType(savedAdj);
      if (delta !== 0) {
        if (targetType === 'raw') {
          updatedRawMaterials = updatedRawMaterials.map(m => {
            if (m.code === savedAdj.productSku) {
              const prev = Number(m.warehouseStock) || 0;
              const next = Math.max(0, Number((prev + delta).toFixed(2)));
              savedAdj.previousStock = prev;
              savedAdj.newStock = next;
              rawChanged = true;
              return { ...m, warehouseStock: next };
            }
            return m;
          });
        } else {
          updatedProducts = updatedProducts.map(p => {
            if (p.sku === savedAdj.productSku) {
              const prev = Number(p.stock) || 0;
              const next = Math.max(0, prev + delta);
              savedAdj.previousStock = prev;
              savedAdj.newStock = next;
              productsChanged = true;
              return { ...p, stock: next };
            }
            return p;
          });
        }
      }
      updatedAdjustments = [savedAdj, ...stockAdjustments];
    } else {
      const oldAdj = currentForm.data;
      const oldDelta = getAdjustmentDelta(oldAdj);
      const newDelta = getAdjustmentDelta(formData);
      const oldTargetType = resolveAdjustmentTargetType(oldAdj);
      const newTargetType = resolveAdjustmentTargetType(formData);

      if (oldDelta !== 0) {
        if (oldTargetType === 'raw') {
          updatedRawMaterials = updatedRawMaterials.map(m => {
            if (m.code === oldAdj.productSku) {
              rawChanged = true;
              return { ...m, warehouseStock: Math.max(0, Number(((Number(m.warehouseStock) || 0) - oldDelta).toFixed(2))) };
            }
            return m;
          });
        } else {
          updatedProducts = updatedProducts.map(p => {
            if (p.sku === oldAdj.productSku) {
              productsChanged = true;
              return { ...p, stock: Math.max(0, (Number(p.stock) || 0) - oldDelta) };
            }
            return p;
          });
        }
      }

      if (newDelta !== 0) {
        if (newTargetType === 'raw') {
          updatedRawMaterials = updatedRawMaterials.map(m => {
            if (m.code === formData.productSku) {
              const prev = Number(m.warehouseStock) || 0;
              const next = Math.max(0, Number((prev + newDelta).toFixed(2)));
              formData.previousStock = prev;
              formData.newStock = next;
              rawChanged = true;
              return { ...m, warehouseStock: next };
            }
            return m;
          });
        } else {
          updatedProducts = updatedProducts.map(p => {
            if (p.sku === formData.productSku) {
              const prev = Number(p.stock) || 0;
              const next = Math.max(0, prev + newDelta);
              formData.previousStock = prev;
              formData.newStock = next;
              productsChanged = true;
              return { ...p, stock: next };
            }
            return p;
          });
        }
      }

      updatedAdjustments = stockAdjustments.map(a =>
        (a.id === oldAdj.id || a.adjCode === oldAdj.adjCode) ? { ...oldAdj, ...formData } : a
      );
    }

    if (productsChanged) saveProductsToLocalStorage(updatedProducts);
    if (rawChanged) saveRawMaterialsToLocalStorage(updatedRawMaterials);
    saveStockAdjustmentsToLocalStorage(updatedAdjustments);
    setCurrentForm(null);
  };

  const handleDeleteStockAdjustment = (id) => {
    const target = stockAdjustments.find(a => a.id === id || a.adjCode === id);
    if (!target) return;

    const msg = target.status === 'Applied'
      ? 'Are you sure you want to delete this stock adjustment? Its applied stock change will be reverted.'
      : 'Are you sure you want to delete this draft stock adjustment?';

    if (confirm(msg)) {
      const delta = getAdjustmentDelta(target);
      const targetType = resolveAdjustmentTargetType(target);
      if (delta !== 0) {
        if (targetType === 'raw') {
          const updatedRaw = rawMaterials.map(m => {
            if (m.code === target.productSku) {
              return { ...m, warehouseStock: Math.max(0, Number(((Number(m.warehouseStock) || 0) - delta).toFixed(2))) };
            }
            return m;
          });
          saveRawMaterialsToLocalStorage(updatedRaw);
        } else {
          const updatedProducts = products.map(p => {
            if (p.sku === target.productSku) {
              return { ...p, stock: Math.max(0, (Number(p.stock) || 0) - delta) };
            }
            return p;
          });
          saveProductsToLocalStorage(updatedProducts);
        }
      }
      const updated = stockAdjustments.filter(a => a.id !== target.id);
      saveStockAdjustmentsToLocalStorage(updated);
    }
  };

  // Generate & Download PDF (Supports actions: download, preview, print, email)
  const triggerPDFDownload = (doc, action = 'download') => {
    if (action === 'email') {
      const buyerName = doc.buyerName || doc.b_name || doc.pl_b_name || doc.ci_buyerName || doc.consigneeName || '';
      const cleanName = buyerName.split(' - ')[0].trim();

      const customer = customers.find(c =>
        c.name.toLowerCase().includes(cleanName.toLowerCase()) ||
        cleanName.toLowerCase().includes(c.name.toLowerCase())
      );

      const emailTo = customer ? customer.email || '' : '';
      const docNo = doc.inv_number || doc.ci_inv_number || doc.po_number || doc.pl_inv_number || 'document';
      const docTypeLabel = doc.docType === 'proforma' ? 'Proforma Invoice' :
        doc.docType === 'commercial' ? 'Commercial Invoice' :
          doc.docType === 'packing' ? 'Packing List' :
            doc.docType === 'local' ? 'Local Invoice' : 'Purchase Order';

      setEmailModal({
        doc,
        to: emailTo,
        cc: '',
        bcc: '',
        subject: `Document ${docNo} - ${docTypeLabel}`,
        message: `Dear ${cleanName || 'Customer'},\n\nPlease find attached the ${docTypeLabel} (${docNo}) for your reference.\n\nBest regards,\nExportHub Team`
      });
    } else {
      setActivePDFDoc({ type: doc.docType, data: doc, action });
    }
  };

  // Open Document in Floating Signature PDF Editor
  const handleOpenPdfEditor = (doc) => {
    setPdfEditorDoc(doc);
  };

  const handleSendEmail = async (e) => {
    e.preventDefault();
    if (!emailModal.to) {
      alert("Please specify a recipient email address.");
      return;
    }

    // Fetch SMTP settings
    const savedSmtp = localStorage.getItem('exporthub_smtp_settings');
    let smtpConfig = null;
    if (savedSmtp) {
      try {
        smtpConfig = JSON.parse(savedSmtp);
      } catch (e) {
        console.error("Error parsing SMTP settings", e);
      }
    }

    const isSmtpConfigured = smtpConfig && smtpConfig.smtpHost && smtpConfig.smtpPort && smtpConfig.username && smtpConfig.password && smtpConfig.fromEmail;

    if (!isSmtpConfigured) {
      // Fallback: Open default native mail client
      const to = encodeURIComponent(emailModal.to);
      const cc = emailModal.cc ? `&cc=${encodeURIComponent(emailModal.cc)}` : '';
      const bcc = emailModal.bcc ? `&bcc=${encodeURIComponent(emailModal.bcc)}` : '';
      const subject = encodeURIComponent(emailModal.subject);
      const body = encodeURIComponent(emailModal.message + "\n\n[Please attach the generated PDF manually]");

      window.location.href = `mailto:${to}?subject=${subject}&body=${body}${cc}${bcc}`;

      // Update document status to 'Sent' if draft
      const updatedDocs = documents.map(d => {
        if (d.id === emailModal.doc.id) {
          return { ...d, status: 'Sent' };
        }
        return d;
      });
      saveToLocalStorage(updatedDocs);

      const docNo = emailModal.doc.inv_number || emailModal.doc.ci_inv_number || emailModal.doc.po_number || emailModal.doc.pl_inv_number || 'document';
      const emailSentTo = emailModal.to;
      setEmailModal(null);

      setEmailToast({
        message: `Opened local mail client to send Document ${docNo} to ${emailSentTo}!`
      });
      setTimeout(() => setEmailToast(null), 4500);
      return;
    }

    // Real SMTP send using SMTPJS
    setSendingEmail(true);
    setSendingStep(1); // Generating PDF attachment

    const doc = emailModal.doc;
    const docNo = doc.inv_number || doc.ci_inv_number || doc.po_number || doc.pl_inv_number || 'document';
    const filename = doc.docType === 'proforma' ? `Proforma_Invoice_${docNo}.pdf` :
      doc.docType === 'commercial' ? `Export_Invoice_${docNo}.pdf` :
        doc.docType === 'packing' ? `Packing_List_${docNo}.pdf` :
          doc.docType === 'local' ? formatLocalInvoiceFilename(docNo) :
            `Purchase_Order_${docNo}.pdf`;

    let pdfDataUri;
    let element;
    if (doc.docType === 'proforma' || doc.docType === 'purchase' || doc.docType === 'commercial' || doc.docType === 'packing' || doc.docType === 'local') {
      const pdf = doc.docType === 'proforma'
        ? generateProformaInvoicePDF(doc)
        : doc.docType === 'purchase'
          ? generatePurchaseOrderPDF(doc)
          : doc.docType === 'commercial'
            ? generateCommercialInvoicePDF(doc, sellers)
            : doc.docType === 'local'
              ? generateLocalInvoicePDF(doc, sellers)
              : generatePackingListPDF(doc, sellers);
      pdfDataUri = pdf.output('datauristring');
    } else {
      // Compile PDF for other types using html2pdf
      element = document.getElementById('pdf-render-wrapper');
      if (!element) {
        alert("PDF wrapper element not found.");
        setSendingEmail(false);
        return;
      }

      const opt = {
        margin: [0, 0, 0, 0],
        filename: filename,
        image: { type: 'jpeg', quality: 1.0 },
        html2canvas: { scale: 3, useCORS: false, letterRendering: true },
        jsPDF: {
          unit: 'mm',
          format: 'a4',
          orientation: 'portrait',
          encryption: {
            userPassword: '',
            ownerPassword: 'gigabull_secure_pdf_2026',
            userPermissions: ['print']
          }
        }
      };

      element.style.display = 'block';
      pdfDataUri = await html2pdf().set(opt).from(element).output('datauristring');
      element.style.display = 'none';
    }

    if (element) element.style.display = 'none';
    setSendingStep(2); // Connecting to SMTP server

    setTimeout(() => {
      setSendingStep(3); // Transmitting payload data

      // Prepare attachment in SMTPJS format
      const attachmentsList = [{
        name: filename,
        path: pdfDataUri
      }];

      // Build config parameters
      const sendConfig = {
        Host: smtpConfig.smtpHost,
        Username: smtpConfig.username,
        Password: smtpConfig.password,
        To: emailModal.to,
        From: smtpConfig.fromEmail,
        Subject: emailModal.subject,
        Body: emailModal.message.replace(/\n/g, "<br>")
      };

      if (emailModal.cc) sendConfig.Cc = emailModal.cc;
      if (emailModal.bcc) sendConfig.Bcc = emailModal.bcc;
      sendConfig.Attachments = attachmentsList;

      EmailClient.send(sendConfig).then(message => {
        if (message === "OK") {
          setSendingStep(4); // Dispatched
          setTimeout(() => {
            setSendingEmail(false);
            const emailSentTo = emailModal.to;

            // Update document status to 'Sent' if draft
            const updatedDocs = documents.map(d => {
              if (d.id === emailModal.doc.id) {
                return { ...d, status: 'Sent' };
              }
              return d;
            });
            saveToLocalStorage(updatedDocs);

            setEmailModal(null);

            setEmailToast({
              message: `Real email successfully dispatched to ${emailSentTo} via SMTP!`
            });
            setTimeout(() => setEmailToast(null), 4500);
          }, 1000);
        } else {
          // SMTP dispatch failed (e.g. invalid server credentials)
          setSendingEmail(false);
          if (confirm(`SMTP Delivery Refused: ${message}\n\nWould you like to open your local default mail client (e.g. Outlook, Mail) to send the email instead?`)) {
            const to = encodeURIComponent(emailModal.to);
            const cc = emailModal.cc ? `&cc=${encodeURIComponent(emailModal.cc)}` : '';
            const bcc = emailModal.bcc ? `&bcc=${encodeURIComponent(emailModal.bcc)}` : '';
            const subject = encodeURIComponent(emailModal.subject);
            const body = encodeURIComponent(emailModal.message + "\n\n[Please attach the generated PDF manually]");

            window.location.href = `mailto:${to}?subject=${subject}&body=${body}${cc}${bcc}`;

            const updatedDocs = documents.map(d => {
              if (d.id === emailModal.doc.id) {
                return { ...d, status: 'Sent' };
              }
              return d;
            });
            saveToLocalStorage(updatedDocs);

            const docNo = emailModal.doc.inv_number || emailModal.doc.ci_inv_number || emailModal.doc.po_number || emailModal.doc.pl_inv_number || 'document';
            const emailSentTo = emailModal.to;
            setEmailModal(null);

            setEmailToast({
              message: `Opened local mail client to send Document ${docNo} to ${emailSentTo}!`
            });
            setTimeout(() => setEmailToast(null), 4500);
          }
        }
      }).catch(err => {
        console.error("SMTPJS send error:", err);
        setSendingEmail(false);
        if (confirm(`SMTP Connection Failed: ${err.message || err}\n\nWould you like to open your local default mail client (e.g. Outlook, Mail) to send the email instead?`)) {
          const to = encodeURIComponent(emailModal.to);
          const cc = emailModal.cc ? `&cc=${encodeURIComponent(emailModal.cc)}` : '';
          const bcc = emailModal.bcc ? `&bcc=${encodeURIComponent(emailModal.bcc)}` : '';
          const subject = encodeURIComponent(emailModal.subject);
          const body = encodeURIComponent(emailModal.message + "\n\n[Please attach the generated PDF manually]");

          window.location.href = `mailto:${to}?subject=${subject}&body=${body}${cc}${bcc}`;

          const updatedDocs = documents.map(d => {
            if (d.id === emailModal.doc.id) {
              return { ...d, status: 'Sent' };
            }
            return d;
          });
          saveToLocalStorage(updatedDocs);

          const docNo = emailModal.doc.inv_number || emailModal.doc.ci_inv_number || emailModal.doc.po_number || emailModal.doc.pl_inv_number || 'document';
          const emailSentTo = emailModal.to;
          setEmailModal(null);

          setEmailToast({
            message: `Opened local mail client to send Document ${docNo} to ${emailSentTo}!`
          });
          setTimeout(() => setEmailToast(null), 4500);
        }
      });

    }, 1000); // Server handshake delay

  };

  // Effect to process PDF generation
  useEffect(() => {
    if (activePDFDoc) {
      const docNo = activePDFDoc.data.inv_number || activePDFDoc.data.ci_inv_number || activePDFDoc.data.po_number || activePDFDoc.data.pl_inv_number || 'document';
      const filename = activePDFDoc.type === 'proforma' ? `Proforma_Invoice_${docNo}.pdf` :
        activePDFDoc.type === 'commercial' ? `Export_Invoice_${docNo}.pdf` :
          activePDFDoc.type === 'packing' ? `Packing_List_${docNo}.pdf` :
            activePDFDoc.type === 'local' ? formatLocalInvoiceFilename(docNo) :
              `Purchase_Order_${docNo}.pdf`;
      const action = activePDFDoc.action || 'download';

      if (activePDFDoc.type === 'proforma' || activePDFDoc.type === 'purchase' || activePDFDoc.type === 'commercial' || activePDFDoc.type === 'packing' || activePDFDoc.type === 'local') {
        // Use vector HD jsPDF for Proforma, Purchase Order, Commercial Invoice, Packing List, and Local Invoice
        const isModernLocal = activePDFDoc.type === 'local' && action === 'download-modern';
        const pdf = activePDFDoc.type === 'proforma'
          ? generateProformaInvoicePDF(activePDFDoc.data)
          : activePDFDoc.type === 'purchase'
            ? generatePurchaseOrderPDF(activePDFDoc.data)
            : activePDFDoc.type === 'commercial'
              ? generateCommercialInvoicePDF(activePDFDoc.data, sellers)
              : activePDFDoc.type === 'local'
                ? (isModernLocal
                  ? generateModernLocalInvoicePDF(activePDFDoc.data, sellers)
                  : generateLocalInvoicePDF(activePDFDoc.data, sellers))
                : generatePackingListPDF(activePDFDoc.data, sellers);

        if (action === 'download' || action === 'download-modern') {
          pdf.save(filename);
        } else if (action === 'preview') {
          const blobUrl = pdf.output('bloburl');
          window.open(blobUrl, '_blank');
        } else if (action === 'print') {
          const blobUrl = pdf.output('bloburl');
          const iframe = document.createElement('iframe');
          iframe.style.display = 'none';
          iframe.src = blobUrl;
          document.body.appendChild(iframe);
          iframe.contentWindow.focus();
          iframe.contentWindow.print();
          setTimeout(() => {
            document.body.removeChild(iframe);
          }, 3000);
        }
        setActivePDFDoc(null);
      } else {
        // Use html2pdf for other invoice types
        const timer = setTimeout(() => {
          const element = document.getElementById('pdf-render-wrapper');
          if (!element) {
            console.error("PDF wrapper element not found.");
            setActivePDFDoc(null);
            return;
          }

          const opt = {
            margin: [0, 0, 0, 0],
            filename: filename,
            image: { type: 'jpeg', quality: 1.0 },
            html2canvas: { scale: 3, useCORS: false, letterRendering: true },
            jsPDF: {
              unit: 'mm',
              format: 'a4',
              orientation: 'portrait',
              encryption: {
                userPassword: '',
                ownerPassword: 'gigabull_secure_pdf_2026',
                userPermissions: ['print']
              }
            }
          };

          // Render to hidden block and export
          element.style.display = 'block';

          if (action === 'download') {
            html2pdf().set(opt).from(element).save().then(() => {
              element.style.display = 'none';
              setActivePDFDoc(null);
            }).catch(err => {
              console.error("PDF generation failed:", err);
              element.style.display = 'none';
              setActivePDFDoc(null);
            });
          } else if (action === 'preview') {
            html2pdf().set(opt).from(element).output('bloburl').then((blobUrl) => {
              window.open(blobUrl, '_blank');
              element.style.display = 'none';
              setActivePDFDoc(null);
            }).catch(err => {
              console.error("PDF preview generation failed:", err);
              element.style.display = 'none';
              setActivePDFDoc(null);
            });
          } else if (action === 'print') {
            html2pdf().set(opt).from(element).output('bloburl').then((blobUrl) => {
              const iframe = document.createElement('iframe');
              iframe.style.display = 'none';
              iframe.src = blobUrl;
              document.body.appendChild(iframe);
              iframe.contentWindow.focus();
              iframe.contentWindow.print();

              setTimeout(() => {
                document.body.removeChild(iframe);
              }, 3000);

              element.style.display = 'none';
              setActivePDFDoc(null);
            }).catch(err => {
              console.error("PDF print generation failed:", err);
              element.style.display = 'none';
              setActivePDFDoc(null);
            });
          }
        }, 500); // Allow React half a second to mount the markup

        return () => clearTimeout(timer);
      }
    }
  }, [activePDFDoc]);

  // Aggregate Dashboard stats
  const getStats = () => {
    const totalDocs = documents.length;
    const completedDocs = documents.filter(d => d.status === 'Completed' || d.status === 'Paid').length;
    const pendingDocs = documents.filter(d => d.status === 'Pending' || d.status === 'Sent' || !d.status || d.status === 'Draft').length;

    // Sum packages from packing lists
    const totalPackages = documents
      .filter(d => d.docType === 'packing')
      .reduce((sum, d) => sum + (parseInt(d.totalPackages) || 0), 0);

    return { totalDocs, completedDocs, pendingDocs, totalPackages };
  };

  const stats = getStats();

  // Sidebar Items
  const sidebarSections = [
    {
      title: 'Overview',
      items: [
        { id: 'dashboard', label: 'Dashboard', icon: <LayoutDashboard className="h-4 w-4 shrink-0" /> }
      ]
    },
    {
      title: 'Invoices & Documents',
      items: [
        { id: 'proforma', label: 'Proforma Invoice', icon: <FileText className="h-4 w-4 shrink-0" /> },
        { id: 'purchase', label: 'Purchase Order', icon: <ShoppingCart className="h-4 w-4 shrink-0" /> },
        { id: 'commercial', label: 'Commercial Invoice', icon: <FileCheck className="h-4 w-4 shrink-0" /> },
        { id: 'packing', label: 'Packing List', icon: <Box className="h-4 w-4 shrink-0" /> },
        { id: 'local', label: 'Local Invoice', icon: <Receipt className="h-4 w-4 shrink-0" /> }
      ]
    },
    {
      title: 'Operations',
      items: [
        { id: 'customers', label: 'Customers', icon: <Users className="h-4 w-4 shrink-0" /> },
        { id: 'sellers', label: 'Sellers', icon: <Building2 className="h-4 w-4 shrink-0" /> },
        { id: 'raw-materials', label: 'Raw Materials', icon: <Layers className="h-4 w-4 shrink-0" /> },
        { id: 'purchases', label: 'Purchases', icon: <ShoppingBag className="h-4 w-4 shrink-0" /> },
        { id: 'material-issues', label: 'Material Issues', icon: <ArrowLeftRight className="h-4 w-4 shrink-0" /> },
        { id: 'products', label: 'Finished Products', icon: <Package className="h-4 w-4 shrink-0" /> },
        { id: 'stock', label: 'Stock Adjustments', icon: <Warehouse className="h-4 w-4 shrink-0" /> }
      ]
    },
    {
      title: 'Human Resources',
      items: [
        { id: 'employees', label: 'Employees', icon: <UserCog className="h-4 w-4 shrink-0" /> },
        { id: 'payroll', label: 'Payroll', icon: <Wallet className="h-4 w-4 shrink-0" /> },
        { id: 'expenses', label: 'Expenses', icon: <Boxes className="h-4 w-4 shrink-0" /> }
      ]
    },
    {
      title: 'Administration',
      items: [
        { id: 'users', label: 'Users', icon: <ShieldCheck className="h-4 w-4 shrink-0" /> },
        { id: 'email', label: 'Settings', icon: <Settings className="h-4 w-4 shrink-0" /> }
      ]
    }
  ];

  // Map Tab Names for Header Breadcrumbs
  const getTabLabel = (id) => {
    switch (id) {
      case 'dashboard': return 'Dashboard';
      case 'proforma': return 'Proforma Invoice';
      case 'purchase': return 'Purchase Order';
      case 'commercial': return 'Commercial Invoice';
      case 'packing': return 'Packing List';
      case 'local': return 'Local Invoice';
      case 'sellers': return 'Sellers';
      case 'customers': return 'Customers';
      case 'raw-materials': return 'Raw Materials';
      case 'purchases': return 'Purchases';
      case 'material-issues': return 'Material Issues';
      case 'products': return 'Finished Products';
      case 'stock': return 'Stock Adjustments';
      case 'employees': return 'Employees';
      case 'payroll': return 'Payroll';
      case 'expenses': return 'Expenses';
      case 'users': return 'Users';
      case 'email': return 'Settings';
      default: return 'Overview';
    }
  };

  return (
    <div className={`flex h-screen overflow-hidden ${darkMode ? 'dark bg-workspace-bg text-slate-100' : 'bg-workspace-light-bg text-slate-950'}`}>

      {/* 1. Left Sidebar - Desktop */}
      <div className="hidden lg:flex shrink-0">
        <aside className="flex flex-col h-full bg-sidebar text-emerald-100 w-[260px] border-r border-sidebar-border">
          {/* Sidebar Brand Logo */}
          <div className="flex items-center gap-2.5 h-16 px-5 border-b border-sidebar-border shrink-0">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-emerald-400 to-emerald-600 text-white shadow-sm shrink-0">
              <Boxes className="h-5 w-5" />
            </div>
            <div className="flex flex-col min-w-0">
              <span className="text-sm font-bold tracking-tight text-white leading-tight">ExportHub</span>
              <span className="text-[10px] text-emerald-400/80 uppercase tracking-wider font-semibold">ERP System</span>
            </div>
          </div>

          {/* Sidebar Menu items */}
          <nav className="flex-1 overflow-y-auto py-4 px-3 space-y-6 custom-scrollbar">
            {sidebarSections.map((sect, sIdx) => (
              <div key={sIdx}>
                <p className="px-2.5 mb-2 text-[10px] font-bold uppercase tracking-wider text-emerald-400/50">{sect.title}</p>
                <div className="space-y-0.5">
                  {sect.items.map((item) => {
                    const isActive = activeTab === item.id;
                    return (
                      <button
                        key={item.id}
                        disabled={item.disabled}
                        onClick={() => handleTabChange(item.id)}
                        className={`group w-full flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-sm font-medium transition-all ${item.disabled
                          ? 'opacity-40 cursor-not-allowed text-emerald-300/60'
                          : isActive
                            ? 'bg-sidebar-primary text-white shadow-xs font-semibold'
                            : 'text-emerald-100/85 hover:bg-sidebar-accent hover:text-white'
                          }`}
                      >
                        {item.icon}
                        <span className="flex-1 text-left truncate">{item.label}</span>
                        {!item.disabled && (
                          <ChevronRight className={`h-3.5 w-3.5 shrink-0 transition-opacity ${isActive ? 'opacity-100' : 'opacity-0 group-hover:opacity-60'}`} />
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>
            ))}
          </nav>

          {/* Sidebar Footer info */}
          <div className="px-4 py-4 border-t border-sidebar-border shrink-0">
            <div className="rounded-lg bg-sidebar-accent/60 p-3">
              <p className="text-xs font-bold text-white">ExportHub v1.0</p>
              <p className="text-[9px] text-emerald-400/65 mt-0.5">© 2026 Export Business Suite</p>
            </div>
          </div>
        </aside>
      </div>

      {/* 1b. Left Sidebar - Mobile sheet drawer */}
      {sidebarOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden bg-slate-900/60 backdrop-blur-xs">
          <aside className="flex flex-col h-full bg-sidebar text-emerald-100 w-[260px] animate-slide-right relative border-r border-sidebar-border">
            <button
              onClick={() => setSidebarOpen(false)}
              className="absolute top-4 right-4 text-emerald-300 hover:text-white"
            >
              <X className="h-5 w-5" />
            </button>

            <div className="flex items-center gap-2.5 h-16 px-5 border-b border-sidebar-border shrink-0">
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-emerald-400 to-emerald-600 text-white shadow-sm shrink-0">
                <Boxes className="h-5 w-5" />
              </div>
              <div className="flex flex-col min-w-0">
                <span className="text-sm font-bold tracking-tight text-white leading-tight">ExportHub</span>
                <span className="text-[10px] text-emerald-400/80 uppercase tracking-wider font-semibold">ERP System</span>
              </div>
            </div>

            <nav className="flex-1 overflow-y-auto py-4 px-3 space-y-6 custom-scrollbar">
              {sidebarSections.map((sect, sIdx) => (
                <div key={sIdx}>
                  <p className="px-2.5 mb-2 text-[10px] font-bold uppercase tracking-wider text-emerald-400/50">{sect.title}</p>
                  <div className="space-y-0.5">
                    {sect.items.map((item) => {
                      const isActive = activeTab === item.id;
                      return (
                        <button
                          key={item.id}
                          disabled={item.disabled}
                          onClick={() => handleTabChange(item.id)}
                          className={`group w-full flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-sm font-medium transition-all ${item.disabled
                            ? 'opacity-40 cursor-not-allowed text-emerald-300/60'
                            : isActive
                              ? 'bg-sidebar-primary text-white shadow-xs font-semibold'
                              : 'text-emerald-100/85 hover:bg-sidebar-accent hover:text-white'
                            }`}
                        >
                          {item.icon}
                          <span className="flex-1 text-left truncate">{item.label}</span>
                          {!item.disabled && <ChevronRight className="h-3.5 w-3.5" />}
                        </button>
                      );
                    })}
                  </div>
                </div>
              ))}
            </nav>

            <div className="px-4 py-4 border-t border-sidebar-border shrink-0">
              <div className="rounded-lg bg-sidebar-accent/60 p-3">
                <p className="text-xs font-bold text-white">ExportHub v1.0</p>
                <p className="text-[9px] text-emerald-400/65 mt-0.5">© 2026 Export Business Suite</p>
              </div>
            </div>
          </aside>
        </div>
      )}

      {/* 2. Main content container */}
      <div className="flex flex-1 flex-col min-w-0 overflow-hidden">

        {/* Header / Topbar */}
        <header className="sticky top-0 z-30 h-16 bg-white/80 dark:bg-slate-900/80 backdrop-blur-md border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-4 px-4 sm:px-6">
          <div className="flex items-center gap-3">
            <button
              onClick={() => setSidebarOpen(true)}
              className="p-1.5 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg lg:hidden"
            >
              <Menu className="h-5 w-5 text-slate-500" />
            </button>
            <div className="flex items-center gap-2 text-xs sm:text-sm font-medium text-slate-400">
              <span className="hidden sm:inline">ExportHub</span>
              <span className="hidden sm:inline">/</span>
              <span className="text-slate-700 dark:text-slate-200 font-semibold">{getTabLabel(activeTab)}</span>
            </div>
          </div>

          {/* Search box placeholder */}
          <div className="relative hidden md:flex flex-1 max-w-md mx-auto">
            <Command className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400 pointer-events-none" />
            <input
              type="text"
              placeholder="Search anything... ⌘K"
              className="w-full pl-9 pr-12 h-9 bg-slate-100 dark:bg-slate-800 border-0 rounded-lg text-xs focus:outline-none focus:ring-1 focus:ring-emerald-700 dark:focus:ring-emerald-500 placeholder-slate-400 text-slate-700 dark:text-slate-300"
            />
            <kbd className="absolute right-2.5 top-1/2 -translate-y-1/2 hidden lg:flex h-5 items-center gap-0.5 rounded border border-slate-200 bg-white px-1.5 text-[9px] font-mono text-slate-400">
              ⌘K
            </kbd>
          </div>

          {/* Top-right menu buttons */}
          <div className="flex items-center gap-1 sm:gap-2">
            <button
              className="p-2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 rounded-lg hidden sm:inline-flex"
              title="Language"
            >
              <Globe className="h-4.5 w-4.5" />
            </button>
            <button
              onClick={() => setDarkMode(!darkMode)}
              className="p-2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 rounded-lg"
              title="Toggle theme"
            >
              {darkMode ? <Sun className="h-4.5 w-4.5 text-amber-500" /> : <Moon className="h-4.5 w-4.5" />}
            </button>
            <button
              className="p-2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 rounded-lg relative"
              title="Notifications"
            >
              <Bell className="h-4.5 w-4.5" />
              <span className="absolute top-1.5 right-1.5 h-2 w-2 rounded-full bg-rose-500 ring-2 ring-white dark:ring-slate-900"></span>
            </button>

            {/* Profile Avatar Card */}
            <div className="relative border-l border-slate-200 dark:border-slate-800 pl-3 ml-1">
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  setUserMenuOpen(!userMenuOpen);
                }}
                className="flex items-center gap-2 text-left focus:outline-none select-none group/avatar"
              >
                <div className="h-8 w-8 rounded-full bg-gradient-to-br from-emerald-600 to-emerald-700 flex items-center justify-center text-white text-xs font-bold ring-1 ring-emerald-500 group-hover/avatar:ring-2 transition-all">
                  AU
                </div>
                <div className="hidden sm:flex flex-col items-start leading-none gap-0.5">
                  <span className="text-xs font-semibold text-slate-700 dark:text-slate-200 group-hover/avatar:text-emerald-700 dark:group-hover/avatar:text-emerald-400 transition-colors">Admin User</span>
                  <span className="text-[9px] text-slate-400 uppercase tracking-wider font-semibold">Administrator</span>
                </div>
              </button>

              {userMenuOpen && (
                <div className="absolute right-0 mt-2 w-64 rounded-xl shadow-xl bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-800 py-1.5 z-50 text-slate-800 dark:text-slate-200 animate-in fade-in slide-in-from-top-1 duration-100">
                  <div className="px-4 py-2.5">
                    <p className="text-sm font-semibold text-slate-900 dark:text-white">Admin User</p>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 truncate">admin@exporthub.com</p>
                  </div>
                  <div className="border-t border-slate-100 dark:border-slate-800/80 my-1"></div>
                  <button
                    onClick={() => {
                      setActiveTab('users');
                      setUserMenuOpen(false);
                    }}
                    className="w-full flex items-center gap-2.5 px-4 py-2 text-sm text-left hover:bg-slate-50 dark:hover:bg-slate-900/60 text-slate-700 dark:text-slate-200 transition-colors"
                  >
                    <User className="h-4 w-4 text-slate-400 dark:text-slate-500" />
                    <span>Profile</span>
                  </button>
                  <button
                    onClick={() => {
                      setActiveTab('email');
                      setUserMenuOpen(false);
                    }}
                    className="w-full flex items-center gap-2.5 px-4 py-2 text-sm text-left hover:bg-slate-50 dark:hover:bg-slate-900/60 text-slate-700 dark:text-slate-200 transition-colors"
                  >
                    <Settings className="h-4 w-4 text-slate-400 dark:text-slate-500" />
                    <span>Settings</span>
                  </button>
                  <button
                    onClick={() => {
                      alert('For help and support, please contact the IT Helpdesk at support@exporthub.com or consult the documentation.');
                      setUserMenuOpen(false);
                    }}
                    className="w-full flex items-center gap-2.5 px-4 py-2 text-sm text-left hover:bg-slate-50 dark:hover:bg-slate-900/60 text-slate-700 dark:text-slate-200 transition-colors"
                  >
                    <HelpCircle className="h-4 w-4 text-slate-400 dark:text-slate-500" />
                    <span>Help & Support</span>
                  </button>
                  <div className="border-t border-slate-100 dark:border-slate-800/80 my-1"></div>
                  <button
                    onClick={() => {
                      if (confirm('Are you sure you want to sign out?')) {
                        alert('You have successfully signed out! (Demo mode)');
                        setUserMenuOpen(false);
                      }
                    }}
                    className="w-full flex items-center gap-2.5 px-4 py-2 text-sm text-left hover:bg-rose-50 dark:hover:bg-rose-950/20 text-rose-600 dark:text-rose-400 transition-colors"
                  >
                    <LogOut className="h-4 w-4 text-rose-600 dark:text-rose-400" />
                    <span>Sign Out</span>
                  </button>
                </div>
              )}
            </div>
          </div>
        </header>

        {/* 3. Main content body */}
        <main className="flex-1 overflow-y-auto p-4 sm:p-6 lg:p-8 custom-scrollbar">
          <div className="max-w-[1500px] mx-auto">
            {currentForm ? (
              // Form view when creating/editing
              currentForm.type === 'sellers' ? (
                <SellerForm
                  initialData={currentForm.data}
                  onSave={handleSaveSellerForm}
                  onCancel={() => setCurrentForm(null)}
                />
              ) : currentForm.type === 'customers' ? (
                <CustomerForm
                  initialData={currentForm.data}
                  onSave={handleSaveCustomerForm}
                  onCancel={() => setCurrentForm(null)}
                />
              ) : currentForm.type === 'employees' ? (
                <EmployeeForm
                  initialData={currentForm.data}
                  onSave={handleSaveEmployeeForm}
                  onCancel={() => setCurrentForm(null)}
                />
              ) : currentForm.type === 'users' ? (
                <UserForm
                  initialData={currentForm.data}
                  onSave={handleSaveUserForm}
                  onCancel={() => setCurrentForm(null)}
                />
              ) : currentForm.type === 'products' ? (
                <ProductForm
                  initialData={currentForm.data}
                  onSave={handleSaveProductForm}
                  onCancel={() => setCurrentForm(null)}
                />
              ) : currentForm.type === 'expenses' ? (
                <ExpenseForm
                  initialData={currentForm.data}
                  onSave={handleSaveExpenseForm}
                  onCancel={() => setCurrentForm(null)}
                />
              ) : currentForm.type === 'payroll' ? (
                <PayrollForm
                  employeesList={employees}
                  initialData={currentForm.data}
                  onSave={handleSavePayrollForm}
                  onCancel={() => setCurrentForm(null)}
                />
              ) : currentForm.type === 'proforma' ? (
                <ProformaInvoiceForm
                  sellersList={sellers}
                  customersList={customers}
                  initialData={currentForm.data}
                  onSave={handleSaveForm}
                  onCancel={() => setCurrentForm(null)}
                />
              ) : currentForm.type === 'commercial' ? (
                <CommercialInvoiceForm
                  sellersList={sellers}
                  customersList={customers}
                  initialData={currentForm.data}
                  onSave={handleSaveForm}
                  onCancel={() => setCurrentForm(null)}
                />
              ) : currentForm.type === 'packing' ? (
                <PackingListForm
                  sellersList={sellers}
                  customersList={customers}
                  initialData={currentForm.data}
                  onSave={handleSaveForm}
                  onCancel={() => setCurrentForm(null)}
                />
              ) : currentForm.type === 'local' ? (
                <LocalInvoiceForm
                  sellersList={sellers}
                  customersList={customers}
                  documentsList={documents}
                  initialData={currentForm.data}
                  onSave={handleSaveForm}
                  onCancel={() => setCurrentForm(null)}
                />
              ) : currentForm.type === 'purchases' ? (
                <PurchaseForm
                  sellersList={sellers}
                  productsList={products}
                  rawMaterialsList={rawMaterials}
                  initialData={currentForm.data}
                  onSave={handleSavePurchaseForm}
                  onCancel={() => setCurrentForm(null)}
                />
              ) : currentForm.type === 'raw-materials' ? (
                <RawMaterialForm
                  sellersList={sellers}
                  initialData={currentForm.data}
                  onSave={handleSaveRawMaterialForm}
                  onCancel={() => setCurrentForm(null)}
                />
              ) : currentForm.type === 'material-issues' ? (
                <MaterialIssueForm
                  rawMaterialsList={rawMaterials}
                  productsList={products}
                  sellersList={sellers}
                  knownVendors={Array.from(new Set(materialIssues.map(i => i.vendorName).filter(Boolean)))}
                  initialData={currentForm.data}
                  onSave={handleSaveMaterialIssueForm}
                  onCancel={() => setCurrentForm(null)}
                />
              ) : currentForm.type === 'stock' ? (
                <StockAdjustmentForm
                  productsList={products}
                  rawMaterialsList={rawMaterials}
                  initialData={currentForm.data}
                  onSave={handleSaveStockAdjustmentForm}
                  onCancel={() => setCurrentForm(null)}
                />
              ) : (
                <PurchaseOrderForm
                  sellersList={sellers}
                  customersList={customers}
                  initialData={currentForm.data}
                  onSave={handleSaveForm}
                  onCancel={() => setCurrentForm(null)}
                />
              )
            ) : (
              // Manager/List/Dashboard views
              <>
                {activeTab === 'dashboard' && (
                  <Dashboard
                    setActiveTab={setActiveTab}
                    stats={stats}
                    onNewDocument={handleNewDocument}
                    documents={documents}
                    stockAdjustmentsCount={stockAdjustments.length}
                    products={products}
                    rawMaterials={rawMaterials}
                  />
                )}
                {activeTab === 'proforma' && (
                  <DocumentManager
                    type="proforma"
                    title="Proforma Invoice"
                    subtitle="Detailed preliminary invoices sent to international buyers"
                    documents={documents}
                    onNew={() => handleNewDocument('proforma')}
                    onEdit={handleEditDocument}
                    onDelete={handleDeleteDocument}
                    onGeneratePDF={triggerPDFDownload}
                    onOpenPdfEditor={handleOpenPdfEditor}
                  />
                )}
                {activeTab === 'purchase' && (
                  <DocumentManager
                    type="purchase"
                    title="Purchase Order"
                    subtitle="Formal vendor requests for importing items or raw goods"
                    documents={documents}
                    onNew={() => handleNewDocument('purchase')}
                    onEdit={handleEditDocument}
                    onDelete={handleDeleteDocument}
                    onGeneratePDF={triggerPDFDownload}
                    onOpenPdfEditor={handleOpenPdfEditor}
                  />
                )}
                {activeTab === 'commercial' && (
                  <DocumentManager
                    type="commercial"
                    title="Commercial Invoice"
                    subtitle="Official export billing documents for customs declaration"
                    documents={documents}
                    onNew={() => handleNewDocument('commercial')}
                    onEdit={handleEditDocument}
                    onDelete={handleDeleteDocument}
                    onGeneratePDF={triggerPDFDownload}
                    onOpenPdfEditor={handleOpenPdfEditor}
                  />
                )}
                {activeTab === 'packing' && (
                  <DocumentManager
                    type="packing"
                    title="Packing List"
                    subtitle="Detailed package details specifying weights and shipping dimensions"
                    documents={documents}
                    onNew={() => handleNewDocument('packing')}
                    onEdit={handleEditDocument}
                    onDelete={handleDeleteDocument}
                    onGeneratePDF={triggerPDFDownload}
                    onOpenPdfEditor={handleOpenPdfEditor}
                  />
                )}
                {activeTab === 'local' && (
                  <DocumentManager
                    type="local"
                    title="Local Invoice"
                    subtitle="GST Tax Invoices for domestic supply transactions"
                    documents={documents}
                    onNew={() => handleNewDocument('local')}
                    onEdit={handleEditDocument}
                    onDelete={handleDeleteDocument}
                    onGeneratePDF={triggerPDFDownload}
                    onOpenPdfEditor={handleOpenPdfEditor}
                  />
                )}
                {activeTab === 'sellers' && (
                  <SellerManager
                    sellers={sellers}
                    onNew={() => setCurrentForm({ mode: 'create', type: 'sellers', data: null })}
                    onEdit={(s) => setCurrentForm({ mode: 'edit', type: 'sellers', data: s })}
                    onDelete={handleDeleteSeller}
                  />
                )}
                {activeTab === 'customers' && (
                  <CustomerManager
                    customers={customers}
                    onNew={() => setCurrentForm({ mode: 'create', type: 'customers', data: null })}
                    onEdit={(c) => setCurrentForm({ mode: 'edit', type: 'customers', data: c })}
                    onDelete={handleDeleteCustomer}
                  />
                )}
                {activeTab === 'employees' && (
                  <EmployeeManager
                    employees={employees}
                    onNew={() => setCurrentForm({ mode: 'create', type: 'employees', data: null })}
                    onEdit={(e) => setCurrentForm({ mode: 'edit', type: 'employees', data: e })}
                    onDelete={handleDeleteEmployee}
                  />
                )}
                {activeTab === 'users' && (
                  <UserManager
                    users={users}
                    onNew={() => setCurrentForm({ mode: 'create', type: 'users', data: null })}
                    onEdit={(u) => setCurrentForm({ mode: 'edit', type: 'users', data: u })}
                    onDelete={handleDeleteUser}
                  />
                )}
                {activeTab === 'email' && (
                  <EmailSettings theme={theme} setTheme={setTheme} />
                )}
                {activeTab === 'raw-materials' && (
                  <RawMaterialManager
                    rawMaterials={rawMaterials}
                    onNew={() => setCurrentForm({ mode: 'create', type: 'raw-materials', data: null })}
                    onEdit={(m) => setCurrentForm({ mode: 'edit', type: 'raw-materials', data: m })}
                    onDelete={handleDeleteRawMaterial}
                    onViewLedger={(m) => setLedgerMaterial(m)}
                  />
                )}
                {activeTab === 'material-issues' && (
                  <MaterialIssueManager
                    issues={materialIssues}
                    onNew={() => setCurrentForm({ mode: 'create', type: 'material-issues', data: null })}
                    onEdit={(iss) => setCurrentForm({ mode: 'edit', type: 'material-issues', data: iss })}
                    onDelete={handleDeleteMaterialIssue}
                    onPrintSlip={handlePrintMaterialIssueSlip}
                    onSettle={(iss) => setSettlingIssue(iss)}
                  />
                )}
                {activeTab === 'products' && (
                  <ProductManager
                    products={products}
                    onNew={() => setCurrentForm({ mode: 'create', type: 'products', data: null })}
                    onEdit={(p) => setCurrentForm({ mode: 'edit', type: 'products', data: p })}
                    onDelete={handleDeleteProduct}
                  />
                )}
                {activeTab === 'expenses' && (
                  <ExpenseManager
                    expenses={expenses}
                    onNew={() => setCurrentForm({ mode: 'create', type: 'expenses', data: null })}
                    onEdit={(e) => setCurrentForm({ mode: 'edit', type: 'expenses', data: e })}
                    onDelete={handleDeleteExpense}
                  />
                )}
                {activeTab === 'payroll' && (
                  <PayrollManager
                    payrolls={payrolls}
                    onNew={() => setCurrentForm({ mode: 'create', type: 'payroll', data: null })}
                    onEdit={(p) => setCurrentForm({ mode: 'edit', type: 'payroll', data: p })}
                    onDelete={handleDeletePayroll}
                  />
                )}
                {activeTab === 'purchases' && (
                  <PurchaseManager
                    purchases={purchases}
                    onNew={() => setCurrentForm({ mode: 'create', type: 'purchases', data: null })}
                    onEdit={(p) => setCurrentForm({ mode: 'edit', type: 'purchases', data: p })}
                    onDelete={handleDeletePurchase}
                  />
                )}
                {activeTab === 'stock' && (
                  <StockAdjustmentManager
                    adjustments={stockAdjustments}
                    products={products}
                    rawMaterials={rawMaterials}
                    onNew={() => setCurrentForm({ mode: 'create', type: 'stock', data: null })}
                    onEdit={(a) => setCurrentForm({ mode: 'edit', type: 'stock', data: a })}
                    onDelete={handleDeleteStockAdjustment}
                  />
                )}
                {/* Placeholders for tabs not implemented yet */}
                {!['dashboard', 'proforma', 'purchase', 'commercial', 'packing', 'local', 'sellers', 'customers', 'raw-materials', 'material-issues', 'employees', 'users', 'email', 'products', 'stock', 'expenses', 'payroll', 'purchases'].includes(activeTab) && (
                  <div className="flex flex-col items-center justify-center p-12 text-center bg-white border border-slate-200 rounded-xl shadow-xs min-h-[300px]">
                    <AlertCircle className="h-10 w-10 text-emerald-600 mb-4" />
                    <h3 className="text-base font-bold text-slate-800 uppercase tracking-wider">Tab Under Development</h3>
                    <p className="text-xs text-slate-400 mt-2 max-w-sm">
                      The module for {activeTab.toUpperCase()} is planned in the upcoming version. Currently, all export invoicing, packing lists, and purchase order modules are fully functional!
                    </p>
                    <button
                      onClick={() => handleTabChange('dashboard')}
                      className="mt-6 px-4 py-2 bg-emerald-700 hover:bg-emerald-800 text-white font-medium text-xs rounded-lg transition-colors"
                    >
                      Back to Dashboard
                    </button>
                  </div>
                )}
              </>
            )}
          </div>
        </main>
      </div>

      {/* Hidden Portal: Renders PDF layouts dynamically for html2pdf execution */}
      <div style={{ display: 'none' }}>
        <div id="pdf-render-wrapper">
          {activePDFDoc && (
            activePDFDoc.type === 'proforma' ? <ProformaInvoicePDF doc={activePDFDoc.data} /> :
              activePDFDoc.type === 'commercial' ? <CommercialInvoicePDF doc={activePDFDoc.data} sellersList={sellers} /> :
                activePDFDoc.type === 'packing' ? <PackingListPDF doc={activePDFDoc.data} sellersList={sellers} /> :
                  activePDFDoc.type === 'local' ? <LocalInvoicePDF doc={activePDFDoc.data} /> :
                    activePDFDoc.type === 'purchase' ? <PurchaseOrderPDF doc={activePDFDoc.data} /> : null
          )}
        </div>
      </div>

      {/* Floating Signature PDF Editor Modal */}
      {pdfEditorDoc && (
        <PDFEditorModal
          doc={pdfEditorDoc}
          sellersList={sellers}
          onClose={() => setPdfEditorDoc(null)}
        />
      )}

      {/* Vendor Settlement & Finished Goods Receipt Modal */}
      {settlingIssue && (
        <MaterialSettlementModal
          issue={settlingIssue}
          productsList={products}
          onConfirm={handleConfirmSettlement}
          onCancel={() => setSettlingIssue(null)}
        />
      )}

      {/* Raw Material Stock Movement Ledger Modal */}
      {ledgerMaterial && (
        <RawMaterialLedgerModal
          material={ledgerMaterial}
          purchases={purchases}
          materialIssues={materialIssues}
          stockAdjustments={stockAdjustments}
          onClose={() => setLedgerMaterial(null)}
        />
      )}

      {/* Simulation Email Modal Overlay */}
      {emailModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4">
          <div className="bg-white dark:bg-card border border-slate-200 dark:border-border rounded-xl shadow-xl w-full max-w-lg overflow-hidden transition-all scale-100">
            {/* Header */}
            <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100 dark:border-border bg-slate-50 dark:bg-muted/40">
              <div className="flex items-center gap-2.5">
                <div className="p-2 bg-emerald-50 dark:bg-accent rounded-lg text-emerald-700 dark:text-primary">
                  <Mail className="h-5 w-5" />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-slate-800 dark:text-foreground uppercase tracking-wider">Send Document via Email</h3>
                  <p className="text-[10px] text-slate-400 dark:text-muted-foreground uppercase mt-0.5">Secure SMTP Dispatch Queue</p>
                </div>
              </div>
              <button
                onClick={() => !sendingEmail && setEmailModal(null)}
                className="p-1.5 hover:bg-slate-100 dark:hover:bg-accent text-slate-400 dark:text-muted-foreground rounded-lg transition-colors"
                disabled={sendingEmail}
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {/* Content / Form */}
            {sendingEmail ? (
              <div className="p-10 flex flex-col items-center justify-center text-center space-y-6">
                <div className="relative">
                  <div className="h-16 w-16 rounded-full border-4 border-emerald-100 dark:border-accent/40 border-t-emerald-600 dark:border-t-primary animate-spin"></div>
                  <Mail className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 h-6 w-6 text-emerald-600 dark:text-primary animate-pulse" />
                </div>
                <div className="space-y-2">
                  <h4 className="text-sm font-semibold text-slate-800 dark:text-foreground">
                    {sendingStep === 1 && "Generating PDF Attachment..."}
                    {sendingStep === 2 && "Connecting to Mail Server..."}
                    {sendingStep === 3 && "Transmitting Encrypted Payload..."}
                    {sendingStep === 4 && "Dispatched Successfully!"}
                  </h4>
                  <div className="w-48 h-1.5 bg-slate-100 dark:bg-muted rounded-full overflow-hidden mx-auto">
                    <div
                      className="h-full bg-emerald-600 dark:bg-primary transition-all duration-1000 ease-out"
                      style={{
                        width: sendingStep === 1 ? '25%' :
                          sendingStep === 2 ? '50%' :
                            sendingStep === 3 ? '75%' : '100%'
                      }}
                    ></div>
                  </div>
                  <p className="text-[10px] text-slate-400 dark:text-muted-foreground uppercase tracking-wider">
                    {sendingStep === 1 && "Rendering A4 Canvas elements..."}
                    {sendingStep === 2 && "Handshaking with spotdeal-smtp-inbound..."}
                    {sendingStep === 3 && "Sending MIME multipart body packets..."}
                    {sendingStep === 4 && "Server accepted message ID queue!"}
                  </p>
                </div>
              </div>
            ) : (
              <form onSubmit={handleSendEmail} className="p-6 space-y-4">
                {/* Recipient */}
                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-slate-500 dark:text-muted-foreground uppercase">Recipient Email</label>
                  <input
                    type="email"
                    required
                    value={emailModal.to}
                    onChange={(e) => setEmailModal({ ...emailModal, to: e.target.value })}
                    className="w-full text-sm px-3.5 py-2 border border-slate-200 dark:border-border rounded-lg bg-white dark:bg-input/30 text-slate-800 dark:text-foreground focus:outline-none focus:ring-1 focus:ring-emerald-500"
                    placeholder="name@company.com"
                  />
                </div>

                {/* CC & BCC (Optional) */}
                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-1.5">
                    <label className="text-xs font-semibold text-slate-500 dark:text-muted-foreground uppercase">CC <span className="text-[10px] text-slate-400 normal-case">(Optional)</span></label>
                    <input
                      type="email"
                      value={emailModal.cc}
                      onChange={(e) => setEmailModal({ ...emailModal, cc: e.target.value })}
                      className="w-full text-sm px-3.5 py-2 border border-slate-200 dark:border-border rounded-lg bg-white dark:bg-input/30 text-slate-800 dark:text-foreground focus:outline-none focus:ring-1 focus:ring-emerald-500"
                      placeholder="cc@company.com"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <label className="text-xs font-semibold text-slate-500 dark:text-muted-foreground uppercase">BCC <span className="text-[10px] text-slate-400 normal-case">(Optional)</span></label>
                    <input
                      type="email"
                      value={emailModal.bcc}
                      onChange={(e) => setEmailModal({ ...emailModal, bcc: e.target.value })}
                      className="w-full text-sm px-3.5 py-2 border border-slate-200 dark:border-border rounded-lg bg-white dark:bg-input/30 text-slate-800 dark:text-foreground focus:outline-none focus:ring-1 focus:ring-emerald-500"
                      placeholder="bcc@company.com"
                    />
                  </div>
                </div>

                {/* Subject */}
                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-slate-500 dark:text-muted-foreground uppercase">Subject</label>
                  <input
                    type="text"
                    required
                    value={emailModal.subject}
                    onChange={(e) => setEmailModal({ ...emailModal, subject: e.target.value })}
                    className="w-full text-sm px-3.5 py-2 border border-slate-200 dark:border-border rounded-lg bg-white dark:bg-input/30 text-slate-800 dark:text-foreground focus:outline-none focus:ring-1 focus:ring-emerald-500"
                    placeholder="Document subject"
                  />
                </div>

                {/* Body Message */}
                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-slate-500 dark:text-muted-foreground uppercase">Message Body</label>
                  <textarea
                    rows={4}
                    required
                    value={emailModal.message}
                    onChange={(e) => setEmailModal({ ...emailModal, message: e.target.value })}
                    className="w-full text-sm px-3.5 py-2 border border-slate-200 dark:border-border rounded-lg bg-white dark:bg-input/30 text-slate-800 dark:text-foreground focus:outline-none focus:ring-1 focus:ring-emerald-500 resize-none"
                    placeholder="Enter email content..."
                  />
                </div>

                {/* Mock Attachment Badge */}
                <div className="flex items-center gap-2 p-2.5 bg-slate-50 dark:bg-muted/40 border border-slate-100 dark:border-border rounded-lg text-slate-500 dark:text-muted-foreground">
                  <Paperclip className="h-4 w-4 text-emerald-600 dark:text-primary shrink-0" />
                  <span className="text-xs font-medium truncate flex-1">
                    {(() => {
                      const doc = emailModal.doc;
                      const docNo = doc.inv_number || doc.ci_inv_number || doc.po_number || doc.pl_inv_number || 'document';
                      return doc.docType === 'proforma' ? `Proforma_Invoice_${docNo}.pdf` :
                        doc.docType === 'commercial' ? `Export_Invoice_${docNo}.pdf` :
                          doc.docType === 'packing' ? `Packing_List_${docNo}.pdf` :
                            doc.docType === 'local' ? `Tax_Invoice_${docNo}.pdf` :
                              `Purchase_Order_${docNo}.pdf`;
                    })()}
                  </span>
                  <span className="text-[10px] bg-emerald-100 dark:bg-accent text-emerald-800 dark:text-primary px-2 py-0.5 rounded font-mono uppercase">PDF Attachment</span>
                </div>

                {/* Footer Controls */}
                <div className="flex items-center justify-end gap-3 pt-2 border-t border-slate-100 dark:border-border">
                  <button
                    type="button"
                    onClick={() => setEmailModal(null)}
                    className="px-4 py-2 border border-slate-200 dark:border-border rounded-lg text-slate-600 dark:text-muted-foreground hover:bg-slate-50 dark:hover:bg-accent text-xs font-semibold transition-colors"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="inline-flex items-center gap-1.5 px-4.5 py-2 bg-emerald-700 hover:bg-emerald-800 dark:bg-primary dark:hover:bg-primary/95 text-white dark:text-primary-foreground font-semibold text-xs rounded-lg shadow-sm transition-colors"
                  >
                    <Send className="h-3.5 w-3.5" />
                    Send Email
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}

      {/* Floating Success Toast Alert Notification */}
      {emailToast && (
        <div className="fixed bottom-5 right-5 z-50 animate-in fade-in-0 duration-300">
          <div className="flex items-center gap-3 bg-slate-900 dark:bg-card border border-emerald-500/30 dark:border-border text-white rounded-xl shadow-2xl p-4 max-w-md">
            <div className="p-2 bg-emerald-500/10 text-emerald-400 rounded-lg">
              <Mail className="h-5 w-5" />
            </div>
            <div className="flex-1">
              <p className="text-xs font-semibold text-emerald-400 uppercase tracking-wider">MIME Dispatch Successful</p>
              <p className="text-[11px] text-slate-300 dark:text-muted-foreground mt-0.5">{emailToast.message}</p>
            </div>
            <button
              onClick={() => setEmailToast(null)}
              className="p-1 hover:bg-slate-800 dark:hover:bg-accent rounded text-slate-400 hover:text-white"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>
      )}

    </div>
  );
}
