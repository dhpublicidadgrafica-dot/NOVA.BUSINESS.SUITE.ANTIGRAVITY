import { 
  Client, 
  Project, 
  Invoice, 
  Payment, 
  Expense, 
  ActivityLog, 
  MonthlyExpense, 
  MonthlyExpenseTemplate,
  InventoryItem,
  InventoryMovement 
} from '@/src/types';
import { calculateProfit, calculateProfitMargin, calculateBalance, determineInvoiceStatus } from '@/src/utils/calculations';

const CLIENTS_KEY = 'nova_clients_store';
const PROJECTS_KEY = 'nova_projects_store';
const INVOICES_KEY = 'nova_invoices_store';
const PAYMENTS_KEY = 'nova_payments_store';
const EXPENSES_KEY = 'nova_expenses_store';
const MONTHLY_EXPENSES_KEY = 'nova_monthly_expenses_store';
const EXPENSE_TEMPLATES_KEY = 'nova_expense_templates_store';
const INVENTORY_KEY = 'nova_inventory_store';
const INVENTORY_MOVEMENTS_KEY = 'nova_inventory_movements_store';
const LOGS_KEY = 'nova_logs_store';

const now = new Date();
const getDateStr = (offsetDays: number = 0) => {
  const d = new Date(now.getTime() + offsetDays * 86400000);
  return d.toISOString().split('T')[0];
};

export const INITIAL_CLIENTS: Client[] = [
  {
    id: 'cli-1',
    name: 'Empresa Demo - TechSol SAS',
    identification: '900.542.112-4',
    contactName: 'Carlos Mendoza',
    phone: '+57 (601) 320 8900',
    whatsapp: '+57 312 456 7890',
    email: 'carlos.mendoza@techsol.co',
    address: 'Carrera 7 # 72-13, Piso 8',
    city: 'Bogotá',
    observations: 'Cliente corporativo de tecnología y consultoría digital.',
    createdAt: new Date(now.getTime() - 40 * 86400000).toISOString(),
    updatedAt: new Date().toISOString()
  },
  {
    id: 'cli-2',
    name: 'Constructora Andina del Norte',
    identification: '901.884.221-9',
    contactName: 'Mariana Restrepo',
    phone: '+57 (604) 444 8920',
    whatsapp: '+57 300 654 3210',
    email: 'm.restrepo@andinanorte.com',
    address: 'Calle 10 # 43E-21, El Poblado',
    city: 'Medellín',
    observations: 'Grandes proyectos de señalética comercial e inmobiliaria.',
    createdAt: new Date(now.getTime() - 60 * 86400000).toISOString(),
    updatedAt: new Date().toISOString()
  },
  {
    id: 'cli-3',
    name: 'Restaurantes Grupo Gourmet SAS',
    identification: '900.732.551-3',
    contactName: 'Felipe Albarracín',
    phone: '+57 (605) 385 4100',
    whatsapp: '+57 315 789 1234',
    email: 'felipe@grupogourmet.co',
    address: 'Cra 53 # 79-112',
    city: 'Barranquilla',
    observations: 'Cadena de 12 restaurantes gourmet.',
    createdAt: new Date(now.getTime() - 25 * 86400000).toISOString(),
    updatedAt: new Date().toISOString()
  },
  {
    id: 'cli-4',
    name: 'Clínica Odontológica Sonreír Bien',
    identification: '900.991.304-1',
    contactName: 'Dra. Andrea Silva',
    phone: '+57 (602) 667 8900',
    whatsapp: '+57 318 901 2345',
    email: 'gerencia@sonreirbien.com',
    address: 'Avenida 6N # 24N-10',
    city: 'Cali',
    observations: 'Red de sedes odontológicas.',
    createdAt: new Date(now.getTime() - 15 * 86400000).toISOString(),
    updatedAt: new Date().toISOString()
  }
];

