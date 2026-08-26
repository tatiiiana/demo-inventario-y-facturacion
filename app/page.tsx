'use client';

import { FormEvent, useEffect, useMemo, useState } from 'react';

type ModuleMode = 'ambos' | 'facturacion' | 'inventario';
type ModalKind = 'factura' | 'producto' | 'pago' | 'cliente' | null;
type Invoice = { id: string; client: string; date: string; total: number; method: string; status: 'Pagada' | 'Pendiente' | 'Vencida'; details?:FiscalInvoiceDetails };
type Product = { id: string; name: string; category: string; stock: number; min: number; price: number; description?:string; cost?:number; barcode?:string; location?:string; sold?:number; image?:string };
type Payment = { id: string; client: string; date: string; amount: number; method: string; reference: string; operation?:'Pago'|'Cobro'; bank?:string };
type Client = { id: string; name: string; contact: string; purchases: number; balance: number; status: 'Activo' | 'Inactivo' };
type BusinessConfig = { companyName: string; currency: string; mode: ModuleMode; methods: string[]; warehouses: string[]; users: { name: string; role: string }[]; configured: boolean };

const defaultConfig: BusinessConfig = { companyName: '', currency: 'HNL', mode: 'ambos', methods: ['Transferencia', 'Depósito', 'Efectivo'], warehouses: ['Bodega principal'], users: [{ name: 'Administrador', role: 'Administrador' }], configured: false };

const nav = [
  { id: 'dashboard', label: 'Dashboard', icon: '▦', always: true },
  { id: 'facturacion', label: 'Facturación', icon: '▣', module: 'facturacion' },
  { id: 'inventario', label: 'Inventario', icon: '▤', module: 'inventario', badge: '3' },
  { id: 'pagos', label: 'Pagos y cobros', icon: '◈', always: true },
  { id: 'clientes', label: 'Clientes', icon: '◉', always: true },
  { id: 'reportes', label: 'Reportes', icon: '↗', always: true },
  { id: 'configuracion', label: 'Configuración', icon: '⚙', always: true },
];

const initialInvoices: Invoice[] = [
  { id: 'FAC-1048', client: 'Distribuidora El Sol', date: '24 ago 2026', total: 4850, method: 'Transferencia', status: 'Pagada' },
  { id: 'FAC-1047', client: 'Café Antigua', date: '23 ago 2026', total: 2250, method: 'Depósito', status: 'Pendiente' },
  { id: 'FAC-1046', client: 'María Fernanda López', date: '22 ago 2026', total: 1250, method: 'Efectivo', status: 'Pagada' },
  { id: 'FAC-1045', client: 'Hotel Jardín Real', date: '18 ago 2026', total: 6820, method: 'Transferencia', status: 'Vencida' },
];

const initialProducts: Product[] = [
  { id: 'PRD-001', name: 'Café molido premium', category: 'Alimentos', stock: 124, min: 20, price: 58 },
  { id: 'PRD-002', name: 'Vasos térmicos 16 oz', category: 'Desechables', stock: 6, min: 15, price: 12.5 },
  { id: 'PRD-003', name: 'Azúcar morena 1 lb', category: 'Alimentos', stock: 42, min: 12, price: 18 },
  { id: 'PRD-004', name: 'Filtros para café #4', category: 'Insumos', stock: 9, min: 18, price: 26 },
  { id: 'PRD-005', name: 'Leche de almendra', category: 'Bebidas', stock: 7, min: 10, price: 32 },
];

const initialPayments: Payment[] = [
  { id: 'REC-0612', client: 'María Fernanda López', date: '24 ago 2026', amount: 1250, method: 'Efectivo', reference: 'Caja #1', operation:'Cobro' },
  { id: 'REC-0611', client: 'Distribuidora El Sol', date: '24 ago 2026', amount: 4850, method: 'Transferencia', reference: 'TRX-847291', operation:'Cobro', bank:'BAC' },
  { id: 'REC-0610', client: 'Mercado Central', date: '22 ago 2026', amount: 3180, method: 'Depósito', reference: 'DEP-09128', operation:'Pago' },
];

const initialClients: Client[] = [
  { id: 'CLI-126', name: 'Distribuidora El Sol', contact: 'ventas@elsol.gt', purchases: 28450, balance: 0, status: 'Activo' },
  { id: 'CLI-125', name: 'Café Antigua', contact: '5558-9021', purchases: 18200, balance: 2250, status: 'Activo' },
  { id: 'CLI-124', name: 'Hotel Jardín Real', contact: 'compras@jardinreal.gt', purchases: 39680, balance: 6820, status: 'Activo' },
  { id: 'CLI-123', name: 'Mercado Central', contact: '5631-7780', purchases: 12100, balance: 0, status: 'Inactivo' },
];

const activities = [
  ['FAC-1048', 'Distribuidora El Sol', 'Factura pagada · Transferencia', '+ Q 4,850.00', 'blue'],
  ['INV-0284', 'Café molido premium', 'Entrada de 24 unidades', '124 uds.', 'green'],
  ['REC-0612', 'María Fernanda López', 'Cobro registrado · Efectivo', '+ Q 1,250.00', 'yellow'],
  ['INV-0283', 'Vasos térmicos 16 oz', 'Inventario bajo', '6 uds.', 'orange'],
];

let displayCurrency = 'HNL';
const money = (value: number) => new Intl.NumberFormat('es-GT', { style: 'currency', currency: displayCurrency }).format(value);

export default function Home() {
  const [showSetupPreview, setShowSetupPreview] = useState(true);
  const [config, setConfig] = useState<BusinessConfig>(defaultConfig);
  const [active, setActive] = useState('dashboard');
  const [mode, setMode] = useState<ModuleMode>('ambos');
  const [notice, setNotice] = useState('');
  const [query, setQuery] = useState('');
  const [modal, setModal] = useState<ModalKind>(null);
  const [invoices, setInvoices] = useState(initialInvoices);
  const [products, setProducts] = useState(initialProducts);
  const [payments, setPayments] = useState(initialPayments);
  const [clients, setClients] = useState(initialClients);
  const [hydrated, setHydrated] = useState(false);

  useEffect(() => {
    try {
      const saved = localStorage.getItem('gavrion-platform-data');
      if (saved) {
        const data = JSON.parse(saved);
        if (data.config) {
          const loadedConfig = { ...data.config, currency: ['HNL', 'USD'].includes(data.config.currency) ? data.config.currency : 'HNL' };
          setConfig(loadedConfig);
          setShowSetupPreview(!loadedConfig.configured);
        }
        if (data.mode) setMode(data.mode);
        if (data.invoices) setInvoices(data.invoices);
        if (data.products) setProducts(data.products);
        if (data.payments) setPayments(data.payments);
        if (data.clients) setClients(data.clients);
      }
    } catch { /* conserva los datos de demostración */ }
    setHydrated(true);
  }, []);

  useEffect(() => {
    if (hydrated) localStorage.setItem('gavrion-platform-data', JSON.stringify({ config, mode, invoices, products, payments, clients }));
  }, [hydrated, config, mode, invoices, products, payments, clients]);

  const visibleNav = nav.filter((item) => item.always || mode === 'ambos' || item.module === mode);
  const notify = (message: string) => { setNotice(message); window.setTimeout(() => setNotice(''), 2400); };
  const changeMode = (next: ModuleMode) => {
    setMode(next);
    if ((active === 'facturacion' && next === 'inventario') || (active === 'inventario' && next === 'facturacion')) setActive('dashboard');
    notify(`Plan cambiado a ${next === 'ambos' ? 'Facturación + Inventario' : next === 'facturacion' ? 'solo Facturación' : 'solo Inventario'}`);
  };
  displayCurrency = config.currency;

  if (showSetupPreview) return <SetupPreview initial={config} onComplete={(next) => { setConfig(next); setMode(next.mode); setShowSetupPreview(false); }} />;

  return (
    <main className="workspace">
      <aside className="sidebar">
        <div className="logo"><span className="logo-mark">G</span><div><strong>Gavrion</strong><small>GESTIÓN EMPRESARIAL</small></div></div>
        <button className="company" onClick={() => setActive('configuracion')}><span className="company-avatar">{(config.companyName || 'Gavrion').split(' ').slice(0,2).map((part) => part[0]).join('').toUpperCase()}</span><span><strong>{config.companyName || 'Empresa demostración'}</strong><small>{mode === 'ambos' ? '2 módulos activos' : '1 módulo activo'}</small></span><b>⌄</b></button>
        <nav className="nav" aria-label="Menú principal"><p>MENÚ PRINCIPAL</p>{visibleNav.map((item) => <button key={item.id} className={active === item.id ? 'active' : ''} onClick={() => setActive(item.id)}><span>{item.icon}</span>{item.label}{item.badge && mode !== 'facturacion' && <b>{item.badge}</b>}</button>)}</nav>
        <div className="sidebar-card"><span className="pulse" /><strong>Sistema local activo</strong><small>Los datos de esta demostración se conservan en este navegador.</small></div>
        <button className="user" onClick={() => notify('Perfil local seleccionado')}><span>AM</span><div><strong>Ana Morales</strong><small>Administradora</small></div><b>···</b></button>
      </aside>

      <section className="main">
        <header className="topbar">
          <div className="search"><span>⌕</span><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Buscar clientes, facturas o productos..." aria-label="Buscar" /><kbd>Ctrl K</kbd></div>
          <div className="top-actions"><button className="round" aria-label="Notificaciones" onClick={() => notify('3 productos requieren atención')}>○<i /></button></div>
        </header>

        <div className="view">
          {active === 'dashboard' && <Dashboard mode={mode} changeMode={changeMode} notify={notify} />}
          {active === 'facturacion' && <HondurasInvoicesView invoices={invoices} setInvoices={setInvoices} products={products} setProducts={setProducts} trackInventory={mode === 'ambos'} query={query} methods={config.methods} notify={notify} />}
          {active === 'inventario' && <AdvancedInventoryView products={products} setProducts={setProducts} query={query} warehouses={config.warehouses} notify={notify} />}
          {active === 'pagos' && <PaymentsView payments={payments} query={query} open={() => setModal('pago')} notify={notify} />}
          {active === 'clientes' && <ClientsView clients={clients} query={query} open={() => setModal('cliente')} notify={notify} />}
          {active === 'reportes' && <ReportsView mode={mode} notify={notify} />}
          {active === 'configuracion' && <SettingsPanel config={config} updateConfig={(next) => { setConfig(next); changeMode(next.mode); }} reconfigure={() => setShowSetupPreview(true)} notify={notify} />}
        </div>
      </section>
      {modal && <ConfiguredOperationModal kind={modal} methods={config.methods} currency={config.currency} close={() => setModal(null)} save={(data) => {
        if (modal === 'factura') setInvoices((rows) => [{ id: `FAC-${1049 + rows.length}`, client: data.client || 'Cliente general', date: '24 ago 2026', total: Number(data.amount) || 0, method: data.method || 'Efectivo', status: 'Pendiente' }, ...rows]);
        if (modal === 'producto') setProducts((rows) => [{ id: `PRD-${String(rows.length + 1).padStart(3, '0')}`, name: data.name || 'Nuevo producto', category: data.category || 'General', stock: Number(data.stock) || 0, min: Number(data.min) || 5, price: Number(data.price) || 0 }, ...rows]);
        if (modal === 'pago') setPayments((rows) => [{ id: `REC-${613 + rows.length}`, client: data.client || 'Cliente general', date: new Date().toLocaleString('es-HN'), amount: Number(data.amount) || 0, method: data.method || 'Efectivo', reference: data.reference || 'Sin referencia', operation:(data.operation as 'Pago'|'Cobro')||'Cobro', bank:data.method==='Transferencia'?(data.bank||'Sin banco'):undefined }, ...rows]);
        if (modal === 'cliente') setClients((rows) => [{ id: `CLI-${127 + rows.length}`, name: data.name || 'Nuevo cliente', contact: data.contact || 'Sin contacto', purchases: 0, balance: 0, status: 'Activo' }, ...rows]);
        notify('Registro guardado localmente'); setModal(null);
      }} />}
      {notice && <div className="toast" role="status"><span>✓</span>{notice}</div>}
    </main>
  );
}

