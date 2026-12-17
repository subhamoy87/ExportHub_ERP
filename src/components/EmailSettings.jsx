import React, { useState, useEffect } from 'react';
import { 
  Mail, Save, AlertTriangle, ShieldCheck, 
  History, Info, Check, X, Palette 
} from 'lucide-react';

export default function EmailSettings({ theme, setTheme }) {
  const [smtpHost, setSmtpHost] = useState('');
  const [smtpPort, setSmtpPort] = useState('');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [useSsl, setUseSsl] = useState(false);
  
  const [fromName, setFromName] = useState('');
  const [fromEmail, setFromEmail] = useState('');

  const [isSaved, setIsSaved] = useState(false);

  const themesList = [
    { id: 'emerald', name: 'Forest Emerald', desc: 'Original Green', sidebarColor: '#062e20', primaryColor: '#10b981' },
    { id: 'navy', name: 'Classic Navy', desc: 'Corporate Blue', sidebarColor: '#0f172a', primaryColor: '#3b82f6' },
    { id: 'purple', name: 'Royal Purple', desc: 'Creative Violet', sidebarColor: '#1e1b4b', primaryColor: '#8b5cf6' },
    { id: 'charcoal', name: 'Sleek Charcoal', desc: 'Minimalist Zinc', sidebarColor: '#18181b', primaryColor: '#6366f1' },
    { id: 'burgundy', name: 'Burgundy Wine', desc: 'Rose Accent', sidebarColor: '#4c0519', primaryColor: '#f43f5e' },
    { id: 'turquoise', name: 'Ocean Turquoise', desc: 'Turquoise Wave', sidebarColor: '#053733', primaryColor: '#40e0d0' },
    { id: 'orchid', name: 'Orchid Pink', desc: 'Vibrant Orchid', sidebarColor: '#2d0429', primaryColor: '#ed80e9' },
    { id: 'amber', name: 'Golden Amber', desc: 'Sunset Gold', sidebarColor: '#271804', primaryColor: '#ffc067' },
    { id: 'lime', name: 'Lime Zest', desc: 'Lime Olive', sidebarColor: '#1d2208', primaryColor: '#c6d765' }
  ];

  // Load saved settings on mount
  useEffect(() => {
    const saved = localStorage.getItem('exporthub_smtp_settings');
    if (saved) {
      try {
        const config = JSON.parse(saved);
        setSmtpHost(config.smtpHost || '');
        setSmtpPort(config.smtpPort || '');
        setUsername(config.username || '');
        setPassword(config.password || '');
        setUseSsl(config.useSsl || false);
        setFromName(config.fromName || '');
        setFromEmail(config.fromEmail || '');
      } catch (e) {
        console.error('Error loading SMTP settings', e);
      }
    }
  }, []);

  const handleSave = (e) => {
    if (e) e.preventDefault();

    const config = {
      smtpHost,
      smtpPort,
      username,
      password,
      useSsl,
      fromName,
      fromEmail
    };

    localStorage.setItem('exporthub_smtp_settings', JSON.stringify(config));
    setIsSaved(true);
    setTimeout(() => setIsSaved(false), 3000);
  };

  // Check if SMTP is configured (all critical fields are populated)
  const isConfigured = smtpHost && smtpPort && username && password && fromEmail;

  return (
    <div className="space-y-6 animate-fade-in text-slate-800 dark:text-slate-200">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="h-10 w-10 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-400 rounded-xl flex items-center justify-center border border-emerald-100 dark:border-emerald-900/30">
            <Palette className="h-5.5 w-5.5" />
          </div>
          <div>
            <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-slate-800 dark:text-slate-100">Settings</h1>
            <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-0.5">Manage your workspace themes and SMTP email configurations.</p>
          </div>
        </div>

        <div>
          <button
            onClick={handleSave}
            className="inline-flex items-center gap-1.5 bg-sidebar hover:bg-sidebar-accent text-white font-semibold text-xs px-4 py-2.5 rounded-lg shadow-sm border border-sidebar-border transition-colors cursor-pointer"
          >
            <Save className="h-4 w-4" />
            {isSaved ? 'Settings Saved!' : 'Save Settings'}
          </button>
        </div>
      </div>

      {/* SMTP Warn Card */}
      {!isConfigured && (
        <div className="bg-amber-50/50 dark:bg-amber-950/10 border border-amber-250 dark:border-amber-900/30 p-4 rounded-xl flex items-start gap-3 shadow-3xs">
          <AlertTriangle className="h-5 w-5 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
          <div className="space-y-1">
            <h3 className="text-xs font-bold text-amber-850 dark:text-amber-300 uppercase tracking-wider">SMTP is not configured</h3>
            <p className="text-xs text-amber-700 dark:text-amber-400 leading-relaxed max-w-4xl">
              Without SMTP, invoice sharing will invoke your local default mail client (e.g. Outlook) with details pre-filled. Configure SMTP below to support instant automated background email delivery with PDF attachments.
            </p>
          </div>
        </div>
      )}

      {/* Layout Split: Form/Theme on Left, Status Widgets on Right */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-start">
        
        {/* Left Column: Form & Theme */}
        <div className="lg:col-span-2 space-y-6">
          
          {/* Appearance & Themes */}
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800/80 rounded-xl shadow-2xs p-5 space-y-4">
            <div className="flex items-center gap-2 border-b border-slate-100 dark:border-slate-800 pb-2">
              <span className="inline-flex items-center justify-center h-6 w-6 bg-emerald-50 dark:bg-emerald-950/30 rounded text-emerald-700 dark:text-emerald-400">
                <Palette className="h-3.5 w-3.5" />
              </span>
              <div>
                <h3 className="text-sm font-bold text-slate-800 dark:text-slate-100">Appearance & Theme</h3>
                <p className="text-[10px] text-slate-400 dark:text-slate-500">Select a professional color theme for your workspace.</p>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3">
              {themesList.map((t) => {
                const isActive = theme === t.id;
                return (
                  <button
                    key={t.id}
                    onClick={() => setTheme(t.id)}
                    className={`flex items-center gap-3 p-3 rounded-lg border text-left transition-all hover:scale-[1.01] ${
                      isActive 
                        ? 'bg-emerald-50/30 dark:bg-emerald-950/20 border-emerald-500 ring-1 ring-emerald-500' 
                        : 'bg-white dark:bg-slate-950 border-slate-200 dark:border-slate-850 hover:border-slate-350 dark:hover:border-slate-700'
                    }`}
                  >
                    {/* Visual preview dot */}
                    <div className="flex -space-x-1 shrink-0">
                      <div className="h-4.5 w-4.5 rounded-full border border-white dark:border-slate-950 shadow-sm" style={{ backgroundColor: t.sidebarColor }}></div>
                      <div className="h-4.5 w-4.5 rounded-full border border-white dark:border-slate-950 shadow-sm" style={{ backgroundColor: t.primaryColor }}></div>
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-xs font-semibold text-slate-800 dark:text-slate-200 truncate">{t.name}</p>
                      <p className="text-[9px] text-slate-400 dark:text-slate-500 uppercase font-semibold">{t.desc}</p>
                    </div>
                    {isActive && (
                      <Check className="h-4 w-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                    )}
                  </button>
                );
              })}
            </div>
          </div>
          
          {/* SMTP Configuration Form */}
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800/80 rounded-xl shadow-2xs p-5 space-y-6">
            
            {/* SMTP config inputs */}
            <div className="space-y-4">
              <div className="flex items-center gap-2 border-b border-slate-100 dark:border-slate-800 pb-2">
                <span className="inline-flex items-center justify-center h-6 w-6 bg-emerald-50 dark:bg-emerald-950/30 rounded text-emerald-700 dark:text-emerald-400">
                  <Mail className="h-3.5 w-3.5" />
                </span>
                <div>
                  <h3 className="text-sm font-bold text-slate-800 dark:text-slate-100">SMTP Configuration</h3>
                  <p className="text-[10px] text-slate-400 dark:text-slate-500">Configure your email server for outbound message delivery.</p>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div className="sm:col-span-2">
                  <label className="block text-xs font-bold text-slate-500 dark:text-slate-400 uppercase mb-1">SMTP Host</label>
                  <input
                    type="text"
                    placeholder="smtp.gmail.com"
                    value={smtpHost}
                    onChange={(e) => setSmtpHost(e.target.value)}
                    className="w-full p-2.5 bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-lg text-sm text-slate-750 dark:text-slate-200 focus:outline-none focus:ring-1 focus:ring-emerald-600 dark:focus:ring-emerald-500 transition-shadow"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-500 dark:text-slate-400 uppercase mb-1">SMTP Port</label>
                  <input
                    type="text"
                    placeholder="587"
                    value={smtpPort}
                    onChange={(e) => setSmtpPort(e.target.value)}
                    className="w-full p-2.5 bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-lg text-sm text-slate-750 dark:text-slate-200 focus:outline-none focus:ring-1 focus:ring-emerald-600 dark:focus:ring-emerald-500 transition-shadow"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-xs font-bold text-slate-500 dark:text-slate-400 uppercase mb-1">Username</label>
                  <input
                    type="text"
                    placeholder="your@email.com"
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                    className="w-full p-2.5 bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-lg text-sm text-slate-750 dark:text-slate-200 focus:outline-none focus:ring-1 focus:ring-emerald-600 dark:focus:ring-emerald-500 transition-shadow"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-500 dark:text-slate-400 uppercase mb-1">Password</label>
                  <input
                    type="password"
                    placeholder="Enter password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="w-full p-2.5 bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-lg text-sm text-slate-750 dark:text-slate-200 focus:outline-none focus:ring-1 focus:ring-emerald-600 dark:focus:ring-emerald-500 transition-shadow"
                  />
                </div>
              </div>

              {/* SSL toggle */}
              <div className="flex items-center justify-between p-3 bg-slate-50 dark:bg-slate-950/40 border border-slate-100 dark:border-slate-800/80 rounded-lg">
                <div>
                  <span className="block text-xs font-bold text-slate-700 dark:text-slate-350 uppercase">Use SSL/TLS</span>
                  <span className="block text-[10px] text-slate-400 dark:text-slate-500 mt-0.5">Enable for port 465, disable for 587/25</span>
                </div>
                <button
                  type="button"
                  onClick={() => setUseSsl(!useSsl)}
                  className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none ${useSsl ? 'bg-emerald-600 dark:bg-emerald-500' : 'bg-slate-250 dark:bg-slate-800'}`}
                >
                  <span
                    className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow-md ring-0 transition duration-200 ease-in-out ${useSsl ? 'translate-x-5' : 'translate-x-0'}`}
                  />
                </button>
              </div>
            </div>

            {/* Sender identity */}
            <div className="space-y-4 pt-2">
              <h4 className="text-xs font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider border-b border-slate-100 dark:border-slate-800 pb-1.5">Sender Identity</h4>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold text-slate-500 dark:text-slate-400 uppercase mb-1">From Name</label>
                  <input
                    type="text"
                    placeholder="ExportHub"
                    value={fromName}
                    onChange={(e) => setFromName(e.target.value)}
                    className="w-full p-2.5 bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-lg text-sm text-slate-750 dark:text-slate-200 focus:outline-none focus:ring-1 focus:ring-emerald-600 dark:focus:ring-emerald-500 transition-shadow"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-500 dark:text-slate-400 uppercase mb-1">From Email</label>
                  <input
                    type="email"
                    placeholder="billing@exporthub.com"
                    value={fromEmail}
                    onChange={(e) => setFromEmail(e.target.value)}
                    className="w-full p-2.5 bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-lg text-sm text-slate-750 dark:text-slate-200 focus:outline-none focus:ring-1 focus:ring-emerald-600 dark:focus:ring-emerald-500 transition-shadow"
                  />
                </div>
              </div>
            </div>

            {/* Guide cheatsheet */}
            <div className="bg-slate-50 dark:bg-slate-950/40 p-4 border border-slate-150 dark:border-slate-800/80 rounded-lg space-y-2 text-[11px] text-slate-500 dark:text-slate-450">
              <h5 className="font-bold text-slate-755 dark:text-slate-350 flex items-center gap-1.5">
                <Info className="h-3.5 w-3.5 text-slate-455 dark:text-slate-500 shrink-0" /> Common SMTP settings:
              </h5>
              <ul className="list-disc pl-4.5 space-y-1 text-[10.5px]">
                <li><strong className="text-slate-600 dark:text-slate-400">Gmail</strong>: smtp.gmail.com, port 587, SSL off — use an App Password</li>
                <li><strong className="text-slate-600 dark:text-slate-400">Outlook/Office365</strong>: smtp.office365.com, port 587, SSL off</li>
                <li><strong className="text-slate-600 dark:text-slate-400">Yahoo</strong>: smtp.mail.yahoo.com, port 587, SSL off</li>
                <li><strong className="text-slate-600 dark:text-slate-400">SendGrid</strong>: smtp.sendgrid.net, port 587, user &quot;apikey&quot;</li>
              </ul>
            </div>

          </div>

        </div>

        {/* Right Column: Widgets */}
        <div className="space-y-6">
          
          {/* Card 1: Configuration Status */}
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800/80 rounded-xl shadow-2xs p-5 space-y-4">
            <h4 className="text-xs font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider border-b border-slate-100 dark:border-slate-800 pb-1.5 flex items-center gap-1.5">
              <ShieldCheck className="h-4 w-4 text-emerald-600 dark:text-emerald-450 shrink-0" /> Configuration Status
            </h4>
            
            <div className="space-y-3.5 text-xs">
              <div className="flex justify-between items-center text-slate-600 dark:text-slate-400 font-semibold">
                <span>SMTP Host</span>
                {smtpHost ? (
                  <Check className="h-4 w-4 text-emerald-500" />
                ) : (
                  <X className="h-4 w-4 text-slate-355 dark:text-slate-600" />
                )}
              </div>
              <div className="flex justify-between items-center text-slate-600 dark:text-slate-400 font-semibold">
                <span>Username</span>
                {username ? (
                  <Check className="h-4 w-4 text-emerald-500" />
                ) : (
                  <X className="h-4 w-4 text-slate-355 dark:text-slate-600" />
                )}
              </div>
              <div className="flex justify-between items-center text-slate-600 dark:text-slate-400 font-semibold">
                <span>Password</span>
                {password ? (
                  <Check className="h-4 w-4 text-emerald-500" />
                ) : (
                  <X className="h-4 w-4 text-slate-355 dark:text-slate-600" />
                )}
              </div>
              <div className="flex justify-between items-center text-slate-600 dark:text-slate-400 font-semibold">
                <span>From Email</span>
                {fromEmail ? (
                  <Check className="h-4 w-4 text-emerald-500" />
                ) : (
                  <X className="h-4 w-4 text-slate-355 dark:text-slate-600" />
                )}
              </div>

              <div className="flex justify-between items-center pt-2 border-t border-slate-100 dark:border-slate-800">
                <span className="font-bold text-slate-700 dark:text-slate-300 uppercase text-[10px]">Status</span>
                <span className={`px-2 py-0.5 rounded text-[10px] font-bold border ${
                  isConfigured 
                    ? 'text-emerald-700 dark:text-emerald-450 bg-emerald-50 dark:bg-emerald-950/30 border-emerald-250 dark:border-emerald-900/50' 
                    : 'text-amber-700 dark:text-amber-450 bg-amber-50 dark:bg-amber-950/20 border-amber-250 dark:border-amber-900/40'
                }`}>
                  {isConfigured ? 'Configured' : 'Not Configured'}
                </span>
              </div>
            </div>
          </div>

          {/* Card 2: Emails Sent count */}
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800/80 rounded-xl shadow-2xs p-5 space-y-4">
            <h4 className="text-xs font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider border-b border-slate-100 dark:border-slate-800 pb-1.5 flex items-center gap-1.5">
              <Mail className="h-4 w-4 text-emerald-600 dark:text-emerald-450 shrink-0" /> Emails Sent
            </h4>
            <div className="space-y-1.5">
              <p className="text-3xl font-bold text-slate-800 dark:text-slate-100 leading-tight">0</p>
              <p className="text-[10px] text-slate-400 dark:text-slate-500 font-bold uppercase tracking-wider">0 sent · 0 drafts · 0 failed</p>
            </div>
          </div>

        </div>

      </div>

      {/* Bottom Section: Email History */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800/80 rounded-xl shadow-2xs p-5 space-y-4">
        <h4 className="text-xs font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider border-b border-slate-100 dark:border-slate-800 pb-1.5 flex items-center gap-1.5">
          <History className="h-4.5 w-4.5 text-slate-450 dark:text-slate-500 shrink-0" /> Email History
        </h4>
        <p className="text-[10px] text-slate-450 dark:text-slate-500 font-bold uppercase tracking-wider">Recent emails sent from the ERP (last 50)</p>

        {/* History Empty State */}
        <div className="py-14 text-center space-y-3">
          <div className="inline-flex h-12 w-12 bg-slate-50 dark:bg-slate-950/40 text-slate-450 dark:text-slate-500 rounded-full items-center justify-center border border-slate-150 dark:border-slate-800">
            <Mail className="h-5 w-5" />
          </div>
          <div className="space-y-1">
            <p className="text-xs font-bold text-slate-750 dark:text-slate-300 uppercase tracking-wider">No emails sent yet</p>
            <p className="text-[10px] text-slate-400 dark:text-slate-500 font-semibold">Send an invoice via email to see the history here.</p>
          </div>
        </div>
      </div>

    </div>
  );
}