export const INITIAL_PROJECTS: Project[] = [
  {
    id: 'proj-1',
    date: getDateStr(-12),
    name: 'Desarrollo de página web corporativa y plataforma B2B',
    clientId: 'cli-1',
    clientName: 'Empresa Demo - TechSol SAS',
    description: 'Plataforma web corporativa completa con catálogo, pasarela y panel administrativo.',
    invoiceValue: 5000000,
    totalCosts: 1500000,
    totalPaid: 2000000,
    balance: 3000000,
    profit: 3500000,
    profitMargin: 70,
    deliveryDate: getDateStr(15),
    status: 'PRODUCCIÓN',
    responsible: 'David Herrera',
    observations: 'Entregable en fase 2 de desarrollo frontend.',
    createdAt: new Date(now.getTime() - 12 * 86400000).toISOString(),
    updatedAt: new Date().toISOString(),
    createdBy: 'Administrador'
  },
  {
    id: 'proj-2',
    date: getDateStr(-25),
    name: 'Fachada volumétrica exterior y señalización arquitectónica',
    clientId: 'cli-2',
    clientName: 'Constructora Andina del Norte',
    description: 'Diseño, fabricación e instalación de avisos luminosos en acrílico y acero.',
    invoiceValue: 12500000,
    totalCosts: 4800000,
    totalPaid: 8000000,
    balance: 4500000,
    profit: 7700000,
    profitMargin: 61.6,
    deliveryDate: getDateStr(5),
    status: 'INSTALACIÓN',
    responsible: 'Carlos Martínez',
    observations: 'Estructura metálica montada. Pendiente iluminación LED.',
    createdAt: new Date(now.getTime() - 25 * 86400000).toISOString(),
    updatedAt: new Date().toISOString(),
    createdBy: 'Administrador'
  },
  {
    id: 'proj-3',
    date: getDateStr(-45),
    name: 'Branding integral y señalética sedes gourmet',
    clientId: 'cli-3',
    clientName: 'Restaurantes Grupo Gourmet SAS',
    description: 'Manual de marca, señalética de interiores, menús acrílicos y cajas de luz.',
    invoiceValue: 8200000,
    totalCosts: 2600000,
    totalPaid: 8200000,
    balance: 0,
    profit: 5600000,
    profitMargin: 68.3,
    deliveryDate: getDateStr(-5),
    status: 'ENTREGADO',
    responsible: 'David Herrera',
    observations: 'Proyecto finalizado a satisfacción del cliente.',
    createdAt: new Date(now.getTime() - 45 * 86400000).toISOString(),
    updatedAt: new Date().toISOString(),
    createdBy: 'Administrador'
  },
  {
    id: 'proj-4',
    date: getDateStr(-5),
    name: 'Diseño identidad corporativa y rotulación vehicular',
    clientId: 'cli-4',
    clientName: 'Clínica Odontológica Sonreír Bien',
    description: 'Rotulación de 3 unidades móviles con vinilo de alta durabilidad.',
    invoiceValue: 3800000,
    totalCosts: 950000,
    totalPaid: 1500000,
    balance: 2300000,
    profit: 2850000,
    profitMargin: 75,
    deliveryDate: getDateStr(20),
    status: 'DISEÑO',
    responsible: 'Laura Gómez',
    observations: 'En espera de aprobación del render 3D por parte de gerencia.',
    createdAt: new Date(now.getTime() - 5 * 86400000).toISOString(),
    updatedAt: new Date().toISOString(),
    createdBy: 'Administrador'
  },
  {
    id: 'proj-5',
    date: getDateStr(-18),
    name: 'Portal de citas médicas y sistema de turnos',
    clientId: 'cli-4',
    clientName: 'Clínica Odontológica Sonreír Bien',
    description: 'Aplicación web interna para agendamiento y llamadas de turno en sala.',
    invoiceValue: 4600000,
    totalCosts: 1100000,
    totalPaid: 2300000,
    balance: 2300000,
    profit: 3500000,
    profitMargin: 76.1,
    deliveryDate: getDateStr(2),
    status: 'REVISIÓN',
    responsible: 'David Herrera',
    observations: 'En pruebas de integración de base de datos.',
    createdAt: new Date(now.getTime() - 18 * 86400000).toISOString(),
    updatedAt: new Date().toISOString(),
    createdBy: 'Administrador'
  },
  {
    id: 'proj-6',
    date: getDateStr(-35),
    name: 'Stand publicitario modular para feria inmobiliaria',
    clientId: 'cli-2',
    clientName: 'Constructora Andina del Norte',
    description: 'Diseño y producción de stand tipo isla de 36m2.',
    invoiceValue: 9400000,
    totalCosts: 3900000,
    totalPaid: 9400000,
    balance: 0,
    profit: 5500000,
    profitMargin: 58.5,
    deliveryDate: getDateStr(-10),
    status: 'TERMINADO',
    responsible: 'Carlos Martínez',
    observations: 'Desmontado y guardado en bodega.',
    createdAt: new Date(now.getTime() - 35 * 86400000).toISOString(),
    updatedAt: new Date().toISOString(),
    createdBy: 'Administrador'
  }
];