function PageHeader({ kicker, title, description, action, onAction }: { kicker: string; title: string; description: string; action?: string; onAction?: () => void }) {
  return <div className="view-header"><div><span className="kicker">{kicker}</span><h1>{title}</h1><p>{description}</p></div>{action && <button className="page-action" onClick={onAction}><b>+</b>{action}</button>}</div>;
}

function SetupPreview({ initial, onComplete }: { initial: BusinessConfig; onComplete: (config: BusinessConfig) => void }) {
  const [step, setStep] = useState(0);
  const [draft, setDraft] = useState<BusinessConfig>({ ...initial, companyName: initial.companyName || 'Comercial Gavrion' });
  const [warehouse, setWarehouse] = useState('');
  const [userName, setUserName] = useState('');
  const items = [['Empresa', 'Identidad y datos del negocio'], ['Moneda', 'Formato para ventas y cobros'], ['Módulos', 'Facturación, inventario o ambos'], ['Métodos de cobro', 'Transferencia, depósito y efectivo'], ['Bodegas', 'Una o varias ubicaciones'], ['Usuarios', 'Accesos y responsabilidades']];
  const toggleMethod = (method: string) => setDraft((current) => ({ ...current, methods: current.methods.includes(method) ? current.methods.filter((item) => item !== method) : [...current.methods, method] }));
  const addWarehouse = () => { if (warehouse.trim()) { setDraft((current) => ({ ...current, warehouses: [...current.warehouses, warehouse.trim()] })); setWarehouse(''); } };
  const addUser = () => { if (userName.trim()) { setDraft((current) => ({ ...current, users: [...current.users, { name: userName.trim(), role: 'Operador' }] })); setUserName(''); } };
  const next = () => step < 5 ? setStep(step + 1) : onComplete({ ...draft, configured: true });
  const canContinue = step !== 0 || Boolean(draft.companyName.trim());
  return <main className="setup-preview">
    <section className="setup-intro">
      <div className="setup-brand"><span>G</span><strong>Gavrion</strong></div>
      <div className="setup-copy"><span className="setup-kicker">PLATAFORMA EMPRESARIAL MODULAR</span><h1>Un sistema que se adapta a cada empresa.</h1><p>Configura únicamente lo que el cliente necesita. Gavrion habilita automáticamente la versión correcta para comenzar.</p><div className="setup-badges"><span>● Configuración guiada</span><span>◈ Modular</span><span>⌁ Responsive</span></div></div>
      <small>Gavrion · Gestión clara, desde el primer día.</small>
    </section>
    <section className="setup-stage">
      <div className="setup-card">
        <header><span>PASO {step + 1} DE 6</span><b>{items[step][0]}</b><p>{items[step][1]}</p></header>
        <div className="setup-progress">{items.map((item, index) => <button key={item[0]} className={index === step ? 'active' : index < step ? 'done' : ''} onClick={() => index <= step && setStep(index)} aria-label={`Ir a ${item[0]}`}>{index < step ? '✓' : index + 1}</button>)}</div>
        <div className="setup-form">
          {step === 0 && <label>Nombre de la empresa<input autoFocus value={draft.companyName} onChange={(event) => setDraft({ ...draft, companyName: event.target.value })} placeholder="Ej. Comercial La Esperanza"/><small>Este nombre aparecerá en el menú y los documentos.</small></label>}
          {step === 1 && <div><p className="field-label">Moneda principal</p><div className="choice-grid currency-grid">{[['HNL','Lempira'],['USD','Dólar estadounidense']].map(([code,name]) => <button key={code} className={draft.currency === code ? 'selected' : ''} onClick={() => setDraft({ ...draft, currency: code })}><b>{code}</b><small>{name}</small><i>{draft.currency === code ? '✓' : ''}</i></button>)}</div></div>}
          {step === 2 && <div><p className="field-label">Versión contratada</p><div className="choice-grid module-grid">{([['facturacion','▣','Solo facturación','Facturas, clientes y cobros'],['inventario','▤','Solo inventario','Productos y existencias'],['ambos','◈','Sistema completo','Módulos relacionados']] as const).map(([mode,icon,title,detail]) => <button key={mode} className={draft.mode === mode ? 'selected' : ''} onClick={() => setDraft({ ...draft, mode })}><span>{icon}</span><b>{title}</b><small>{detail}</small><i>{draft.mode === mode ? '✓' : ''}</i></button>)}</div></div>}
          {step === 3 && <div><p className="field-label">Medios que acepta el negocio</p><div className="toggle-list">{['Transferencia','Depósito','Efectivo'].map((method) => <button key={method} onClick={() => toggleMethod(method)}><span><i>{method === 'Transferencia' ? '↗' : method === 'Depósito' ? '▰' : '●'}</i>{method}</span><b className={draft.methods.includes(method) ? 'on' : ''}><i/></b></button>)}</div><p className="field-help">Los cobros funcionan aunque la empresa no contrate facturación.</p></div>}
          {step === 4 && <div><p className="field-label">Bodegas o ubicaciones</p><div className="inline-add"><input value={warehouse} onChange={(event) => setWarehouse(event.target.value)} onKeyDown={(event) => { if (event.key === 'Enter') { event.preventDefault(); addWarehouse(); } }} placeholder="Nombre de la bodega"/><button onClick={addWarehouse}>Agregar</button></div><div className="tag-list">{draft.warehouses.map((item, index) => <span key={`${item}-${index}`}>▤ {item}<button onClick={() => setDraft({ ...draft, warehouses: draft.warehouses.filter((_, i) => i !== index) })}>×</button></span>)}</div></div>}
          {step === 5 && <div><p className="field-label">Usuarios iniciales</p><div className="inline-add"><input value={userName} onChange={(event) => setUserName(event.target.value)} onKeyDown={(event) => { if (event.key === 'Enter') { event.preventDefault(); addUser(); } }} placeholder="Nombre del usuario"/><button onClick={addUser}>Agregar</button></div><div className="user-list">{draft.users.map((user, index) => <div key={`${user.name}-${index}`}><span>{user.name.slice(0,2).toUpperCase()}</span><p><b>{user.name}</b><small>{user.role}</small></p><button onClick={() => setDraft({ ...draft, users: draft.users.filter((_, i) => i !== index) })}>×</button></div>)}</div></div>}
        </div>
        <div className="setup-actions">{step > 0 && <button onClick={() => setStep(step - 1)}>← Anterior</button>}<button className="setup-start" disabled={!canContinue} onClick={next}>{step === 5 ? 'Crear espacio de trabajo' : 'Continuar'} <span>→</span></button></div>
        <p className="setup-note">La configuración se guarda solamente en este dispositivo.</p>
      </div>
    </section>
  </main>;
}

function Dashboard({ mode, changeMode, notify }: { mode: ModuleMode; changeMode: (mode: ModuleMode) => void; notify: (message: string) => void }) {
  const stats = [
    ...(mode !== 'inventario' ? [{ label: 'Ventas del mes', value: money(48620), change: '+12.5%', color: 'blue', icon: '↗' }, { label: 'Por cobrar', value: money(8340), change: '8 pendientes', color: 'orange', icon: '◷' }] : []),
    ...(mode !== 'facturacion' ? [{ label: 'Productos', value: '384', change: '3 con stock bajo', color: 'green', icon: '▤' }] : []),
    { label: 'Clientes activos', value: '126', change: '+6 este mes', color: 'purple', icon: '◉' },
  ];
  return <>
    <div className="view-header"><div><span className="kicker">RESUMEN GENERAL</span><h1>Dashboard</h1><p>Bienvenida, Ana. Tu negocio está funcionando correctamente.</p></div><div className="module-mode"><span>Versión del cliente</span>{(['ambos', 'facturacion', 'inventario'] as ModuleMode[]).map((item) => <button key={item} className={mode === item ? 'active' : ''} onClick={() => changeMode(item)}>{item === 'ambos' ? 'Ambos' : item === 'facturacion' ? 'Facturación' : 'Inventario'}</button>)}</div></div>
    <section className={`stats stats-${stats.length}`}>{stats.map((stat) => <Stat key={stat.label} {...stat} />)}</section>
    <section className="dashboard-grid">
      <article className="panel revenue"><div className="panel-title"><div><h2>{mode === 'inventario' ? 'Movimiento de existencias' : 'Ingresos y cobros'}</h2><p>Últimos siete meses</p></div><button onClick={() => notify('Período actualizado')}>Este año ⌄</button></div><div className="legend"><span><i className="blue" />{mode === 'inventario' ? 'Entradas' : 'Ingresos'}</span><span><i className="green" />{mode === 'inventario' ? 'Salidas' : 'Cobros'}</span></div><div className="bar-chart">{[46,62,53,76,68,88,96,82,110,98,126,116,138,130].map((height,index)=><div key={index}><i style={{height:`${height*.56}px`}}/><b style={{height:`${height*.78}px`}}/></div>)}</div><div className="months"><span>Ene</span><span>Feb</span><span>Mar</span><span>Abr</span><span>May</span><span>Jun</span><span>Jul</span></div></article>
      <article className="panel payments"><div className="panel-title"><div><h2>Métodos de cobro</h2><p>Facturar no es obligatorio</p></div><button onClick={() => notify('Detalle de cobros abierto')}>···</button></div><div className="donut"><div><strong>{money(48620)}</strong><span>Total recibido</span></div></div><div className="payment-legend"><p><span><i className="blue"/>Transferencia</span><b>58%</b></p><p><span><i className="yellow"/>Efectivo</span><b>27%</b></p><p><span><i className="green"/>Depósito</span><b>15%</b></p></div></article>
    </section>
    <section className="panel activity"><div className="panel-title"><div><h2>Actividad reciente</h2><p>Movimientos disponibles según los módulos activos</p></div><button onClick={() => notify('Historial completo abierto')}>Ver historial →</button></div><div className="activity-list">{activities.filter((row)=> mode === 'ambos' || (mode === 'facturacion' ? !row[0].startsWith('INV') : row[0].startsWith('INV') || row[0].startsWith('REC'))).map((row)=><button key={row[0]} onClick={()=>notify(`${row[0]} seleccionado`)}><span className={`activity-icon ${row[4]}`}>{row[0].startsWith('INV')?'▤':'↗'}</span><span><strong>{row[1]}</strong><small>{row[2]}</small></span><code>{row[0]}</code><b>{row[3]}</b><em>›</em></button>)}</div></section>
  </>;
}