export const INITIAL_INVOICES: Invoice[] = [
  {
    id: 'inv-1',
    invoiceNumber: 'FAC-1020',
    projectId: 'proj-1',
    projectName: 'Desarrollo de página web corporativa y plataforma B2B',
    clientId: 'cli-1',
    clientName: 'Empresa Demo - TechSol SAS',
    date: getDateStr(-12),
    dueDate: getDateStr(15),
    value: 5000000,
    totalPaid: 2000000,
    balance: 3000000,
    status: 'ABONO PARCIAL',
    observations: 'Factura correspondiente a fase 1 y 2',
    createdAt: new Date(now.getTime() - 12 * 86400000).toISOString(),
    updatedAt: new Date().toISOString()
  },
  {
    id: 'inv-2',
    invoiceNumber: 'FAC-1021',
    projectId: 'proj-2',
    projectName: 'Fachada volumétrica exterior y señalización arquitectónica',
    clientId: 'cli-2',
    clientName: 'Constructora Andina del Norte',
    date: getDateStr(-25),
    dueDate: getDateStr(5),
    value: 12500000,
    totalPaid: 8000000,
    balance: 4500000,
    status: 'ABONO PARCIAL',
    observations: 'Anticipo del 64% facturado y recibido',
    createdAt: new Date(now.getTime() - 25 * 86400000).toISOString(),
    updatedAt: new Date().toISOString()
  },
  {
    id: 'inv-3',
    invoiceNumber: 'FAC-1022',
    projectId: 'proj-3',
    projectName: 'Branding integral y señalética sedes gourmet',
    clientId: 'cli-3',
    clientName: 'Restaurantes Grupo Gourmet SAS',
    date: getDateStr(-45),
    dueDate: getDateStr(-5),
    value: 8200000,
    totalPaid: 8200000,
    balance: 0,
    status: 'PAGADA',
    observations: 'Factura totalmente cancelada',
    createdAt: new Date(now.getTime() - 45 * 86400000).toISOString(),
    updatedAt: new Date().toISOString()
  },
  {
    id: 'inv-4',
    invoiceNumber: 'FAC-1023',
    projectId: 'proj-4',
    projectName: 'Diseño identidad corporativa y rotulación vehicular',
    clientId: 'cli-4',
    clientName: 'Clínica Odontológica Sonreír Bien',
    date: getDateStr(-5),
    dueDate: getDateStr(20),
    value: 3800000,
    totalPaid: 1500000,
    balance: 2300000,
    status: 'ABONO PARCIAL',
    observations: 'Abono inicial recibido',
    createdAt: new Date(now.getTime() - 5 * 86400000).toISOString(),
    updatedAt: new Date().toISOString()
  },
  {
    id: 'inv-5',
    invoiceNumber: 'FAC-1024',
    projectId: 'proj-5',
    projectName: 'Portal de citas médicas y sistema de turnos',
    clientId: 'cli-4',
    clientName: 'Clínica Odontológica Sonreír Bien',
    date: getDateStr(-18),
    dueDate: getDateStr(-1),
    value: 4600000,
    totalPaid: 0,
    balance: 4600000,
    status: 'VENCIDA',
    observations: 'Cuenta pendiente de revisión con gerencia',
    createdAt: new Date(now.getTime() - 18 * 86400000).toISOString(),
    updatedAt: new Date().toISOString()
  }
];

export const INITIAL_PAYMENTS: Payment[] = [
  {
    id: 'pay-1',
    projectId: 'proj-1',
    projectName: 'Desarrollo de página web corporativa y plataforma B2B',
    invoiceId: 'inv-1',
    invoiceNumber: 'FAC-1020',
    clientId: 'cli-1',
    clientName: 'Empresa Demo - TechSol SAS',
    date: getDateStr(-11),
    amount: 2000000,
    method: 'Transferencia',
    reference: 'TRX-98450',
    observations: 'Abono inicial del 40%',
    createdAt: new Date(now.getTime() - 11 * 86400000).toISOString(),
    createdBy: 'Administrador'
  },
  {
    id: 'pay-2',
    projectId: 'proj-2',
    projectName: 'Fachada volumétrica exterior y señalización arquitectónica',
    invoiceId: 'inv-2',
    invoiceNumber: 'FAC-1021',
    clientId: 'cli-2',
    clientName: 'Constructora Andina del Norte',
    date: getDateStr(-20),
    amount: 8000000,
    method: 'PSE',
    reference: 'CUS-54129',
    observations: 'Anticipo para compra de materiales',
    createdAt: new Date(now.getTime() - 20 * 86400000).toISOString(),
    createdBy: 'Administrador'
  },
  {
    id: 'pay-3',
    projectId: 'proj-3',
    projectName: 'Branding integral y señalética sedes gourmet',
    invoiceId: 'inv-3',
    invoiceNumber: 'FAC-1022',
    clientId: 'cli-3',
    clientName: 'Restaurantes Grupo Gourmet SAS',
    date: getDateStr(-10),
    amount: 8200000,
    method: 'Transferencia',
    reference: 'TRX-98910',
    observations: 'Liquidación final a conformidad',
    createdAt: new Date(now.getTime() - 10 * 86400000).toISOString(),
    createdBy: 'Administrador'
  },
  {
    id: 'pay-4',
    projectId: 'proj-4',
    projectName: 'Diseño identidad corporativa y rotulación vehicular',
    invoiceId: 'inv-4',
    invoiceNumber: 'FAC-1023',
    clientId: 'cli-4',
    clientName: 'Clínica Odontológica Sonreír Bien',
    date: getDateStr(-4),
    amount: 1500000,
    method: 'Efectivo',
    reference: 'Recibo #451',
    observations: 'Abono para inicio de diagramación',
    createdAt: new Date(now.getTime() - 4 * 86400000).toISOString(),
    createdBy: 'Administrador'
  }
];

export const INITIAL_EXPENSES: Expense[] = [
  {
    id: 'exp-1',
    projectId: 'proj-1',
    projectName: 'Desarrollo de página web corporativa y plataforma B2B',
    date: getDateStr(-10),
    category: 'Software',
    description: 'Servidores cloud, licencia de pasarela y componentes de UI',
    provider: 'Hosting & Cloud SAS',
    amount: 1500000,
    paymentMethod: 'Tarjeta',
    observations: 'Factura #9081',
    createdAt: new Date(now.getTime() - 10 * 86400000).toISOString(),
    createdBy: 'Administrador'
  },
  {
    id: 'exp-2',
    projectId: 'proj-2',
    projectName: 'Fachada volumétrica exterior y señalización arquitectónica',
    date: getDateStr(-22),
    category: 'Materiales',
    description: 'Láminas de acero inoxidable 304 y acrílicos opal',
    provider: 'Distribuidora Metales Andina',
    amount: 3200000,
    paymentMethod: 'Transferencia',
    observations: 'Orden de compra #114',
    createdAt: new Date(now.getTime() - 22 * 86400000).toISOString(),
    createdBy: 'Administrador'
  },
  {
    id: 'exp-3',
    projectId: 'proj-2',
    projectName: 'Fachada volumétrica exterior y señalización arquitectónica',
    date: getDateStr(-15),
    category: 'Mano de obra',
    description: 'Soldadura, corte láser y armado de módulos luminosos',
    provider: 'Taller Metalmecánico del Norte',
    amount: 1600000,
    paymentMethod: 'Transferencia',
    observations: 'Pago operarios especializados',
    createdAt: new Date(now.getTime() - 15 * 86400000).toISOString(),
    createdBy: 'Administrador'
  },
  {
    id: 'exp-4',
    projectId: 'proj-3',
    projectName: 'Branding integral y señalética sedes gourmet',
    date: getDateStr(-30),
    category: 'Materiales',
    description: 'Cajas de luz LED, impresiones en vinilo y acrílicos grabados',
    provider: 'Graficorp Colombia',
    amount: 2600000,
    paymentMethod: 'Transferencia',
    observations: 'Factura cancelada',
    createdAt: new Date(now.getTime() - 30 * 86400000).toISOString(),
    createdBy: 'Administrador'
  }
];

export const INITIAL_LOGS: ActivityLog[] = [
  {
    id: 'log-1',
    action: 'Proyecto creado',
    details: 'Se creó el proyecto: Desarrollo de página web corporativa y plataforma B2B',
    user: 'Administrador',
    createdAt: new Date(now.getTime() - 12 * 86400000).toISOString()
  },
  {
    id: 'log-2',
    action: 'Abono registrado',
    details: 'Pago de $ 2.000.000 recibido mediante Transferencia (Ref: TRX-98450)',
    user: 'Administrador',
    createdAt: new Date(now.getTime() - 11 * 86400000).toISOString()
  },
  {
    id: 'log-3',
    action: 'Costo agregado',
    details: 'Costo de $ 1.500.000 registrado en categoría Software',
    user: 'Administrador',
    createdAt: new Date(now.getTime() - 10 * 86400000).toISOString()
  },
  {
    id: 'log-4',
    action: 'Estado cambiado de Diseño a Producción',
    details: 'El proyecto avanzó a la etapa de desarrollo y montaje',
    user: 'Administrador',
    createdAt: new Date(now.getTime() - 8 * 86400000).toISOString()
  }
];

// Helper functions for Local Storage
export function getLocalClients(): Client[] {
  try {
    const data = localStorage.getItem(CLIENTS_KEY);
    if (data) return JSON.parse(data);
    localStorage.setItem(CLIENTS_KEY, JSON.stringify([]));
    return [];
  } catch {
    return [];
  }
}

export function saveLocalClients(clients: Client[]): void {
  try {
    localStorage.setItem(CLIENTS_KEY, JSON.stringify(clients));
  } catch (e) {
    console.warn(e);
  }
}

export function getLocalProjects(): Project[] {
  try {
    const data = localStorage.getItem(PROJECTS_KEY);
    if (data) return JSON.parse(data);
    localStorage.setItem(PROJECTS_KEY, JSON.stringify([]));
    return [];
  } catch {
    return [];
  }
}

export function saveLocalProjects(projects: Project[]): void {
  try {
    localStorage.setItem(PROJECTS_KEY, JSON.stringify(projects));
  } catch (e) {
    console.warn(e);
  }
}