function Stat({ label, value, change, color, icon }: { label: string; value: string; change: string; color: string; icon: string }) {
  return <article className="stat panel"><div><span>{label}</span><b className={color}>{icon}</b></div><strong>{value}</strong><p className={color}>{change}</p><div className={`ring ${color}`} /></article>;
}

type FiscalConfig = { legalName:string; tradeName:string; rtn:string; address:string; phone:string; email:string; cai:string; rangeStart:string; rangeEnd:string; deadline:string; nextNumber:number; printerName:string; printerRtn:string; printerAuthorization:string };
type SaleLine = { productId?:string; description:string; quantity:number; price:number; discount:number; tax:'15'|'18'|'exento'|'exonerado' };
type FiscalInvoiceDetails = { fiscal:FiscalConfig; customer:{name:string;rtn:string;document:string;address:string}; lines:SaleLine[]; issuedAt:string; payment:string; subtotal:number; discount:number; bases:Record<SaleLine['tax'],number>; isv15:number; isv18:number; total:number; oce:string; exoneratedRecord:string };

const defaultFiscal: FiscalConfig = { legalName:'Comercial Catracha S. de R.L.', tradeName:'Comercial Catracha', rtn:'08019999123456', address:'Barrio Abajo, Ave. Lempira, Tegucigalpa, M.D.C.', phone:'2222-0000', email:'ventas@comercialcatracha.hn', cai:'A1B2C3-4D5E6F-7G8H9I-0J1K2L-3M4N5O-6P', rangeStart:'000-001-01-00000001', rangeEnd:'000-001-01-00001000', deadline:'2026-12-31', nextNumber:125, printerName:'Imprenta Catracha Autorizada', printerRtn:'08019000123456', printerAuthorization:'Registro de imprenta SAR · ejemplo demostrativo' };

const invoiceCustomers = [
  { name:'Juan Pérez', rtn:'08011990123452', document:'0801-1990-12345', address:'Tegucigalpa, M.D.C.' },
  { name:'Consumidor Final', rtn:'', document:'', address:'Honduras' },
  { name:'Distribuidora El Sol', rtn:'08019001234567', document:'0801-1990-12345', address:'Col. Palmira, Tegucigalpa' },
  { name:'Café Antigua', rtn:'05011988123456', document:'0501-1988-12345', address:'Barrio El Centro, San Pedro Sula' },
  { name:'Hotel Jardín Real', rtn:'08011975123450', document:'0801-1975-12345', address:'Blvd. Morazán, Tegucigalpa' },
];

function amountInWords(value:number) {
  const units=['','uno','dos','tres','cuatro','cinco','seis','siete','ocho','nueve','diez','once','doce','trece','catorce','quince','dieciséis','diecisiete','dieciocho','diecinueve','veinte'];
  const tens=['','','veinte','treinta','cuarenta','cincuenta','sesenta','setenta','ochenta','noventa'];
  const hundreds=['','ciento','doscientos','trescientos','cuatrocientos','quinientos','seiscientos','setecientos','ochocientos','novecientos'];
  const underThousand=(n:number):string => { if(n===100)return 'cien'; if(n<=20)return units[n]; if(n<100){const t=Math.floor(n/10),u=n%10;return u?`${tens[t]} y ${units[u]}`:tens[t];} const h=Math.floor(n/100),r=n%100;return r?`${hundreds[h]} ${underThousand(r)}`:hundreds[h]; };
  const whole=Math.floor(value), cents=Math.round((value-whole)*100);
  let words='cero';
  if(whole===0) words='cero';
  else if(whole<1000) words=underThousand(whole);
  else if(whole<1_000_000){const thousands=Math.floor(whole/1000),rest=whole%1000;words=`${thousands===1?'mil':`${underThousand(thousands)} mil`}${rest?` ${underThousand(rest)}`:''}`;}
  else words=`${(whole/1_000_000).toLocaleString('es-HN')} millones`;
  return `${words.charAt(0).toUpperCase()+words.slice(1)} lempiras con ${String(cents).padStart(2,'0')}/100`;
}