export function getLocalInvoices(): Invoice[] {
  try {
    const data = localStorage.getItem(INVOICES_KEY);
    if (data) return JSON.parse(data);
    localStorage.setItem(INVOICES_KEY, JSON.stringify([]));
    return [];
  } catch {
    return [];
  }
}

export function saveLocalInvoices(invoices: Invoice[]): void {
  try {
    localStorage.setItem(INVOICES_KEY, JSON.stringify(invoices));
  } catch (e) {
    console.warn(e);
  }
}

export function getLocalPayments(): Payment[] {
  try {
    const data = localStorage.getItem(PAYMENTS_KEY);
    if (data) return JSON.parse(data);
    localStorage.setItem(PAYMENTS_KEY, JSON.stringify([]));
    return [];
  } catch {
    return [];
  }
}

export function saveLocalPayments(payments: Payment[]): void {
  try {
    localStorage.setItem(PAYMENTS_KEY, JSON.stringify(payments));
  } catch (e) {
    console.warn(e);
  }
}

export function getLocalExpenses(): Expense[] {
  try {
    const data = localStorage.getItem(EXPENSES_KEY);
    if (data) return JSON.parse(data);
    localStorage.setItem(EXPENSES_KEY, JSON.stringify([]));
    return [];
  } catch {
    return [];
  }
}

export function saveLocalExpenses(expenses: Expense[]): void {
  try {
    localStorage.setItem(EXPENSES_KEY, JSON.stringify(expenses));
  } catch (e) {
    console.warn(e);
  }
}

export function getLocalLogs(): ActivityLog[] {
  try {
    const data = localStorage.getItem(LOGS_KEY);
    if (data) return JSON.parse(data);
    localStorage.setItem(LOGS_KEY, JSON.stringify([]));
    return [];
  } catch {
    return [];
  }
}

export function saveLocalLogs(logs: ActivityLog[]): void {
  try {
    localStorage.setItem(LOGS_KEY, JSON.stringify(logs));
  } catch (e) {
    console.warn(e);
  }
}

export const INITIAL_EXPENSE_TEMPLATES: MonthlyExpenseTemplate[] = [
  {
    id: 'tpl-1',
    name: 'Arriendo Local y Taller de Producción',
    category: 'Arriendo / Local',
    provider: 'Inmobiliaria El Parque SAS',
    defaultAmount: 2500000,
    dueDay: 5,
    notes: 'Pago antes del día 5 para descuento por pronto pago',
    active: true
  },
  {
    id: 'tpl-2',
    name: 'Suite Adobe Creative Cloud para Diseño',
    category: 'Software / Licencias',
    provider: 'Adobe Systems Inc.',
    defaultAmount: 260000,
    dueDay: 8,
    notes: 'Cargo automático a tarjeta corporativa',
    active: true
  },
  {
    id: 'tpl-3',
    name: 'Google Workspace & Servidor Hosting',
    category: 'Software / Licencias',
    provider: 'Google Cloud / Hostinger',
    defaultAmount: 115000,
    dueDay: 10,
    notes: 'Correos corporativos y hosting web',
    active: true
  },
  {
    id: 'tpl-4',
    name: 'Internet Fibra Óptica 500Mbps + Telefonía',
    category: 'Internet / Telefonía',
    provider: 'Claro Colombia Empresas',
    defaultAmount: 230000,
    dueDay: 12,
    notes: 'Cuenta empresarial #8945201',
    active: true
  },
  {
    id: 'tpl-5',
    name: 'Seguridad Social / EPS / ARL Nómina',
    category: 'Seguridad Social',
    provider: 'Planilla Integrada Aportes en Línea',
    defaultAmount: 850000,
    dueDay: 14,
    notes: 'Pago aportes parafiscales mes vencido',
    active: true
  },
  {
    id: 'tpl-6',
    name: 'Aseo, Cafetería y Suministros Taller',
    category: 'Aseo / Cafetería',
    provider: 'Distribuidora San Jorge',
    defaultAmount: 160000,
    dueDay: 15,
    notes: 'Café, agua botellón, implementos de limpieza',
    active: true
  },
  {
    id: 'tpl-7',
    name: 'Energía Eléctrica Taller y Oficinas',
    category: 'Servicios Públicos',
    provider: 'Enel Colombia',
    defaultAmount: 420000,
    dueDay: 18,
    notes: 'Consumo de maquinaria y corte láser',
    active: true
  },
  {
    id: 'tpl-8',
    name: 'Acueducto y Alcantarillado',
    category: 'Servicios Públicos',
    provider: 'Empresa de Acueducto de Bogotá',
    defaultAmount: 110000,
    dueDay: 20,
    notes: 'Factura bimestral / cuota estimada',
    active: true
  },
  {
    id: 'tpl-9',
    name: 'Asesoría Contable y Tributaria Mensual',
    category: 'Honorarios Contables / Legal',
    provider: 'Contador Público Andrés Salgado',
    defaultAmount: 500000,
    dueDay: 25,
    notes: 'Declaraciones DIAN, conciliación bancaria y nómina',
    active: true
  },
  {
    id: 'tpl-10',
    name: 'Nómina Base Operativa y Administrativa',
    category: 'Nómina / Sueldos',
    provider: 'Equipo Nova Business',
    defaultAmount: 4200000,
    dueDay: 30,
    notes: 'Transferencia a cuentas de nómina fin de mes',
    active: true
  }
];