function HondurasInvoicesView({ invoices, setInvoices, products, setProducts, trackInventory, query, methods, notify }: { invoices:Invoice[]; setInvoices:React.Dispatch<React.SetStateAction<Invoice[]>>; products:Product[]; setProducts:React.Dispatch<React.SetStateAction<Product[]>>; trackInventory:boolean; query:string; methods:string[]; notify:(message:string)=>void }) {
  const [editing,setEditing]=useState(false);
  const [selectedInvoice,setSelectedInvoice]=useState<Invoice|null>(null);
  const [fiscal,setFiscal]=useState<FiscalConfig>(defaultFiscal);
  const [customer,setCustomer]=useState(invoiceCustomers[0]);
  const [issuedAt,setIssuedAt]=useState(()=>new Date().toISOString().slice(0,16));
  const [payment,setPayment]=useState(methods[0]||'Efectivo');
  const [oce,setOce]=useState('');
  const [exoneratedRecord,setExoneratedRecord]=useState('');
  const [lines,setLines]=useState<SaleLine[]>([{description:'Sillas de oficina',quantity:2,price:750,discount:0,tax:'15'},{description:'Escritorio de madera',quantity:1,price:2500,discount:0,tax:'15'}]);

  useEffect(()=>{ try { const saved=localStorage.getItem('gavrion-fiscal-hn-v2'); if(saved)setFiscal({...defaultFiscal,...JSON.parse(saved)}); } catch {} },[]);
  useEffect(()=>{ localStorage.setItem('gavrion-fiscal-hn-v2',JSON.stringify(fiscal)); },[fiscal]);

  const setLine=(index:number,patch:Partial<SaleLine>)=>setLines((current)=>current.map((line,i)=>i===index?{...line,...patch}:line));
  const bases=lines.reduce((result,line)=>{const amount=Math.max(0,line.quantity*line.price-line.discount);result[line.tax]+=amount;return result;},{'15':0,'18':0,exento:0,exonerado:0} as Record<SaleLine['tax'],number>);
  const grossSubtotal=lines.reduce((sum,line)=>sum+line.quantity*line.price,0);
  const totalDiscount=lines.reduce((sum,line)=>sum+line.discount,0);
  const subtotal=Object.values(bases).reduce((sum,value)=>sum+value,0);
  const isv15=bases['15']*.15, isv18=bases['18']*.18, total=subtotal+isv15+isv18;
  const rangeLimit=Number(fiscal.rangeEnd.split('-').pop()||0);
  const invoiceNumber=`${fiscal.rangeStart.slice(0,11)}${String(fiscal.nextNumber).padStart(8,'0')}`;
  const expired=Boolean(fiscal.deadline)&&new Date(`${fiscal.deadline}T23:59:59`)<new Date();
  const exhausted=fiscal.nextNumber>rangeLimit;
  const invalidNumber=!/^\d{3}-\d{3}-\d{2}-\d{8}$/.test(invoiceNumber);
  const invalidFiscal=!fiscal.cai.trim()||!fiscal.rtn.trim()||invalidNumber;
  const customerRequired=total>10000&&(customer.name==='Consumidor Final'||(!customer.rtn.trim()&&!customer.document.trim()));
  const exemptionRequired=bases.exonerado>0&&!oce.trim()&&!exoneratedRecord.trim();
  const insufficientStock=trackInventory&&lines.some((line)=>line.productId&&line.quantity>(products.find((product)=>product.id===line.productId)?.stock||0));
  const blocked=expired||exhausted||invalidFiscal||customerRequired||exemptionRequired||insufficientStock||!lines.length||lines.some((line)=>!line.description.trim()||line.quantity<=0||line.price<0);
  const paymentOptions=Array.from(new Set([...methods,'Efectivo','Tarjeta','Transferencia','Crédito']));
  const rows=invoices.filter((row)=>`${row.id} ${row.client} ${row.method}`.toLowerCase().includes(query.toLowerCase()));
  const updateStatus=(id:string,status:Invoice['status'])=>{setInvoices((current)=>current.map((invoice)=>invoice.id===id?{...invoice,status}:invoice));notify(`Estado actualizado a ${status}`);};

  const chooseCustomer=(name:string)=>setCustomer(invoiceCustomers.find((item)=>item.name===name)||invoiceCustomers[0]);
  const chooseProduct=(index:number,id:string)=>{const product=products.find((item)=>item.id===id);if(product)setLine(index,{productId:id,description:product.name,price:product.price});};
  const issue=()=>{
    if(blocked){notify('Revisa las alertas fiscales antes de emitir');return;}
    const details: FiscalInvoiceDetails={fiscal:{...fiscal},customer:{...customer},lines:lines.map((line)=>({...line})),issuedAt,payment,subtotal:grossSubtotal,discount:totalDiscount,bases:{...bases},isv15,isv18,total,oce,exoneratedRecord};
    setInvoices((current)=>[{id:invoiceNumber,client:customer.name,date:new Date(issuedAt).toLocaleString('es-HN'),total,method:payment,status:payment==='Crédito'?'Pendiente':'Pagada',details},...current]);
    if(trackInventory){
      setProducts((current)=>current.map((product)=>{const sold=lines.filter((line)=>line.productId===product.id).reduce((sum,line)=>sum+line.quantity,0);return sold?{...product,stock:Math.max(0,product.stock-sold),sold:(product.sold||0)+sold}:product;}));
      try { const previous=JSON.parse(localStorage.getItem('gavrion-stock-movements')||'[]'); const sales=lines.filter((line)=>line.productId).map((line,index)=>({id:`VENTA-${Date.now()}-${index}`,productId:line.productId,productName:line.description,type:'Venta',quantity:line.quantity,location:products.find((product)=>product.id===line.productId)?.location||'Bodega principal',date:new Date().toLocaleString('es-HN')})); localStorage.setItem('gavrion-stock-movements',JSON.stringify([...sales,...previous])); } catch {}
    }
    setFiscal((current)=>({...current,nextNumber:current.nextNumber+1}));
    notify(`Factura ${invoiceNumber} emitida correctamente`);setEditing(false);
  };

  if(!editing)return <><PageHeader kicker="FACTURACIÓN HONDURAS" title="Facturación" description="Comprobantes con control fiscal SAR, clientes, productos e impuestos." action="Nueva factura SAR" onAction={()=>setEditing(true)}/><section className="mini-stats"><MiniStat label="Facturado este mes" value={money(invoices.reduce((sum,row)=>sum+row.total,0))} tone="blue"/><MiniStat label="Siguiente correlativo" value={invoiceNumber} tone="green"/><MiniStat label="Fecha límite CAI" value={new Date(`${fiscal.deadline}T12:00`).toLocaleDateString('es-HN')} tone={expired?'orange':'purple'}/></section><DataPanel title="Facturas recientes" subtitle={`${rows.length} comprobantes · El estado se asigna al emitir y puede actualizarse aquí`} tools={<button className="outline-action" onClick={()=>setEditing(true)}>Crear factura</button>}><div className="data-table invoice-table"><div className="table-head"><span>Factura</span><span>Cliente</span><span>Fecha</span><span>Método</span><span>Total</span><span>Estado</span><span/></div>{rows.map((row)=><div className="table-row" key={row.id}><code>{row.id}</code><strong>{row.client}</strong><span>{row.date}</span><span>{row.method}</span><b>{money(row.total)}</b><select className={`status-select ${row.status.toLowerCase()}`} value={row.status} onChange={(event)=>updateStatus(row.id,event.target.value as Invoice['status'])}><option>Pagada</option><option>Pendiente</option><option>Vencida</option></select><button className="row-menu view-invoice" aria-label={`Ver factura ${row.id}`} onClick={()=>setSelectedInvoice(row)}>Ver</button></div>)}</div></DataPanel>{selectedInvoice&&<InvoiceDetailModal invoice={selectedInvoice} close={()=>setSelectedInvoice(null)} updateStatus={(status)=>updateStatus(selectedInvoice.id,status)}/>}</>;

  return <section className="invoice-editor">
    <div className="invoice-editor-head"><button onClick={()=>setEditing(false)}>← Volver</button><div><span className="kicker">NUEVO COMPROBANTE FISCAL</span><h1>Factura {invoiceNumber}</h1><p>Fecha y hora: {new Date(issuedAt).toLocaleString('es-HN')}</p></div><div className={`fiscal-state ${blocked?'blocked':'ready'}`}><i>{blocked?'!':'✓'}</i><span><b>{blocked?'Emisión bloqueada':'Listo para emitir'}</b><small>{blocked?'Corrige las alertas indicadas':'Rango y fecha disponibles'}</small></span></div></div>
    <div className="invoice-workspace">
      <div className="invoice-form-column">
        <details className="panel fiscal-config" open><summary><span>01</span><div><b>Datos del emisor y autorización SAR</b><small>Empresa, RTN, CAI y rango autorizado</small></div><i>⌄</i></summary><div className="fiscal-grid"><label>Razón social<input value={fiscal.legalName} onChange={(e)=>setFiscal({...fiscal,legalName:e.target.value})}/></label><label>Nombre comercial<input value={fiscal.tradeName} onChange={(e)=>setFiscal({...fiscal,tradeName:e.target.value})}/></label><label>RTN<input value={fiscal.rtn} onChange={(e)=>setFiscal({...fiscal,rtn:e.target.value})}/></label><label>Teléfono<input value={fiscal.phone} onChange={(e)=>setFiscal({...fiscal,phone:e.target.value})}/></label><label className="wide">Dirección del punto de emisión<input value={fiscal.address} onChange={(e)=>setFiscal({...fiscal,address:e.target.value})}/></label><label className="wide">Correo electrónico<input value={fiscal.email} onChange={(e)=>setFiscal({...fiscal,email:e.target.value})}/></label><label className="wide">CAI<input value={fiscal.cai} onChange={(e)=>setFiscal({...fiscal,cai:e.target.value})}/></label><label>Rango inicial<input value={fiscal.rangeStart} onChange={(e)=>setFiscal({...fiscal,rangeStart:e.target.value})}/></label><label>Rango final<input value={fiscal.rangeEnd} onChange={(e)=>setFiscal({...fiscal,rangeEnd:e.target.value})}/></label><label>Fecha límite<input type="date" value={fiscal.deadline} onChange={(e)=>setFiscal({...fiscal,deadline:e.target.value})}/></label><label>Próximo correlativo<input type="number" min="1" value={fiscal.nextNumber} onChange={(e)=>setFiscal({...fiscal,nextNumber:Number(e.target.value)})}/></label><label>Imprenta autorizada<input value={fiscal.printerName} onChange={(e)=>setFiscal({...fiscal,printerName:e.target.value})}/></label><label>RTN de la imprenta<input value={fiscal.printerRtn} onChange={(e)=>setFiscal({...fiscal,printerRtn:e.target.value})}/></label><label className="wide">Autorización / leyenda de imprenta<input value={fiscal.printerAuthorization} onChange={(e)=>setFiscal({...fiscal,printerAuthorization:e.target.value})}/></label></div>{(expired||exhausted||invalidFiscal)&&<div className="legal-alert">⚠ {expired?'El CAI está vencido. ':''}{exhausted?'El rango autorizado se agotó. ':''}{invalidFiscal?'Completa CAI, RTN y rango válido. ':''}No se puede emitir hasta corregirlo.</div>}</details>
        <article className="panel invoice-section"><div className="section-title"><span>02</span><div><b>Cliente y condiciones</b><small>Identificación, fecha y método de pago</small></div></div><div className="fiscal-grid"><label>Cliente frecuente<select value={customer.name} onChange={(e)=>chooseCustomer(e.target.value)}>{invoiceCustomers.map((item)=><option key={item.name}>{item.name}</option>)}</select></label><label>Fecha y hora<input type="datetime-local" value={issuedAt} onChange={(e)=>setIssuedAt(e.target.value)}/></label><label>Nombre<input value={customer.name} onChange={(e)=>setCustomer({...customer,name:e.target.value})}/></label><label>RTN<input value={customer.rtn} onChange={(e)=>setCustomer({...customer,rtn:e.target.value})} placeholder="Opcional según operación"/></label><label>Documento de identificación<input value={customer.document} onChange={(e)=>setCustomer({...customer,document:e.target.value})}/></label><label>Método de pago<select value={payment} onChange={(e)=>setPayment(e.target.value)}>{paymentOptions.map((item)=><option key={item}>{item}</option>)}</select></label><label className="wide">Dirección<input value={customer.address} onChange={(e)=>setCustomer({...customer,address:e.target.value})}/></label></div>{customerRequired&&<div className="legal-alert">⚠ Para ventas superiores a L 10,000.00 ingresa nombre y RTN o identificación del cliente.</div>}</article>
        <article className="panel invoice-section"><div className="section-title"><span>03</span><div><b>Detalle de la venta</b><small>Catálogo, cantidades, descuentos e impuesto{trackInventory?' · descuenta inventario al emitir':''}</small></div><button onClick={()=>setLines([...lines,{description:'',quantity:1,price:0,discount:0,tax:'15'}])}>+ Agregar línea</button></div><div className="sale-lines"><div className="sale-line-head"><span>Producto / servicio</span><span>Cant.</span><span>Precio</span><span>Descuento</span><span>ISV</span><span>Total</span><span/></div>{lines.map((line,index)=><div className="sale-line" key={index}><div><select aria-label="Catálogo" onChange={(e)=>chooseProduct(index,e.target.value)} value={line.productId||''}><option value="">Catálogo...</option>{products.map((product)=><option value={product.id} key={product.id}>{product.name} · {product.stock} uds.</option>)}</select><input aria-label="Descripción" value={line.description} onChange={(e)=>setLine(index,{description:e.target.value})}/></div><input aria-label="Cantidad" type="number" min=".01" step=".01" value={line.quantity} onChange={(e)=>setLine(index,{quantity:Number(e.target.value)})}/><input aria-label="Precio" type="number" min="0" step=".01" value={line.price} onChange={(e)=>setLine(index,{price:Number(e.target.value)})}/><input aria-label="Descuento" type="number" min="0" step=".01" value={line.discount} onChange={(e)=>setLine(index,{discount:Number(e.target.value)})}/><select aria-label="Impuesto" value={line.tax} onChange={(e)=>setLine(index,{tax:e.target.value as SaleLine['tax']})}><option value="15">15%</option><option value="18">18%</option><option value="exento">Exento</option><option value="exonerado">Exonerado</option></select><b>{money(Math.max(0,line.quantity*line.price-line.discount))}</b><button aria-label="Eliminar línea" onClick={()=>setLines(lines.filter((_,i)=>i!==index))}>×</button></div>)}</div>{bases.exonerado>0&&<div className="exemption-grid"><label>Orden de Compra Exenta<input value={oce} onChange={(e)=>setOce(e.target.value)} placeholder="Número OCE"/></label><label>Registro / resolución de exonerado<input value={exoneratedRecord} onChange={(e)=>setExoneratedRecord(e.target.value)} placeholder="Registro SAG o resolución"/></label></div>}{exemptionRequired&&<div className="legal-alert">⚠ Ingresa la OCE o el registro/resolución que respalda la exoneración.</div>}</article>
      </div>
      <aside className="invoice-preview panel">
        <div className="invoice-paper"><header><div><strong>{fiscal.tradeName}</strong><small>{fiscal.legalName}</small><small>RTN: {fiscal.rtn}</small><small>{fiscal.address}</small><small>{fiscal.phone} · {fiscal.email}</small></div><div><b>FACTURA</b><code>{invoiceNumber}</code></div></header><section className="cai-block"><span>CAI: {fiscal.cai}</span><span>Rango autorizado: {fiscal.rangeStart} al {fiscal.rangeEnd}</span><span>Fecha límite de emisión: {fiscal.deadline}</span></section><section className="paper-client"><p><span>Cliente</span><b>{customer.name}</b></p><p><span>RTN / Identidad</span><b>{customer.rtn||customer.document||'Consumidor Final'}</b></p><p><span>Fecha</span><b>{new Date(issuedAt).toLocaleString('es-HN')}</b></p><p><span>Pago</span><b>{payment}</b></p><p className="wide"><span>Dirección del cliente</span><b>{customer.address}</b></p></section><div className="paper-lines"><div className="paper-line-head"><span>Cant.</span><span>Descripción</span><span>Precio unitario</span><span>Total</span></div>{lines.map((line,index)=><p key={index}><span>{line.quantity}</span><span>{line.description||'Artículo'}</span><span>{money(line.price)}</span><b>{money(Math.max(0,line.quantity*line.price-line.discount))}</b></p>)}</div><div className="paper-totals"><p><span>Subtotal</span><b>{money(grossSubtotal)}</b></p><p><span>Descuentos y rebajas</span><b>{money(totalDiscount)}</b></p><p><span>Importe gravado 15%</span><b>{money(bases['15'])}</b></p><p><span>Importe gravado 18%</span><b>{money(bases['18'])}</b></p><p><span>Importe exento</span><b>{money(bases.exento)}</b></p><p><span>Importe exonerado</span><b>{money(bases.exonerado)}</b></p><p><span>ISV 15%</span><b>{money(isv15)}</b></p><p><span>ISV 18%</span><b>{money(isv18)}</b></p><p className="paper-total"><span>Total a pagar</span><b>{money(total)}</b></p></div><p className="amount-words">SON: {amountInWords(total).toUpperCase()}</p>{bases.exonerado>0&&<p className="paper-exempt">OCE / Registro: {oce||exoneratedRecord}</p>}<div className="printer-data"><span>Imprenta: {fiscal.printerName} · RTN: {fiscal.printerRtn}</span><span>{fiscal.printerAuthorization}</span></div><footer><b>Original: Cliente</b><b>Copia: Emisor</b></footer></div>
        <div className="invoice-actions"><button onClick={()=>window.print()}>Descargar / imprimir PDF</button><button className="issue-button" disabled={blocked} onClick={issue}>Emitir factura</button></div><small className="sar-note">Prototipo sujeto a validación fiscal y autorización vigente del SAR para cada emisor.</small>
      </aside>
    </div>
  </section>;
}