export const INITIAL_MONTHLY_EXPENSES: MonthlyExpense[] = [
  // Mes en curso: 2026-10
  {
    id: 'mexp-1',
    name: 'Arriendo Local y Taller de Producción',
    category: 'Arriendo / Local',
    provider: 'Inmobiliaria El Parque SAS',
    monthYear: '2026-10',
    dueDate: '2026-10-05',
    amount: 2500000,
    status: 'PAGADO',
    isRecurring: true,
    recurringDay: 5,
    paidDate: '2026-10-04',
    paidAmount: 2500000,
    paymentMethod: 'Transferencia',
    paymentReference: 'TRF-BANCOL-89210',
    notes: 'Cancelado anticipado con descuento',
    createdAt: new Date(now.getFullYear(), 9, 1).toISOString(),
    updatedAt: new Date(now.getFullYear(), 9, 4).toISOString()
  },
  {
    id: 'mexp-2',
    name: 'Suite Adobe Creative Cloud para Diseño',
    category: 'Software / Licencias',
    provider: 'Adobe Systems Inc.',
    monthYear: '2026-10',
    dueDate: '2026-10-08',
    amount: 260000,
    status: 'PENDIENTE',
    isRecurring: true,
    recurringDay: 8,
    notes: 'Cobro automático programado',
    createdAt: new Date(now.getFullYear(), 9, 1).toISOString(),
    updatedAt: new Date(now.getFullYear(), 9, 1).toISOString()
  },
  {
    id: 'mexp-3',
    name: 'Google Workspace & Servidor Hosting',
    category: 'Software / Licencias',
    provider: 'Google Cloud / Hostinger',
    monthYear: '2026-10',
    dueDate: '2026-10-10',
    amount: 115000,
    status: 'PENDIENTE',
    isRecurring: true,
    recurringDay: 10,
    notes: 'Servicios en la nube y correos',
    createdAt: new Date(now.getFullYear(), 9, 1).toISOString(),
    updatedAt: new Date(now.getFullYear(), 9, 1).toISOString()
  },
  {
    id: 'mexp-4',
    name: 'Internet Fibra Óptica 500Mbps + Telefonía',
    category: 'Internet / Telefonía',
    provider: 'Claro Colombia Empresas',
    monthYear: '2026-10',
    dueDate: '2026-10-12',
    amount: 230000,
    status: 'PENDIENTE',
    isRecurring: true,
    recurringDay: 12,
    notes: 'Enlace principal taller',
    createdAt: new Date(now.getFullYear(), 9, 1).toISOString(),
    updatedAt: new Date(now.getFullYear(), 9, 1).toISOString()
  },
  {
    id: 'mexp-5',
    name: 'Seguridad Social / EPS / ARL Nómina',
    category: 'Seguridad Social',
    provider: 'Planilla Integrada Aportes en Línea',
    monthYear: '2026-10',
    dueDate: '2026-10-14',
    amount: 850000,
    status: 'PENDIENTE',
    isRecurring: true,
    recurringDay: 14,
    notes: 'Revisar novedades de personal antes de generar planilla',
    createdAt: new Date(now.getFullYear(), 9, 1).toISOString(),
    updatedAt: new Date(now.getFullYear(), 9, 1).toISOString()
  },
  {
    id: 'mexp-6',
    name: 'Energía Eléctrica Taller y Oficinas',
    category: 'Servicios Públicos',
    provider: 'Enel Colombia',
    monthYear: '2026-10',
    dueDate: '2026-10-18',
    amount: 420000,
    status: 'PENDIENTE',
    isRecurring: true,
    recurringDay: 18,
    notes: 'Medidor taller industrial',
    createdAt: new Date(now.getFullYear(), 9, 1).toISOString(),
    updatedAt: new Date(now.getFullYear(), 9, 1).toISOString()
  },
  {
    id: 'mexp-7',
    name: 'Asesoría Contable y Tributaria Mensual',
    category: 'Honorarios Contables / Legal',
    provider: 'Contador Público Andrés Salgado',
    monthYear: '2026-10',
    dueDate: '2026-10-25',
    amount: 500000,
    status: 'PENDIENTE',
    isRecurring: true,
    recurringDay: 25,
    notes: 'Cierre mensual contable',
    createdAt: new Date(now.getFullYear(), 9, 1).toISOString(),
    updatedAt: new Date(now.getFullYear(), 9, 1).toISOString()
  },
  {
    id: 'mexp-8',
    name: 'Nómina Base Operativa y Administrativa',
    category: 'Nómina / Sueldos',
    provider: 'Equipo Nova Business',
    monthYear: '2026-10',
    dueDate: '2026-10-30',
    amount: 4200000,
    status: 'PENDIENTE',
    isRecurring: true,
    recurringDay: 30,
    notes: 'Pago quincena / fin de mes',
    createdAt: new Date(now.getFullYear(), 9, 1).toISOString(),
    updatedAt: new Date(now.getFullYear(), 9, 1).toISOString()
  },

  // Mes anterior: 2026-09
  {
    id: 'mexp-sep-1',
    name: 'Arriendo Local y Taller de Producción',
    category: 'Arriendo / Local',
    provider: 'Inmobiliaria El Parque SAS',
    monthYear: '2026-09',
    dueDate: '2026-09-05',
    amount: 2500000,
    status: 'PAGADO',
    isRecurring: true,
    recurringDay: 5,
    paidDate: '2026-09-04',
    paidAmount: 2500000,
    paymentMethod: 'Transferencia',
    paymentReference: 'TRF-BANCOL-77120',
    notes: 'Pago mes septiembre',
    createdAt: new Date(now.getFullYear(), 8, 1).toISOString(),
    updatedAt: new Date(now.getFullYear(), 8, 4).toISOString()
  },
  {
    id: 'mexp-sep-2',
    name: 'Internet Fibra Óptica 500Mbps',
    category: 'Internet / Telefonía',
    provider: 'Claro Colombia Empresas',
    monthYear: '2026-09',
    dueDate: '2026-09-12',
    amount: 230000,
    status: 'PAGADO',
    isRecurring: true,
    recurringDay: 12,
    paidDate: '2026-09-11',
    paidAmount: 230000,
    paymentMethod: 'PSE',
    paymentReference: 'PSE-902188',
    notes: 'Factura pagada en línea',
    createdAt: new Date(now.getFullYear(), 8, 1).toISOString(),
    updatedAt: new Date(now.getFullYear(), 8, 11).toISOString()
  },
  {
    id: 'mexp-sep-3',
    name: 'Nómina Base Operativa y Administrativa',
    category: 'Nómina / Sueldos',
    provider: 'Equipo Nova Business',
    monthYear: '2026-09',
    dueDate: '2026-09-30',
    amount: 4200000,
    status: 'PAGADO',
    isRecurring: true,
    recurringDay: 30,
    paidDate: '2026-09-30',
    paidAmount: 4200000,
    paymentMethod: 'Transferencia',
    paymentReference: 'TRF-NOMINA-SEP',
    notes: 'Nómina pagada en fecha',
    createdAt: new Date(now.getFullYear(), 8, 1).toISOString(),
    updatedAt: new Date(now.getFullYear(), 8, 30).toISOString()
  }
];