function InvoiceDetailModal({ invoice, close, updateStatus }: { invoice:Invoice; close:()=>void; updateStatus:(status:Invoice['status'])=>void }) {
  const detail=invoice.details;
  return <div className="modal-backdrop invoice-detail-backdrop" onMouseDown={close}><section className="panel invoice-detail-modal" onMouseDown={(event)=>event.stopPropagation()}><div className="invoice-detail-toolbar"><div><span className="kicker">COMPROBANTE GENERADO</span><h2>{invoice.id}</h2><p>{invoice.client} · {invoice.date}</p></div><div><label>Estado<select className={`status-select ${invoice.status.toLowerCase()}`} value={invoice.status} onChange={(event)=>updateStatus(event.target.value as Invoice['status'])}><option>Pagada</option><option>Pendiente</option><option>Vencida</option></select></label><button onClick={()=>window.print()}>Imprimir / PDF</button><button onClick={close}>×</button></div></div>
    {detail?<div className="invoice-paper stored-invoice"><header><div><strong>{detail.fiscal.tradeName}</strong><small>{detail.fiscal.legalName}</small><small>RTN: {detail.fiscal.rtn}</small><small>{detail.fiscal.address}</small><small>{detail.fiscal.phone} · {detail.fiscal.email}</small></div><div><b>FACTURA</b><code>{invoice.id}</code></div></header><section className="cai-block"><span>CAI: {detail.fiscal.cai}</span><span>Rango autorizado: {detail.fiscal.rangeStart} al {detail.fiscal.rangeEnd}</span><span>Fecha límite de emisión: {new Date(`${detail.fiscal.deadline}T12:00`).toLocaleDateString('es-HN')}</span></section><section className="paper-client"><p><span>Cliente</span><b>{detail.customer.name}</b></p><p><span>RTN / Identidad</span><b>{detail.customer.rtn||detail.customer.document||'Consumidor Final'}</b></p><p><span>Fecha de emisión</span><b>{new Date(detail.issuedAt).toLocaleString('es-HN')}</b></p><p><span>Pago</span><b>{detail.payment}</b></p><p className="wide"><span>Dirección del cliente</span><b>{detail.customer.address}</b></p></section><div className="paper-lines"><div className="paper-line-head"><span>Cant.</span><span>Descripción</span><span>Precio unitario</span><span>Total</span></div>{detail.lines.map((line,index)=><p key={index}><span>{line.quantity}</span><span>{line.description}</span><span>{money(line.price)}</span><b>{money(Math.max(0,line.quantity*line.price-line.discount))}</b></p>)}</div><div className="paper-totals"><p><span>Subtotal</span><b>{money(detail.subtotal)}</b></p><p><span>Descuentos y rebajas</span><b>{money(detail.discount)}</b></p><p><span>Importe exento</span><b>{money(detail.bases.exento)}</b></p><p><span>Importe exonerado</span><b>{money(detail.bases.exonerado)}</b></p><p><span>Importe gravado 15%</span><b>{money(detail.bases['15'])}</b></p><p><span>Importe gravado 18%</span><b>{money(detail.bases['18'])}</b></p><p><span>I.S.V. 15%</span><b>{money(detail.isv15)}</b></p><p><span>I.S.V. 18%</span><b>{money(detail.isv18)}</b></p><p className="paper-total"><span>Total a pagar</span><b>{money(detail.total)}</b></p></div><p className="amount-words">SON: {amountInWords(detail.total).toUpperCase()}</p>{detail.bases.exonerado>0&&<p className="paper-exempt">OCE / Registro: {detail.oce||detail.exoneratedRecord}</p>}<div className="printer-data"><span>Imprenta: {detail.fiscal.printerName} · RTN: {detail.fiscal.printerRtn}</span><span>{detail.fiscal.printerAuthorization}</span></div><footer><b>Original: Cliente</b><b>Copia: Emisor</b></footer></div>:<div className="legacy-invoice"><span>▣</span><h3>Factura histórica</h3><p>Este registro fue creado antes de habilitar el detalle fiscal completo.</p><dl><div><dt>Cliente</dt><dd>{invoice.client}</dd></div><div><dt>Fecha</dt><dd>{invoice.date}</dd></div><div><dt>Método</dt><dd>{invoice.method}</dd></div><div><dt>Total</dt><dd>{money(invoice.total)}</dd></div></dl></div>}
  </section></div>;
}

function InvoicesView({ invoices, setInvoices, query, open, notify }: { invoices: Invoice[]; setInvoices: React.Dispatch<React.SetStateAction<Invoice[]>>; query: string; open: () => void; notify: (message: string) => void }) {
  const rows = invoices.filter((row) => `${row.id} ${row.client} ${row.method}`.toLowerCase().includes(query.toLowerCase()));
  const toggle = (id: string) => { setInvoices((items) => items.map((item) => item.id === id ? { ...item, status: 'Pagada' } : item)); notify('Factura marcada como pagada'); };
  return <><PageHeader kicker="MÓDULO INDEPENDIENTE" title="Facturación" description="Emite y controla comprobantes; puedes usar cobros sin facturar." action="Nueva factura" onAction={open} /><section className="mini-stats"><MiniStat label="Facturado este mes" value="Q 48,620" tone="blue"/><MiniStat label="Pendiente de cobro" value="Q 8,340" tone="orange"/><MiniStat label="Facturas emitidas" value="48" tone="purple"/></section><DataPanel title="Facturas recientes" subtitle={`${rows.length} registros encontrados`}><div className="data-table invoice-table"><div className="table-head"><span>Factura</span><span>Cliente</span><span>Fecha</span><span>Método</span><span>Total</span><span>Estado</span><span /></div>{rows.map((row)=><div className="table-row" key={row.id}><code>{row.id}</code><strong>{row.client}</strong><span>{row.date}</span><span>{row.method}</span><b>{money(row.total)}</b><Status value={row.status}/><button className="row-menu" onClick={()=>row.status === 'Pagada' ? notify(`${row.id} abierto`) : toggle(row.id)}>{row.status === 'Pagada' ? '›' : '✓'}</button></div>)}</div></DataPanel></>;
}

type StockMovement = { id:string; productId:string; productName:string; type:'Entrada'|'Salida'|'Devolución'|'Venta'; quantity:number; location:string; date:string };

function AdvancedInventoryView({ products, setProducts, query, warehouses, notify }: { products:Product[]; setProducts:React.Dispatch<React.SetStateAction<Product[]>>; query:string; warehouses:string[]; notify:(message:string)=>void }) {
  const locations=warehouses.length?warehouses:['Bodega principal'];
  const [tab,setTab]=useState<'existencias'|'movimientos'|'reportes'|'ubicaciones'>('existencias');
  const [location,setLocation]=useState('Todas');
  const [showProduct,setShowProduct]=useState(false);
  const [selectedProduct,setSelectedProduct]=useState<Product|null>(null);
  const [movements,setMovements]=useState<StockMovement[]>([]);
  const [move,setMove]=useState({productId:products[0]?.id||'',type:'Entrada' as StockMovement['type'],quantity:1,location:locations[0]});
  const [draft,setDraft]=useState({name:'',description:'',category:'General',cost:'',price:'',barcode:'',stock:'0',min:'5',location:locations[0]});

  useEffect(()=>{try{const saved=localStorage.getItem('gavrion-stock-movements');if(saved)setMovements(JSON.parse(saved));}catch{}},[]);
  const saveMovements=(next:StockMovement[])=>{setMovements(next);localStorage.setItem('gavrion-stock-movements',JSON.stringify(next));};
  const registerMovement=()=>{const product=products.find((item)=>item.id===move.productId);if(!product||move.quantity<=0)return;const positive=move.type==='Entrada'||move.type==='Devolución';const amount=positive?move.quantity:-move.quantity;if(!positive&&product.stock<move.quantity){notify('No hay existencias suficientes para esta salida');return;}setProducts((items)=>items.map((item)=>item.id===product.id?{...item,stock:item.stock+amount,sold:move.type==='Venta'?(item.sold||0)+move.quantity:item.sold}:item));const record:StockMovement={id:`MOV-${Date.now()}`,productId:product.id,productName:product.name,type:move.type,quantity:move.quantity,location:move.location,date:new Date().toLocaleString('es-HN')};saveMovements([record,...movements]);notify(`${move.type} registrada · inventario actualizado`);};
  const saveProduct=(event:FormEvent)=>{event.preventDefault();const id=`PRD-${String(products.length+1).padStart(3,'0')}`;setProducts((items)=>[{id,name:draft.name,description:draft.description,category:draft.category,cost:Number(draft.cost),price:Number(draft.price),barcode:draft.barcode,stock:Number(draft.stock),min:Number(draft.min),location:draft.location,sold:0},...items]);setShowProduct(false);setDraft({name:'',description:'',category:'General',cost:'',price:'',barcode:'',stock:'0',min:'5',location:locations[0]});notify('Producto agregado al catálogo');};
  const normalized=products.map((product,index)=>({...product,description:product.description||'Producto registrado en el catálogo',cost:product.cost??product.price*.65,barcode:product.barcode||`7421000${String(index+1).padStart(5,'0')}`,location:product.location||locations[index%locations.length],sold:product.sold||[38,24,19,12,8][index]||0}));
  const rows=normalized.filter((product)=>(location==='Todas'||product.location===location)&&`${product.id} ${product.name} ${product.category} ${product.barcode}`.toLowerCase().includes(query.toLowerCase()));
  const critical=normalized.filter((product)=>product.stock<=product.min);
  const inventoryCost=normalized.reduce((sum,product)=>sum+product.stock*(product.cost||0),0);
  const inventorySale=normalized.reduce((sum,product)=>sum+product.stock*product.price,0);
  const ranking=[...normalized].sort((a,b)=>(b.sold||0)-(a.sold||0)).slice(0,5);

  return <><PageHeader kicker="CONTROL EN TIEMPO REAL" title="Inventario" description="Existencias, movimientos, ubicaciones y valoración en un solo módulo." action="Nuevo producto" onAction={()=>setShowProduct(!showProduct)}/>
    <div className="inventory-tabs">{([['existencias','▤','Existencias'],['movimientos','↕','Movimientos'],['reportes','↗','Reportes'],['ubicaciones','⌖','Ubicaciones']] as const).map(([id,icon,label])=><button key={id} className={tab===id?'active':''} onClick={()=>setTab(id)}><span>{icon}</span>{label}{id==='existencias'&&critical.length>0?<b>{critical.length}</b>:null}</button>)}</div>
    {critical.length>0&&<div className="stock-alert"><span>!</span><div><b>{critical.length} productos requieren atención</b><small>{critical.map((item)=>`${item.name} (${item.stock} uds.)`).join(' · ')}</small></div><button onClick={()=>setTab('existencias')}>Revisar stock</button></div>}
    {showProduct&&<form className="panel product-editor" onSubmit={saveProduct}><div className="section-title"><span>+</span><div><b>Nueva ficha de producto</b><small>Información comercial, costos e identificación</small></div><button type="button" onClick={()=>setShowProduct(false)}>Cerrar</button></div><div className="product-form-grid"><label>Nombre<input required value={draft.name} onChange={(e)=>setDraft({...draft,name:e.target.value})}/></label><label>Código de barras o interno<input required value={draft.barcode} onChange={(e)=>setDraft({...draft,barcode:e.target.value})}/></label><label className="wide">Descripción<input value={draft.description} onChange={(e)=>setDraft({...draft,description:e.target.value})}/></label><label>Categoría<input value={draft.category} onChange={(e)=>setDraft({...draft,category:e.target.value})}/></label><label>Ubicación<select value={draft.location} onChange={(e)=>setDraft({...draft,location:e.target.value})}>{locations.map((item)=><option key={item}>{item}</option>)}</select></label><label>Precio de costo<input required type="number" min="0" step=".01" value={draft.cost} onChange={(e)=>setDraft({...draft,cost:e.target.value})}/></label><label>Precio de venta<input required type="number" min="0" step=".01" value={draft.price} onChange={(e)=>setDraft({...draft,price:e.target.value})}/></label><label>Existencia inicial<input type="number" min="0" value={draft.stock} onChange={(e)=>setDraft({...draft,stock:e.target.value})}/></label><label>Stock mínimo<input type="number" min="0" value={draft.min} onChange={(e)=>setDraft({...draft,min:e.target.value})}/></label></div><div className="product-editor-actions"><button type="button" onClick={()=>setShowProduct(false)}>Cancelar</button><button type="submit">Guardar producto</button></div></form>}
    {tab==='existencias'&&<><section className="mini-stats inventory-kpis"><MiniStat label="Productos registrados" value={`${products.length}`} tone="blue"/><MiniStat label="Unidades disponibles" value={`${products.reduce((sum,item)=>sum+item.stock,0)}`} tone="green"/><MiniStat label="Valor a costo" value={money(inventoryCost)} tone="purple"/><MiniStat label="Stock crítico" value={`${critical.length}`} tone="orange"/></section><section className="panel inventory-panel"><div className="inventory-toolbar"><div><h2>Catálogo y existencias</h2><p>Las cantidades cambian al vender, ingresar, retirar o devolver.</p></div><select value={location} onChange={(e)=>setLocation(e.target.value)}><option>Todas</option>{locations.map((item)=><option key={item}>{item}</option>)}</select></div><div className="inventory-table"><div className="inventory-head"><span>Producto</span><span>Ubicación</span><span>Costo / venta</span><span>Existencia</span><span>Estado</span><span/></div>{rows.map((product)=><div className="inventory-row" key={product.id}><span className="inventory-product"><i>{product.name.slice(0,2).toUpperCase()}</i><span><b>{product.name}</b><small>{product.barcode} · {product.category}</small><em>{product.description}</em></span></span><span><b>{product.location}</b><small>Pasillo / estante configurable</small></span><span><b>{money(product.cost||0)} / {money(product.price)}</b><small>Margen {product.price?Math.round((product.price-(product.cost||0))/product.price*100):0}%</small></span><span><b className={product.stock<=product.min?'orange':'green'}>{product.stock} uds.</b><small>Mínimo: {product.min}</small></span><Status value={product.stock<=product.min?'Crítico':'Disponible'}/><span className="row-actions"><button onClick={()=>setSelectedProduct(product)}>Ver</button><button onClick={()=>{setMove({...move,productId:product.id,location:product.location||locations[0]});setTab('movimientos');}}>Mover</button></span></div>)}</div></section></>}
    {tab==='movimientos'&&<section className="inventory-movement-grid"><article className="panel movement-form"><div className="section-title"><span>↕</span><div><b>Registrar movimiento</b><small>Actualiza las cantidades inmediatamente</small></div></div><label>Producto<select value={move.productId} onChange={(e)=>setMove({...move,productId:e.target.value})}>{normalized.map((item)=><option value={item.id} key={item.id}>{item.name} · {item.stock} uds.</option>)}</select></label><div className="movement-types">{(['Entrada','Salida','Devolución'] as StockMovement['type'][]).map((type)=><button key={type} className={move.type===type?'active':''} onClick={()=>setMove({...move,type})}>{type==='Entrada'?'+':type==='Salida'?'−':'↩'}<span>{type}</span></button>)}</div><label>Cantidad<input type="number" min="1" value={move.quantity} onChange={(e)=>setMove({...move,quantity:Number(e.target.value)})}/></label><label>Ubicación<select value={move.location} onChange={(e)=>setMove({...move,location:e.target.value})}>{locations.map((item)=><option key={item}>{item}</option>)}</select></label><button className="register-movement" onClick={registerMovement}>Registrar movimiento</button></article><article className="panel movement-history"><div className="panel-title"><div><h2>Historial reciente</h2><p>Entradas, salidas, devoluciones y ventas</p></div></div>{movements.length?<div>{movements.slice(0,12).map((item)=><p key={item.id}><i className={item.type.toLowerCase()}>{item.type==='Entrada'?'+':item.type==='Devolución'?'↩':'−'}</i><span><b>{item.productName}</b><small>{item.type} · {item.location} · {item.date}</small></span><strong>{item.quantity} uds.</strong></p>)}</div>:<div className="empty-movements">Todavía no hay movimientos registrados.</div>}</article></section>}
    {tab==='reportes'&&<><section className="mini-stats inventory-kpis"><MiniStat label="Valor actual a costo" value={money(inventoryCost)} tone="blue"/><MiniStat label="Valor potencial de venta" value={money(inventorySale)} tone="green"/><MiniStat label="Margen potencial" value={money(inventorySale-inventoryCost)} tone="purple"/><MiniStat label="Movimientos registrados" value={`${movements.length}`} tone="orange"/></section><section className="inventory-reports"><article className="panel"><div className="panel-title"><div><h2>Productos más vendidos</h2><p>Unidades acumuladas</p></div></div><div className="inventory-ranking">{ranking.map((item,index)=><div key={item.id}><span>{index+1}</span><p><b>{item.name}</b><i><em style={{width:`${Math.max(8,(item.sold||0)/(ranking[0]?.sold||1)*100)}%`}}/></i></p><strong>{item.sold} uds.</strong></div>)}</div></article><article className="panel"><div className="panel-title"><div><h2>Resumen de movimientos</h2><p>Actividad registrada</p></div></div><div className="movement-summary">{(['Entrada','Salida','Devolución','Venta'] as StockMovement['type'][]).map((type)=><p key={type}><span>{type}</span><b>{movements.filter((item)=>item.type===type).reduce((sum,item)=>sum+item.quantity,0)} uds.</b></p>)}</div><button className="outline-action" onClick={()=>notify('Reporte de inventario preparado')}>Exportar reporte</button></article></section></>}
    {tab==='ubicaciones'&&<section className="location-grid">{locations.map((item,index)=>{const located=normalized.filter((product)=>product.location===item);return <article className="panel location-card" key={item}><span>⌖</span><div><small>{index===0?'BODEGA PRINCIPAL':'UBICACIÓN'}</small><h2>{item}</h2><p>{located.length} productos · {located.reduce((sum,product)=>sum+product.stock,0)} unidades</p></div><div className="location-meter"><i style={{width:`${Math.min(100,located.reduce((sum,product)=>sum+product.stock,0)/2)}%`}}/></div><footer><span>Pasillos y estantes</span><button onClick={()=>notify(`Ubicación ${item} seleccionada`)}>Administrar →</button></footer></article>})}<article className="panel location-guide"><span>＋</span><h2>Organiza el crecimiento</h2><p>Usa las bodegas configuradas como sucursales y agrega pasillos o estantes en la ficha de cada producto.</p><button onClick={()=>notify('Agrega nuevas bodegas desde Configuración')}>Ir a configuración</button></article></section>}
    {selectedProduct&&<RecordDetailModal title={selectedProduct.name} visual={<ProductImage product={selectedProduct}/>} close={()=>setSelectedProduct(null)} fields={[["Código",selectedProduct.id],["Código de barras",selectedProduct.barcode||'Sin código'],["Descripción",selectedProduct.description||'Sin descripción'],["Categoría",selectedProduct.category],["Ubicación",selectedProduct.location||locations[0]],["Precio de costo",money(selectedProduct.cost||0)],["Precio de venta",money(selectedProduct.price)],["Existencia",`${selectedProduct.stock} unidades`],["Stock mínimo",`${selectedProduct.min} unidades`],["Estado",selectedProduct.stock<=selectedProduct.min?'Crítico':'Disponible']]}/>} 
  </>;
}

function InventoryView({ products, setProducts, query, open, notify }: { products: Product[]; setProducts: React.Dispatch<React.SetStateAction<Product[]>>; query: string; open: () => void; notify: (message: string) => void }) {
  const rows = products.filter((row) => `${row.id} ${row.name} ${row.category}`.toLowerCase().includes(query.toLowerCase()));
  const adjust = (id: string, amount: number) => { setProducts((items) => items.map((item) => item.id === id ? { ...item, stock: Math.max(0, item.stock + amount) } : item)); notify(amount > 0 ? 'Entrada registrada' : 'Salida registrada'); };
  return <><PageHeader kicker="MÓDULO INDEPENDIENTE" title="Inventario" description="Controla existencias aunque el negocio no utilice facturación." action="Nuevo producto" onAction={open}/><section className="mini-stats"><MiniStat label="Productos registrados" value={`${products.length}`} tone="blue"/><MiniStat label="Unidades disponibles" value={`${products.reduce((sum,row)=>sum+row.stock,0)}`} tone="green"/><MiniStat label="Alertas de stock" value={`${products.filter((row)=>row.stock<=row.min).length}`} tone="orange"/></section><DataPanel title="Catálogo y existencias" subtitle="Usa + y − para registrar movimientos"><div className="data-table product-table"><div className="table-head"><span>Producto</span><span>Categoría</span><span>Existencia</span><span>Mínimo</span><span>Precio</span><span>Movimiento</span></div>{rows.map((row)=><div className="table-row" key={row.id}><span className="product-name"><i>{row.name.slice(0,2).toUpperCase()}</i><span><strong>{row.name}</strong><small>{row.id}</small></span></span><span>{row.category}</span><b className={row.stock<=row.min?'orange':'green'}>{row.stock} uds.</b><span>{row.min} uds.</span><b>{money(row.price)}</b><span className="stepper"><button onClick={()=>adjust(row.id,-1)}>−</button><button onClick={()=>adjust(row.id,1)}>+</button></span></div>)}</div></DataPanel></>;
}