export function getLocalMonthlyExpenses(): MonthlyExpense[] {
  try {
    const data = localStorage.getItem(MONTHLY_EXPENSES_KEY);
    if (data) return JSON.parse(data);
    localStorage.setItem(MONTHLY_EXPENSES_KEY, JSON.stringify([]));
    return [];
  } catch {
    return [];
  }
}

export function saveLocalMonthlyExpenses(expenses: MonthlyExpense[]): void {
  try {
    localStorage.setItem(MONTHLY_EXPENSES_KEY, JSON.stringify(expenses));
  } catch (e) {
    console.warn(e);
  }
}

export function getLocalExpenseTemplates(): MonthlyExpenseTemplate[] {
  try {
    const data = localStorage.getItem(EXPENSE_TEMPLATES_KEY);
    if (data) return JSON.parse(data);
    localStorage.setItem(EXPENSE_TEMPLATES_KEY, JSON.stringify([]));
    return [];
  } catch {
    return [];
  }
}

export function saveLocalExpenseTemplates(templates: MonthlyExpenseTemplate[]): void {
  try {
    localStorage.setItem(EXPENSE_TEMPLATES_KEY, JSON.stringify(templates));
  } catch (e) {
    console.warn(e);
  }
}

const LEGACY_LOCAL_INVENTORY_IDS = new Set<string>([
  'inv-item-1',
  'inv-item-2',
  'inv-item-3',
  'inv-item-4',
  'inv-item-5',
  'inv-item-6',
  'inv-item-7',
  'inv-item-8',
  'inv-item-9',
  'inv-item-10'
]);

const LEGACY_LOCAL_MOVEMENT_IDS = new Set<string>([
  'mov-1',
  'mov-2',
  'mov-3'
]);

export const INITIAL_INVENTORY: InventoryItem[] = [];

export const INITIAL_INVENTORY_MOVEMENTS: InventoryMovement[] = [];