function PaymentsView({ payments, query, open, notify }: { payments: Payment[]; query: string; open: () => void; notify: (message: string) => void }) {
  const [filter, setFilter] = useState('Todos');
  const [selected, setSelected] = useState<Payment|null>(null);
  const rows = payments.filter((row) => (filter === 'Todos' || row.method === filter) && `${row.client} ${row.reference} ${row.operation||'Cobro'} ${row.bank||''}`.toLowerCase().includes(query.toLowerCase()));
  return <><PageHeader kicker="CAJA Y BANCOS" title="Pagos y cobros" description="Registra ingresos y egresos, con trazabilidad de transferencias bancarias." action="Registrar pago o cobro" onAction={open}/><section className="mini-stats"><MiniStat label="Transferencias" value={money(payments.filter((item)=>item.method==='Transferencia').reduce((sum,item)=>sum+item.amount,0))} tone="blue"/><MiniStat label="Cobros registrados" value={`${payments.filter((item)=>(item.operation||'Cobro')==='Cobro').length}`} tone="green"/><MiniStat label="Pagos registrados" value={`${payments.filter((item)=>item.operation==='Pago').length}`} tone="yellow"/></section><DataPanel title="Historial de pagos y cobros" subtitle="Selecciona Ver para consultar todos los datos" tools={<div className="filter-pills">{['Todos','Transferencia','Efectivo','Depósito'].map((item)=><button key={item} className={filter===item?'active':''} onClick={()=>setFilter(item)}>{item}</button>)}</div>}><div className="data-table payment-table"><div className="table-head"><span>Registro</span><span>Tipo</span><span>Persona / concepto</span><span>Fecha</span><span>Método</span><span>Banco / referencia</span><span>Monto</span><span/></div>{rows.map((row)=><div className="table-row" key={row.id}><code>{row.id}</code><span className={`operation-tag ${(row.operation||'Cobro').toLowerCase()}`}>{row.operation||'Cobro'}</span><strong>{row.client}</strong><span>{row.date}</span><span className="method"><i className={row.method.toLowerCase()}/>{row.method}</span><span><b>{row.bank||'—'}</b><small>{row.reference}</small></span><b>{money(row.amount)}</b><button className="row-menu view-record" onClick={()=>setSelected(row)}>Ver</button></div>)}</div></DataPanel>{selected&&<RecordDetailModal title={`${selected.operation||'Cobro'} ${selected.id}`} close={()=>setSelected(null)} fields={[['Tipo de operación',selected.operation||'Cobro'],['Persona, empresa o concepto',selected.client],['Fecha y hora',selected.date],['Método',selected.method],['Banco',selected.bank||'No aplica'],['Referencia',selected.reference],['Monto',money(selected.amount)]]}/>}</>;
}

function ClientsView({ clients, query, open, notify }: { clients: Client[]; query: string; open: () => void; notify: (message: string) => void }) {
  const [selected, setSelected] = useState<Client|null>(null);
  const rows = clients.filter((row) => `${row.name} ${row.contact}`.toLowerCase().includes(query.toLowerCase()));
  return <><PageHeader kicker="RELACIONES COMERCIALES" title="Clientes" description="Una agenda común para facturación, inventario y cobros." action="Nuevo cliente" onAction={open}/><section className="mini-stats"><MiniStat label="Clientes activos" value={`${clients.filter((row)=>row.status==='Activo').length}`} tone="blue"/><MiniStat label="Nuevos este mes" value="6" tone="green"/><MiniStat label="Saldo por cobrar" value={money(clients.reduce((sum,row)=>sum+row.balance,0))} tone="orange"/></section><DataPanel title="Directorio de clientes" subtitle={`${rows.length} contactos · selecciona una fila para ver sus datos`}><div className="client-grid">{rows.map((row)=><button className="client-card" key={row.id} onClick={()=>setSelected(row)}><span className="client-avatar">{row.name.split(' ').slice(0,2).map((part)=>part[0]).join('')}</span><div><strong>{row.name}</strong><small>{row.contact}</small></div><Status value={row.status}/><p><span>Compras <b>{money(row.purchases)}</b></span><span>Saldo <b className={row.balance?'orange':'green'}>{money(row.balance)}</b></span></p></button>)}</div></DataPanel>{selected&&<RecordDetailModal title={selected.name} close={()=>setSelected(null)} fields={[["Código",selected.id],["Nombre o empresa",selected.name],["Contacto",selected.contact],["Compras acumuladas",money(selected.purchases)],["Saldo por cobrar",money(selected.balance)],["Estado",selected.status]]}/>}</>;
}

function ReportsView({ mode, notify }: { mode: ModuleMode; notify: (message:string)=>void }) {
  const [period, setPeriod] = useState('6 meses');
  return <><PageHeader kicker="ANÁLISIS DEL NEGOCIO" title="Reportes" description="Indicadores adaptados a los módulos contratados."/><div className="report-toolbar"><div className="filter-pills">{['30 días','6 meses','Este año'].map((item)=><button key={item} className={period===item?'active':''} onClick={()=>setPeriod(item)}>{item}</button>)}</div><button className="outline-action" onClick={()=>notify('Reporte preparado para exportar')}>Exportar resumen ↓</button></div><section className="report-grid"><article className="panel report-main"><div className="panel-title"><div><h2>{mode==='inventario'?'Rotación de inventario':'Ventas acumuladas'}</h2><p>{period}</p></div><strong className="green">+18.4%</strong></div><div className="line-chart"><div className="line blue-line"/><div className="line green-line"/><span>Ene</span><span>Feb</span><span>Mar</span><span>Abr</span><span>May</span><span>Jun</span></div></article><article className="panel ranking"><div className="panel-title"><div><h2>{mode==='inventario'?'Productos con mayor salida':'Mejores clientes'}</h2><p>Participación total</p></div></div>{['Distribuidora El Sol','Hotel Jardín Real','Café Antigua','Mercado Central'].map((name,index)=><div className="rank" key={name}><span>{index+1}</span><div><strong>{name}</strong><i><b style={{width:`${88-index*17}%`}}/></i></div><em>{[28,23,18,12][index]}%</em></div>)}</article></section><section className="mini-stats report-bottom"><MiniStat label="Margen promedio" value="34.8%" tone="green"/><MiniStat label="Ticket promedio" value={money(1842)} tone="blue"/><MiniStat label="Crecimiento" value="+18.4%" tone="purple"/></section></>;
}

function SettingsPanel({ config, updateConfig, reconfigure, notify }: { config: BusinessConfig; updateConfig: (config: BusinessConfig) => void; reconfigure: () => void; notify: (message: string) => void }) {
  const setMode = (mode: ModuleMode) => { updateConfig({ ...config, mode }); notify('Versión del cliente actualizada'); };
  const setMethod = (method: string) => updateConfig({ ...config, methods: config.methods.includes(method) ? config.methods.filter((item) => item !== method) : [...config.methods, method] });
  return <><PageHeader kicker="PERSONALIZACIÓN LOCAL" title="Configuración" description="Administra la versión instalada de Gavrion para este cliente."/><section className="settings-grid"><article className="panel settings-card wide"><div className="setting-icon blue">▦</div><h2>Módulos contratados</h2><p>La navegación se adapta automáticamente a esta selección.</p><div className="plan-options">{([['facturacion','▣','Solo Facturación','Facturas, clientes y cobros'],['inventario','▤','Solo Inventario','Productos, existencias y movimientos'],['ambos','◈','Sistema completo','Facturación + inventario relacionados']] as const).map(([mode,icon,title,detail]) => <button key={mode} className={config.mode === mode ? 'active' : ''} onClick={() => setMode(mode)}><span>{icon}</span><strong>{title}</strong><small>{detail}</small><i>{config.mode === mode ? '✓' : ''}</i></button>)}</div></article><article className="panel settings-card"><div className="setting-icon yellow">◈</div><h2>Métodos de cobro</h2><p>Disponibles incluso sin el módulo de facturación.</p><div className="check-list">{['Transferencia','Efectivo','Depósito'].map((method) => <button key={method} onClick={() => setMethod(method)}><span>{method}</span><i className={config.methods.includes(method) ? 'on' : ''}><b/></i></button>)}</div></article><article className="panel settings-card"><div className="setting-icon green">◎</div><h2>Datos locales</h2><p>Los cambios de esta demostración se conservan temporalmente en este navegador.</p><div className="local-status"><span className="pulse"/><strong>Almacenamiento disponible</strong><small>Último guardado: ahora</small></div><button className="outline-action" onClick={() => notify('Respaldo local preparado')}>Crear respaldo</button></article></section><ConfigSummary config={config} reconfigure={reconfigure}/></>;
}

function ConfigSummary({ config, reconfigure }: { config: BusinessConfig; reconfigure: () => void }) {
  return <section className="config-summary">
    <article className="panel"><span className="setting-icon blue">◎</span><div><small>EMPRESA Y MONEDA</small><h3>{config.companyName}</h3><p>{config.currency} · Moneda principal</p></div></article>
    <article className="panel"><span className="setting-icon yellow">◈</span><div><small>MÉTODOS DE COBRO</small><h3>{config.methods.length} activos</h3><p>{config.methods.join(' · ') || 'Ninguno'}</p></div></article>
    <article className="panel"><span className="setting-icon green">▤</span><div><small>BODEGAS</small><h3>{config.warehouses.length} ubicaciones</h3><p>{config.warehouses.join(' · ') || 'Sin bodegas'}</p></div></article>
    <article className="panel"><span className="setting-icon purple">◉</span><div><small>USUARIOS</small><h3>{config.users.length} registrados</h3><p>{config.users.map((user) => user.name).join(' · ') || 'Sin usuarios'}</p></div></article>
    <button className="reconfigure" onClick={reconfigure}><span>⚙</span><div><b>Ejecutar configuración inicial</b><small>Cambia empresa, moneda, módulos, cobros, bodegas y usuarios</small></div><strong>→</strong></button>
  </section>;
}