export function getLocalInventory(): InventoryItem[] {
  try {
    const data = localStorage.getItem(INVENTORY_KEY);
    if (data) {
      const parsed: InventoryItem[] = JSON.parse(data);
      const cleaned = parsed.filter(item => !LEGACY_LOCAL_INVENTORY_IDS.has(item.id));
      if (cleaned.length !== parsed.length) {
        localStorage.setItem(INVENTORY_KEY, JSON.stringify(cleaned));
      }
      return cleaned;
    }
    localStorage.setItem(INVENTORY_KEY, JSON.stringify([]));
    return [];
  } catch {
    return [];
  }
}

export function saveLocalInventory(items: InventoryItem[]): void {
  try {
    localStorage.setItem(INVENTORY_KEY, JSON.stringify(items));
  } catch (e) {
    console.warn(e);
  }
}

export function getLocalInventoryMovements(): InventoryMovement[] {
  try {
    const data = localStorage.getItem(INVENTORY_MOVEMENTS_KEY);
    if (data) {
      const parsed: InventoryMovement[] = JSON.parse(data);
      const cleaned = parsed.filter(
        mov => !LEGACY_LOCAL_MOVEMENT_IDS.has(mov.id) && !LEGACY_LOCAL_INVENTORY_IDS.has(mov.productId)
      );
      if (cleaned.length !== parsed.length) {
        localStorage.setItem(INVENTORY_MOVEMENTS_KEY, JSON.stringify(cleaned));
      }
      return cleaned;
    }
    localStorage.setItem(INVENTORY_MOVEMENTS_KEY, JSON.stringify([]));
    return [];
  } catch {
    return [];
  }
}

export function saveLocalInventoryMovements(movements: InventoryMovement[]): void {
  try {
    localStorage.setItem(INVENTORY_MOVEMENTS_KEY, JSON.stringify(movements));
  } catch (e) {
    console.warn(e);
  }
}

export function resetAllLocalData(): void {
  localStorage.setItem(CLIENTS_KEY, JSON.stringify(INITIAL_CLIENTS));
  localStorage.setItem(PROJECTS_KEY, JSON.stringify(INITIAL_PROJECTS));
  localStorage.setItem(INVOICES_KEY, JSON.stringify(INITIAL_INVOICES));
  localStorage.setItem(PAYMENTS_KEY, JSON.stringify(INITIAL_PAYMENTS));
  localStorage.setItem(EXPENSES_KEY, JSON.stringify(INITIAL_EXPENSES));
  localStorage.setItem(MONTHLY_EXPENSES_KEY, JSON.stringify(INITIAL_MONTHLY_EXPENSES));
  localStorage.setItem(EXPENSE_TEMPLATES_KEY, JSON.stringify(INITIAL_EXPENSE_TEMPLATES));
  localStorage.setItem(INVENTORY_KEY, JSON.stringify(INITIAL_INVENTORY));
  localStorage.setItem(INVENTORY_MOVEMENTS_KEY, JSON.stringify(INITIAL_INVENTORY_MOVEMENTS));
  localStorage.setItem(LOGS_KEY, JSON.stringify(INITIAL_LOGS));
}

export function clearAllLocalData(): void {
  localStorage.setItem(CLIENTS_KEY, JSON.stringify([]));
  localStorage.setItem(PROJECTS_KEY, JSON.stringify([]));
  localStorage.setItem(INVOICES_KEY, JSON.stringify([]));
  localStorage.setItem(PAYMENTS_KEY, JSON.stringify([]));
  localStorage.setItem(EXPENSES_KEY, JSON.stringify([]));
  localStorage.setItem(MONTHLY_EXPENSES_KEY, JSON.stringify([]));
  localStorage.setItem(EXPENSE_TEMPLATES_KEY, JSON.stringify([]));
  localStorage.setItem(INVENTORY_KEY, JSON.stringify([]));
  localStorage.setItem(INVENTORY_MOVEMENTS_KEY, JSON.stringify([]));
  localStorage.setItem(LOGS_KEY, JSON.stringify([]));

  // Also clear inventory module & tenant operational caches (keep plans & theme untouched)
  localStorage.setItem('nova_inventory_products', JSON.stringify([]));
  localStorage.setItem('nova_inventory_categories', JSON.stringify([]));
  localStorage.setItem('nova_inventory_movements', JSON.stringify([]));
  localStorage.setItem('nova_inventory_suppliers', JSON.stringify([]));
  localStorage.setItem('nova_inventory_purchases', JSON.stringify([]));
  localStorage.setItem('nova_inventory_warehouses', JSON.stringify([]));
  localStorage.removeItem('nova_saas_companies');
  localStorage.removeItem('nova_saas_memberships');
  localStorage.removeItem('nova_saas_subscriptions');
  localStorage.removeItem('nova_saas_invitations');
  localStorage.removeItem('nova_active_company_id');
}