function SettingsView({ mode, config, changeMode, notify }: { mode: ModuleMode; config: BusinessConfig; changeMode:(mode:ModuleMode)=>void; notify:(message:string)=>void }) {
  const [methods, setMethods] = useState(config.methods);
  const toggle = (method:string) => { setMethods((items)=>items.includes(method)?items.filter((item)=>item!==method):[...items,method]); notify('Métodos de cobro actualizados'); };
  return <><PageHeader kicker="PERSONALIZACIÓN LOCAL" title="Configuración" description="Adapta Gavrion al tipo de operación de cada cliente."/><section className="settings-grid"><article className="panel settings-card wide"><div className="setting-icon blue">▦</div><div><h2>Módulos del sistema</h2><p>Elige la versión que necesita el negocio. Cada módulo funciona solo o relacionado con el otro.</p></div><div className="plan-options"><button className={mode==='facturacion'?'active':''} onClick={()=>changeMode('facturacion')}><span>▣</span><strong>Solo Facturación</strong><small>Facturas, clientes y cobros</small><i>{mode==='facturacion'?'✓':''}</i></button><button className={mode==='inventario'?'active':''} onClick={()=>changeMode('inventario')}><span>▤</span><strong>Solo Inventario</strong><small>Productos, existencias y movimientos</small><i>{mode==='inventario'?'✓':''}</i></button><button className={mode==='ambos'?'active':''} onClick={()=>changeMode('ambos')}><span>◈</span><strong>Sistema completo</strong><small>Facturación + inventario relacionados</small><i>{mode==='ambos'?'✓':''}</i></button></div></article><article className="panel settings-card"><div className="setting-icon yellow">◈</div><div><h2>Métodos de cobro</h2><p>Activa los medios aceptados por el negocio.</p></div><div className="check-list">{['Transferencia','Efectivo','Depósito'].map((method)=><button key={method} onClick={()=>toggle(method)}><span>{method}</span><i className={methods.includes(method)?'on':''}><b/></i></button>)}</div></article><article className="panel settings-card"><div className="setting-icon green">◎</div><div><h2>Datos locales</h2><p>Los cambios de esta demostración se conservan temporalmente en este navegador.</p></div><div className="local-status"><span className="pulse"/><strong>Almacenamiento disponible</strong><small>Último guardado: ahora</small></div><button className="outline-action" onClick={()=>notify('Respaldo local preparado')}>Crear respaldo</button></article></section></>;
}

function MiniStat({ label, value, tone }: { label:string; value:string; tone:string }) { return <article className="panel mini-stat"><span>{label}</span><strong>{value}</strong><i className={tone}/></article>; }
function Status({ value }: { value:string }) { return <span className={`status ${value.toLowerCase()}`}>{value}</span>; }
function DataPanel({ title, subtitle, tools, children }: { title:string; subtitle:string; tools?:React.ReactNode; children:React.ReactNode }) { return <section className="panel data-panel"><div className="panel-title"><div><h2>{title}</h2><p>{subtitle}</p></div>{tools}</div>{children}</section>; }

function ProductImage({ product }: { product:Product }) {
  const text=`${product.name} ${product.category}`.toLowerCase();
  const visual=text.includes('café')||text.includes('cafe')?{icon:'☕',tone:'coffee'}:text.includes('vaso')||text.includes('térmico')?{icon:'🥤',tone:'cups'}:text.includes('azúcar')||text.includes('azucar')?{icon:'◆',tone:'sugar'}:text.includes('filtro')?{icon:'▽',tone:'filters'}:text.includes('leche')?{icon:'🥛',tone:'milk'}:{icon:'▦',tone:'general'};
  return <div className={`product-detail-image ${visual.tone}`} role="img" aria-label={`Imagen de ${product.name}`}>{product.image?<img src={product.image} alt={product.name}/>:<><span>{visual.icon}</span><small>IMAGEN DEL PRODUCTO</small><b>{product.name}</b></>}</div>;
}

function RecordDetailModal({ title, fields, visual, close }: { title:string; fields:Array<[string,string]>; visual?:React.ReactNode; close:()=>void }) {
  return <div className="modal-backdrop" onMouseDown={close}><section className={`panel record-detail-modal ${visual?'with-visual':''}`} role="dialog" aria-modal="true" aria-label={`Detalle de ${title}`} onMouseDown={(event)=>event.stopPropagation()}><div className="record-detail-head"><div><span className="kicker">DETALLE DEL REGISTRO</span><h2>{title}</h2></div><button type="button" aria-label="Cerrar detalle" onClick={close}>×</button></div>{visual&&<div className="record-detail-visual">{visual}</div>}<div className="record-detail-grid">{fields.map(([label,value])=><div key={label}><span>{label}</span><strong>{value}</strong></div>)}</div></section></div>;
}

function ConfiguredOperationModal({ kind, methods, currency, close, save }: { kind: Exclude<ModalKind,null>; methods:string[]; currency:string; close:()=>void; save:(data:Record<string,string>)=>void }) {
  const availableMethods = methods.length ? methods : ['Efectivo'];
  const [form, setForm] = useState<Record<string,string>>({ method: availableMethods[0], operation:'Cobro', bank:'BAC' });
  const change = (name:string,value:string) => setForm((current)=>({...current,[name]:value}));
  const submit = (event:FormEvent) => { event.preventDefault(); save(form); };
  const title = { factura:'Nueva factura', producto:'Nuevo producto', pago:'Registrar pago o cobro', cliente:'Nuevo cliente' }[kind];
  return <div className="modal-backdrop" onMouseDown={close}><form className="modal panel" onSubmit={submit} onMouseDown={(event)=>event.stopPropagation()}><div className="modal-head"><div><span className="kicker">REGISTRO LOCAL</span><h2>{title}</h2></div><button type="button" onClick={close}>×</button></div>
    {(kind==='factura'||kind==='pago')&&<>{kind==='pago'&&<label>Tipo de operación<select value={form.operation} onChange={(event)=>change('operation',event.target.value)}><option>Cobro</option><option>Pago</option></select></label>}<label>{kind==='pago'?'Persona, empresa o concepto':'Cliente'}<input required value={form.client||''} onChange={(event)=>change('client',event.target.value)} placeholder="Nombre del cliente o concepto"/></label><div className="form-row"><label>Monto ({currency})<input required type="number" min="0" step="0.01" value={form.amount||''} onChange={(event)=>change('amount',event.target.value)} placeholder="0.00"/></label><label>Método<select value={form.method} onChange={(event)=>change('method',event.target.value)}>{availableMethods.map((method)=><option key={method}>{method}</option>)}</select></label></div>{kind==='pago'&&form.method==='Transferencia'&&<label>Banco de la transferencia<select value={form.bank} onChange={(event)=>change('bank',event.target.value)}><option>BAC</option><option>Ficohsa</option><option>Atlántida</option></select></label>}{kind==='pago'&&<label>Referencia<input value={form.reference||''} onChange={(event)=>change('reference',event.target.value)} placeholder="Número de operación, comprobante o caja"/></label>}</>}
    {kind==='producto'&&<><label>Nombre del producto<input required value={form.name||''} onChange={(event)=>change('name',event.target.value)} placeholder="Ej. Café molido"/></label><label>Categoría<input value={form.category||''} onChange={(event)=>change('category',event.target.value)} placeholder="Alimentos, insumos..."/></label><div className="form-row"><label>Existencia<input type="number" value={form.stock||''} onChange={(event)=>change('stock',event.target.value)}/></label><label>Mínimo<input type="number" value={form.min||''} onChange={(event)=>change('min',event.target.value)}/></label><label>Precio ({currency})<input type="number" step="0.01" value={form.price||''} onChange={(event)=>change('price',event.target.value)}/></label></div></>}
    {kind==='cliente'&&<><label>Nombre o empresa<input required value={form.name||''} onChange={(event)=>change('name',event.target.value)} placeholder="Nombre completo"/></label><label>Correo o teléfono<input value={form.contact||''} onChange={(event)=>change('contact',event.target.value)} placeholder="Contacto principal"/></label></>}
    <div className="modal-actions"><button type="button" onClick={close}>Cancelar</button><button type="submit">Guardar registro</button></div></form></div>;
}

function OperationModal({ kind, methods, currency, close, save }: { kind: Exclude<ModalKind,null>; methods:string[]; currency:string; close:()=>void; save:(data:Record<string,string>)=>void }) {
  const [form, setForm] = useState<Record<string,string>>({ method:methods[0] || 'Efectivo' });
  const change = (name:string,value:string) => setForm((current)=>({...current,[name]:value}));
  const submit = (event:FormEvent) => { event.preventDefault(); save(form); };
  const title = { factura:'Nueva factura', producto:'Nuevo producto', pago:'Registrar cobro', cliente:'Nuevo cliente' }[kind];
  return <div className="modal-backdrop" onMouseDown={close}><form className="modal panel" onSubmit={submit} onMouseDown={(event)=>event.stopPropagation()}><div className="modal-head"><div><span className="kicker">REGISTRO LOCAL</span><h2>{title}</h2></div><button type="button" onClick={close}>×</button></div>
    {(kind==='factura'||kind==='pago')&&<><label>Cliente<input required value={form.client||''} onChange={(event)=>change('client',event.target.value)} placeholder="Nombre del cliente o concepto"/></label><div className="form-row"><label>Monto (Q)<input required type="number" min="0" step="0.01" value={form.amount||''} onChange={(event)=>change('amount',event.target.value)} placeholder="0.00"/></label><label>Método<select value={form.method} onChange={(event)=>change('method',event.target.value)}><option>Transferencia</option><option>Depósito</option><option>Efectivo</option></select></label></div>{kind==='pago'&&<label>Referencia<input value={form.reference||''} onChange={(event)=>change('reference',event.target.value)} placeholder="Número de operación o caja"/></label>}</>}
    {kind==='producto'&&<><label>Nombre del producto<input required value={form.name||''} onChange={(event)=>change('name',event.target.value)} placeholder="Ej. Café molido"/></label><label>Categoría<input value={form.category||''} onChange={(event)=>change('category',event.target.value)} placeholder="Alimentos, insumos..."/></label><div className="form-row"><label>Existencia<input type="number" value={form.stock||''} onChange={(event)=>change('stock',event.target.value)}/></label><label>Mínimo<input type="number" value={form.min||''} onChange={(event)=>change('min',event.target.value)}/></label><label>Precio<input type="number" step="0.01" value={form.price||''} onChange={(event)=>change('price',event.target.value)}/></label></div></>}
    {kind==='cliente'&&<><label>Nombre o empresa<input required value={form.name||''} onChange={(event)=>change('name',event.target.value)} placeholder="Nombre completo"/></label><label>Correo o teléfono<input value={form.contact||''} onChange={(event)=>change('contact',event.target.value)} placeholder="Contacto principal"/></label></>}
    <div className="modal-actions"><button type="button" onClick={close}>Cancelar</button><button type="submit">Guardar registro</button></div></form></div>;
}
