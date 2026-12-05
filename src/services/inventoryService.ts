import { 
  collection, 
  doc, 
  setDoc, 
  updateDoc, 
  deleteDoc, 
  getDoc,
  getDocs, 
  query, 
  where, 
  onSnapshot 
} from 'firebase/firestore';
import { db, subscribeWhenAuthenticated } from '@/src/config/firebase';
import { 
  InventoryProduct, 
  InventoryCategory, 
  InventoryMovement, 
  InventorySupplier, 
  PurchaseOrder, 
  InventoryWarehouse,
  InventoryMovementType,
  ProductType,
  ProductUnit,
  ProductStatus,
  InvoiceItem
} from '@/src/types';
import { logActivity } from './activityService';
import { createExpense } from './expensesService';
import { recalculateProject } from './projectsService';
import { cleanFirestoreData } from '@/src/utils/cleanData';

// Firestore Collection Names
const PRODUCTS_COLLECTION = 'inventoryProducts';
const CATEGORIES_COLLECTION = 'inventoryCategories';
const MOVEMENTS_COLLECTION = 'inventoryMovements';
const SUPPLIERS_COLLECTION = 'inventorySuppliers';
const PURCHASES_COLLECTION = 'inventoryPurchases';
const WAREHOUSES_COLLECTION = 'inventoryWarehouses';

// LocalStorage Keys for instant cache and offline resilience
const LOCAL_PRODUCTS_KEY = 'nova_inventory_products';
const LOCAL_CATEGORIES_KEY = 'nova_inventory_categories';
const LOCAL_MOVEMENTS_KEY = 'nova_inventory_movements';
const LOCAL_SUPPLIERS_KEY = 'nova_inventory_suppliers';
const LOCAL_PURCHASES_KEY = 'nova_inventory_purchases';
const LOCAL_WAREHOUSES_KEY = 'nova_inventory_warehouses';

export function getActiveCompanyId(companyId?: string): string {
  return companyId || localStorage.getItem('nova_active_company_id') || 'comp-dh-publicidad';
}

// -------------------------------------------------------------------
// INITIAL SEED DATA FOR DEMO / NEW COMPANIES
// -------------------------------------------------------------------

export const DEFAULT_WAREHOUSE: InventoryWarehouse = {
  id: 'wh-main-default',
  companyId: 'comp-dh-publicidad',
  code: 'BOD-01',
  name: 'Bodega Principal - Taller de Producción',
  address: 'Calle 100 # 19-61, Nivel Taller',
  city: 'Bogotá',
  isDefault: true,
  active: true,
  createdAt: new Date().toISOString()
};

export const DEFAULT_CATEGORIES: InventoryCategory[] = [
  {
    id: 'cat-vinilos',
    companyId: 'comp-dh-publicidad',
    name: 'Vinilos y Adhesivos',
    description: 'Vinilos de corte, adhesivos brillantes, mates y microperforados',
    color: '#3B82F6', // Blue
    active: true,
    createdAt: new Date().toISOString()
  },
  {
    id: 'cat-lonas',
    companyId: 'comp-dh-publicidad',
    name: 'Lonas y Textiles',
    description: 'Lonas front, banner 13oz, blackout y canvas para gran formato',
    color: '#10B981', // Emerald
    active: true,
    createdAt: new Date().toISOString()
  },
  {
    id: 'cat-tintas',
    companyId: 'comp-dh-publicidad',
    name: 'Tintas y Solventes',
    description: 'Tintas ecosolventes, UV, solventes de limpieza y cabezales',
    color: '#8B5CF6', // Purple
    active: true,
    createdAt: new Date().toISOString()
  },
  {
    id: 'cat-rigidos',
    companyId: 'comp-dh-publicidad',
    name: 'Acrílicos y Rígidos',
    description: 'Láminas de acrílico colado, poliestireno, coroplast y MDF',
    color: '#F59E0B', // Amber
    active: true,
    createdAt: new Date().toISOString()
  },
  {
    id: 'cat-estructuras',
    companyId: 'comp-dh-publicidad',
    name: 'Estructuras y Displays',
    description: 'Roll-ups, arañas publicitarias, pendones y marcos de aluminio',
    color: '#EC4899', // Pink
    active: true,
    createdAt: new Date().toISOString()
  },
  {
    id: 'cat-insumos',
    companyId: 'comp-dh-publicidad',
    name: 'Insumos y Ferretería',
    description: 'Cintas doble faz, ojales, remaches, tornillería y fuentes LED',
    color: '#64748B', // Slate
    active: true,
    createdAt: new Date().toISOString()
  }
];

export const DEFAULT_SUPPLIERS: InventorySupplier[] = [
  {
    id: 'sup-1',
    companyId: 'comp-dh-publicidad',
    name: 'Distribuidora Gráfica Andina SAS',
    taxId: '900.812.334-1',
    contactName: 'Mateo Osorio',
    phone: '+57 311 890 1234',
    email: 'ventas@graficaandina.co',
    address: 'Av. Las Américas # 42-18',
    city: 'Bogotá',
    notes: 'Proveedor principal de vinilos adhesivos y lonas banner',
    status: 'ACTIVO',
    createdAt: new Date().toISOString()
  },
  {
    id: 'sup-2',
    companyId: 'comp-dh-publicidad',
    name: 'Insumos Ecosolventes de Colombia',
    taxId: '901.223.445-8',
    contactName: 'Sandra Milena Díaz',
    phone: '+57 320 445 6789',
    email: 'contacto@ecosolventescol.com',
    address: 'Carrera 68D # 15-20',
    city: 'Bogotá',
    notes: 'Tintas ecosolventes certificadas y líquidos de mantenimiento',
    status: 'ACTIVO',
    createdAt: new Date().toISOString()
  },
  {
    id: 'sup-3',
    companyId: 'comp-dh-publicidad',
    name: 'Acrílicos y Metales del Centro SAS',
    taxId: '900.567.890-3',
    contactName: 'Carlos Pineda',
    phone: '+57 315 678 9012',
    email: 'ventas@acrilicosdelcentro.com',
    address: 'Calle 13 # 28-40',
    city: 'Bogotá',
    notes: 'Láminas acrílicas 3mm y 5mm cristal y colores',
    status: 'ACTIVO',
    createdAt: new Date().toISOString()
  }
];

export const LEGACY_DEMO_PRODUCT_IDS = new Set<string>([
  'prod-vinilo-blanco-152',
  'prod-lona-banner-13oz',
  'prod-tinta-eco-kit',
  'prod-acrilico-3mm',
  'prod-display-rollup-85',
  'prod-cinta-doblefaz-3m'
]);

export const LEGACY_DEMO_MOVEMENT_IDS = new Set<string>([
  'mov-init-1',
  'mov-init-2'
]);

export const DEFAULT_PRODUCTS: InventoryProduct[] = [];

export const DEFAULT_MOVEMENTS: InventoryMovement[] = [];

function stripDemoProducts(items: InventoryProduct[]): InventoryProduct[] {
  return items.filter(p => !LEGACY_DEMO_PRODUCT_IDS.has(p.id));
}

function stripDemoMovements(items: InventoryMovement[]): InventoryMovement[] {
  return items.filter(
    m => !LEGACY_DEMO_MOVEMENT_IDS.has(m.id) && !LEGACY_DEMO_PRODUCT_IDS.has(m.productId)
  );
}

// -------------------------------------------------------------------
// LOCAL DATA CACHING HELPERS
// -------------------------------------------------------------------

function getLocalStore<T>(key: string, defaultVal: T[]): T[] {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) {
      localStorage.setItem(key, JSON.stringify(defaultVal));
      return defaultVal;
    }
    return JSON.parse(raw);
  } catch {
    return defaultVal;
  }
}

function setLocalStore<T>(key: string, data: T[]): void {
  try {
    localStorage.setItem(key, JSON.stringify(data));
  } catch (err) {
    console.warn(`Error setting local storage key ${key}:`, err);
  }
}

// -------------------------------------------------------------------
// CATEGORIES SERVICE
// -------------------------------------------------------------------

export function subscribeToCategories(
  callback: (categories: InventoryCategory[]) => void, 
  companyId?: string
): () => void {
  const activeCompanyId = getActiveCompanyId(companyId);

  // 1. Send cached data immediately
  const local = getLocalStore<InventoryCategory>(LOCAL_CATEGORIES_KEY, []);
  const filtered = local.filter(c => c.companyId === activeCompanyId || (!c.companyId && activeCompanyId === 'comp-dh-publicidad'));
  callback(filtered);

  const unsubscribe = subscribeWhenAuthenticated(() => {
    const q = query(collection(db, CATEGORIES_COLLECTION), where('companyId', '==', activeCompanyId));
    return onSnapshot(
      q,
      (snapshot) => {
        if (snapshot.empty && snapshot.metadata.fromCache) return;
        const cloud = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() })) as InventoryCategory[];
        cloud.sort((a, b) => a.name.localeCompare(b.name));
        setLocalStore(LOCAL_CATEGORIES_KEY, cloud);
        callback(cloud);
      },
      (err) => console.warn('Categories onSnapshot fallback:', err)
    );
  });

  return () => {
    unsubscribe();
  };
}

export async function createCategory(
  data: Omit<InventoryCategory, 'id' | 'companyId' | 'createdAt'>, 
  companyId?: string
): Promise<string> {
  const activeCompanyId = getActiveCompanyId(companyId);
  const id = `cat-${Date.now()}`;
  const newCat: InventoryCategory = {
    id,
    companyId: activeCompanyId,
    name: data.name.trim(),
    description: data.description?.trim() || '',
    color: data.color || '#3B82F6',
    active: data.active ?? true,
    createdAt: new Date().toISOString()
  };

  const local = getLocalStore<InventoryCategory>(LOCAL_CATEGORIES_KEY, DEFAULT_CATEGORIES);
  setLocalStore(LOCAL_CATEGORIES_KEY, [...local, newCat]);

  try {
    await setDoc(doc(db, CATEGORIES_COLLECTION, id), cleanFirestoreData(newCat));
  } catch (err) {
    console.warn('Firestore createCategory deferred:', err);
  }

  return id;
}

export async function updateCategory(
  id: string, 
  data: Partial<InventoryCategory>
): Promise<void> {
  const local = getLocalStore<InventoryCategory>(LOCAL_CATEGORIES_KEY, DEFAULT_CATEGORIES);
  const updated = local.map(c => c.id === id ? { ...c, ...data, updatedAt: new Date().toISOString() } : c);
  setLocalStore(LOCAL_CATEGORIES_KEY, updated);

  try {
    await updateDoc(doc(db, CATEGORIES_COLLECTION, id), cleanFirestoreData({
      ...data,
      updatedAt: new Date().toISOString()
    }));
  } catch (err) {
    console.warn('Firestore updateCategory deferred:', err);
  }
}

export async function deleteCategory(id: string): Promise<void> {
  const local = getLocalStore<InventoryCategory>(LOCAL_CATEGORIES_KEY, DEFAULT_CATEGORIES);
  setLocalStore(LOCAL_CATEGORIES_KEY, local.filter(c => c.id !== id));

  try {
    await deleteDoc(doc(db, CATEGORIES_COLLECTION, id));
  } catch (err) {
    console.warn('Firestore deleteCategory deferred:', err);
  }
}

// -------------------------------------------------------------------
// WAREHOUSES SERVICE
// -------------------------------------------------------------------

export function subscribeToWarehouses(
  callback: (warehouses: InventoryWarehouse[]) => void, 
  companyId?: string
): () => void {
  const activeCompanyId = getActiveCompanyId(companyId);
  const local = getLocalStore<InventoryWarehouse>(LOCAL_WAREHOUSES_KEY, []);
  const filtered = local.filter(w => w.companyId === activeCompanyId || (!w.companyId && activeCompanyId === 'comp-dh-publicidad'));
  callback(filtered);

  const unsubscribe = subscribeWhenAuthenticated(() => {
    const q = query(collection(db, WAREHOUSES_COLLECTION), where('companyId', '==', activeCompanyId));
    return onSnapshot(
      q,
      (snapshot) => {
        if (snapshot.empty && snapshot.metadata.fromCache) return;
        const list = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() })) as InventoryWarehouse[];
        setLocalStore(LOCAL_WAREHOUSES_KEY, list);
        callback(list);
      },
      (err) => console.warn('Warehouses onSnapshot fallback:', err)
    );
  });

  return () => {
    unsubscribe();
  };
}

export async function createWarehouse(
  data: Omit<InventoryWarehouse, 'id' | 'companyId' | 'createdAt'>, 
  companyId?: string
): Promise<string> {
  const activeCompanyId = getActiveCompanyId(companyId);
  const id = `wh-${Date.now()}`;
  const newWh: InventoryWarehouse = {
    id,
    companyId: activeCompanyId,
    code: data.code.trim().toUpperCase(),
    name: data.name.trim(),
    address: data.address?.trim() || '',
    city: data.city?.trim() || '',
    isDefault: data.isDefault ?? false,
    active: data.active ?? true,
    createdAt: new Date().toISOString()
  };

  const local = getLocalStore<InventoryWarehouse>(LOCAL_WAREHOUSES_KEY, [DEFAULT_WAREHOUSE]);
  setLocalStore(LOCAL_WAREHOUSES_KEY, [...local, newWh]);

  try {
    await setDoc(doc(db, WAREHOUSES_COLLECTION, id), cleanFirestoreData(newWh));
  } catch (err) {
    console.warn('Firestore createWarehouse deferred:', err);
  }

  return id;
}

export async function updateWarehouse(id: string, data: Partial<InventoryWarehouse>): Promise<void> {
  const local = getLocalStore<InventoryWarehouse>(LOCAL_WAREHOUSES_KEY, [DEFAULT_WAREHOUSE]);
  setLocalStore(LOCAL_WAREHOUSES_KEY, local.map(w => w.id === id ? { ...w, ...data } : w));

  try {
    await updateDoc(doc(db, WAREHOUSES_COLLECTION, id), cleanFirestoreData(data));
  } catch (err) {
    console.warn('Firestore updateWarehouse deferred:', err);
  }
}

// -------------------------------------------------------------------
// SUPPLIERS SERVICE
// -------------------------------------------------------------------

export function subscribeToSuppliers(
  callback: (suppliers: InventorySupplier[]) => void, 
  companyId?: string
): () => void {
  const activeCompanyId = getActiveCompanyId(companyId);
  const local = getLocalStore<InventorySupplier>(LOCAL_SUPPLIERS_KEY, []);
  const filtered = local.filter(s => s.companyId === activeCompanyId || (!s.companyId && activeCompanyId === 'comp-dh-publicidad'));
  callback(filtered);

  const unsubscribe = subscribeWhenAuthenticated(() => {
    const q = query(collection(db, SUPPLIERS_COLLECTION), where('companyId', '==', activeCompanyId));
    return onSnapshot(
      q,
      (snapshot) => {
        if (snapshot.empty && snapshot.metadata.fromCache) return;
        const list = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() })) as InventorySupplier[];
        list.sort((a, b) => a.name.localeCompare(b.name));
        setLocalStore(LOCAL_SUPPLIERS_KEY, list);
        callback(list);
      },
      (err) => console.warn('Suppliers onSnapshot fallback:', err)
    );
  });

  return () => {
    unsubscribe();
  };
}

export async function createSupplier(
  data: Omit<InventorySupplier, 'id' | 'companyId' | 'createdAt'>, 
  companyId?: string,
  userName: string = 'Administrador'
): Promise<string> {
  const activeCompanyId = getActiveCompanyId(companyId);
  const id = `sup-${Date.now()}`;
  const newSupplier: InventorySupplier = {
    id,
    companyId: activeCompanyId,
    name: data.name.trim(),
    taxId: data.taxId?.trim() || '',
    contactName: data.contactName?.trim() || '',
    phone: data.phone?.trim() || '',
    email: data.email?.trim() || '',
    address: data.address?.trim() || '',
    city: data.city?.trim() || '',
    notes: data.notes?.trim() || '',
    status: data.status || 'ACTIVO',
    createdAt: new Date().toISOString()
  };

  const local = getLocalStore<InventorySupplier>(LOCAL_SUPPLIERS_KEY, DEFAULT_SUPPLIERS);
  setLocalStore(LOCAL_SUPPLIERS_KEY, [newSupplier, ...local]);

  await logActivity('Proveedor registrado', `Se creó el proveedor: ${newSupplier.name}`, undefined, undefined, userName, activeCompanyId);

  try {
    await setDoc(doc(db, SUPPLIERS_COLLECTION, id), cleanFirestoreData(newSupplier));
  } catch (err) {
    console.warn('Firestore createSupplier deferred:', err);
  }

  return id;
}

export async function updateSupplier(id: string, data: Partial<InventorySupplier>): Promise<void> {
  const local = getLocalStore<InventorySupplier>(LOCAL_SUPPLIERS_KEY, DEFAULT_SUPPLIERS);
  setLocalStore(LOCAL_SUPPLIERS_KEY, local.map(s => s.id === id ? { ...s, ...data, updatedAt: new Date().toISOString() } : s));

  try {
    await updateDoc(doc(db, SUPPLIERS_COLLECTION, id), cleanFirestoreData({
      ...data,
      updatedAt: new Date().toISOString()
    }));
  } catch (err) {
    console.warn('Firestore updateSupplier deferred:', err);
  }
}

export async function deleteSupplier(id: string): Promise<void> {
  const local = getLocalStore<InventorySupplier>(LOCAL_SUPPLIERS_KEY, DEFAULT_SUPPLIERS);
  setLocalStore(LOCAL_SUPPLIERS_KEY, local.filter(s => s.id !== id));

  try {
    await deleteDoc(doc(db, SUPPLIERS_COLLECTION, id));
  } catch (err) {
    console.warn('Firestore deleteSupplier deferred:', err);
  }
}

// -------------------------------------------------------------------
// PRODUCTS SERVICE
// -------------------------------------------------------------------

export function subscribeToProducts(
  callback: (products: InventoryProduct[]) => void, 
  companyId?: string
): () => void {
  const resolveCompanyId = () => getActiveCompanyId(companyId);

  const emitLocal = () => {
    const activeCompanyId = resolveCompanyId();
    const rawLocal = getLocalStore<InventoryProduct>(LOCAL_PRODUCTS_KEY, []);
    const cleanedLocal = stripDemoProducts(rawLocal);
    if (cleanedLocal.length !== rawLocal.length) {
      setLocalStore(LOCAL_PRODUCTS_KEY, cleanedLocal);
    }
    const filtered = cleanedLocal.filter(
      p => p.companyId === activeCompanyId || (!p.companyId && activeCompanyId === 'comp-dh-publicidad')
    );
    filtered.sort((a, b) => a.name.localeCompare(b.name));
    callback(filtered);
  };

  emitLocal();

  let unsubscribeCloud: (() => void) | null = null;
  let isDisposed = false;

  const attachCloud = () => {
    if (unsubscribeCloud) {
      unsubscribeCloud();
      unsubscribeCloud = null;
    }
    if (isDisposed) return;

    const activeCompanyId = resolveCompanyId();
    unsubscribeCloud = subscribeWhenAuthenticated(() => {
      const q = query(collection(db, PRODUCTS_COLLECTION), where('companyId', '==', activeCompanyId));
      return onSnapshot(
        q,
        (snapshot) => {
          if (snapshot.empty && snapshot.metadata.fromCache) return;
          const allCloud = snapshot.docs.map(d => ({ id: d.id, ...d.data() })) as InventoryProduct[];

          // Automatically remove legacy demo products from Firestore if still present
          allCloud
            .filter(p => LEGACY_DEMO_PRODUCT_IDS.has(p.id))
            .forEach(p => {
              deleteDoc(doc(db, PRODUCTS_COLLECTION, p.id)).catch(() => {});
            });

          const list = stripDemoProducts(allCloud);
          list.sort((a, b) => a.name.localeCompare(b.name));

          // Preserve products cached from other companies when updating local store
          const existingLocal = stripDemoProducts(getLocalStore<InventoryProduct>(LOCAL_PRODUCTS_KEY, []));
          const others = existingLocal.filter(p => p.companyId && p.companyId !== activeCompanyId);
          setLocalStore(LOCAL_PRODUCTS_KEY, [...list, ...others]);

          callback(list);
        },
        (err) => console.warn('Products onSnapshot fallback:', err)
      );
    });
  };

  attachCloud();

  const onCompanySwitch = () => {
    emitLocal();
    if (!companyId) {
      attachCloud();
    }
  };
  const onLocalUpdate = () => emitLocal();

  window.addEventListener('nova_company_switched', onCompanySwitch);
  window.addEventListener('nova_inventory_products_updated', onLocalUpdate);

  return () => {
    isDisposed = true;
    window.removeEventListener('nova_company_switched', onCompanySwitch);
    window.removeEventListener('nova_inventory_products_updated', onLocalUpdate);
    if (unsubscribeCloud) {
      unsubscribeCloud();
    }
  };
}

export function getLocalProducts(companyId?: string): InventoryProduct[] {
  const activeCompanyId = getActiveCompanyId(companyId);
  const rawLocal = getLocalStore<InventoryProduct>(LOCAL_PRODUCTS_KEY, []);
  const cleanedLocal = stripDemoProducts(rawLocal);
  if (cleanedLocal.length !== rawLocal.length) {
    setLocalStore(LOCAL_PRODUCTS_KEY, cleanedLocal);
  }
  return cleanedLocal.filter(p => p.companyId === activeCompanyId || (!p.companyId && activeCompanyId === 'comp-dh-publicidad'));
}

export async function validateSkuUnique(sku: string, excludeProductId?: string, companyId?: string): Promise<boolean> {
  const activeCompanyId = getActiveCompanyId(companyId);
  const products = getLocalProducts(activeCompanyId);
  const cleanSku = sku.trim().toUpperCase();
  const exists = products.some(p => p.sku.trim().toUpperCase() === cleanSku && p.id !== excludeProductId);
  return !exists;
}

export interface CreateProductInput {
  sku: string;
  barcode?: string;
  name: string;
  description?: string;
  categoryId: string;
  categoryName?: string;
  type: ProductType;
  unit: ProductUnit;
  purchasePrice: number;
  salePrice: number;
  minStock: number;
  initialStock?: number;
  warehouseId?: string;
  warehouseName?: string;
  status?: ProductStatus;
  imageUrl?: string;
}

export async function createProduct(
  input: CreateProductInput, 
  userName: string = 'Administrador', 
  companyId?: string
): Promise<{ success: boolean; productId?: string; error?: string }> {
  const activeCompanyId = getActiveCompanyId(companyId);

  // 1. Validate SKU uniqueness within the company
  const isUnique = await validateSkuUnique(input.sku, undefined, activeCompanyId);
  if (!isUnique) {
    return { success: false, error: `El SKU o referencia '${input.sku}' ya está asignado a otro producto en esta empresa.` };
  }

  const id = `prod-${Date.now()}`;
  const now = new Date().toISOString();
  const initialStock = Number(input.initialStock) || 0;
  const purchasePrice = Number(input.purchasePrice) || 0;
  const salePrice = Number(input.salePrice) || 0;
  const minStock = Number(input.minStock) || 0;

  const newProduct: InventoryProduct = {
    id,
    companyId: activeCompanyId,
    sku: input.sku.trim().toUpperCase(),
    barcode: input.barcode?.trim() || '',
    name: input.name.trim(),
    description: input.description?.trim() || '',
    categoryId: input.categoryId,
    categoryName: input.categoryName || '',
    type: input.type,
    unit: input.unit,
    purchasePrice,
    averageCost: purchasePrice, // Initially equals purchase price
    salePrice,
    minStock,
    currentStock: initialStock,
    reservedStock: 0,
    availableStock: initialStock,
    warehouseId: input.warehouseId || DEFAULT_WAREHOUSE.id,
    warehouseName: input.warehouseName || DEFAULT_WAREHOUSE.name,
    status: input.status || 'ACTIVO',
    imageUrl: input.imageUrl || '',
    initialStock,
    createdAt: now,
    updatedAt: now,
    createdBy: userName
  };

  const local = getLocalStore<InventoryProduct>(LOCAL_PRODUCTS_KEY, DEFAULT_PRODUCTS);
  setLocalStore(LOCAL_PRODUCTS_KEY, [newProduct, ...local]);

  // If initial stock was given, record an explicit initial inventory movement
  if (initialStock > 0) {
    const initMovement: InventoryMovement = {
      id: `mov-init-${Date.now()}`,
      companyId: activeCompanyId,
      productId: id,
      productName: newProduct.name,
      sku: newProduct.sku,
      type: 'AJUSTE_POSITIVO',
      quantity: initialStock,
      unitCost: purchasePrice,
      totalCost: initialStock * purchasePrice,
      previousStock: 0,
      newStock: initialStock,
      date: now.split('T')[0],
      userId: userName,
      userName,
      reason: 'Carga de inventario inicial del producto',
      destinationWarehouseId: newProduct.warehouseId,
      status: 'CONFIRMADO',
      createdAt: now
    };

    const localMovements = getLocalStore<InventoryMovement>(LOCAL_MOVEMENTS_KEY, DEFAULT_MOVEMENTS);
    setLocalStore(LOCAL_MOVEMENTS_KEY, [initMovement, ...localMovements]);
    setDoc(doc(db, MOVEMENTS_COLLECTION, initMovement.id), cleanFirestoreData(initMovement)).catch(() => {});
  }

  await logActivity(
    'Producto creado', 
    `Se añadió el producto ${newProduct.name} (SKU: ${newProduct.sku}) con stock inicial de ${initialStock} ${newProduct.unit}`, 
    undefined, 
    undefined, 
    userName, 
    activeCompanyId
  );

  try {
    await setDoc(doc(db, PRODUCTS_COLLECTION, id), cleanFirestoreData(newProduct));
  } catch (err) {
    console.warn('Firestore createProduct deferred:', err);
  }

  return { success: true, productId: id };
}

export async function updateProduct(
  id: string, 
  data: Partial<InventoryProduct>, 
  userName: string = 'Administrador', 
  companyId?: string
): Promise<{ success: boolean; error?: string }> {
  const activeCompanyId = getActiveCompanyId(companyId);

  // If updating SKU, validate uniqueness
  if (data.sku) {
    const isUnique = await validateSkuUnique(data.sku, id, activeCompanyId);
    if (!isUnique) {
      return { success: false, error: `El SKU '${data.sku}' ya pertenece a otro producto.` };
    }
  }

  const local = getLocalStore<InventoryProduct>(LOCAL_PRODUCTS_KEY, DEFAULT_PRODUCTS);
  const existing = local.find(p => p.id === id);
  if (!existing) return { success: false, error: 'Producto no encontrado' };

  // Disallow direct arbitrary stock overwrite here; stock is managed through controlled movements
  const { currentStock, averageCost, ...safeUpdates } = data;

  const updatedProduct: InventoryProduct = {
    ...existing,
    ...safeUpdates,
    sku: safeUpdates.sku ? safeUpdates.sku.trim().toUpperCase() : existing.sku,
    updatedAt: new Date().toISOString()
  };

  setLocalStore(LOCAL_PRODUCTS_KEY, local.map(p => p.id === id ? updatedProduct : p));

  try {
    await updateDoc(doc(db, PRODUCTS_COLLECTION, id), cleanFirestoreData({
      ...safeUpdates,
      sku: updatedProduct.sku,
      updatedAt: updatedProduct.updatedAt
    }));
  } catch (err) {
    console.warn('Firestore updateProduct deferred:', err);
  }

  return { success: true };
}

export async function deleteProduct(
  id: string, 
  userName: string = 'Administrador', 
  companyId?: string
): Promise<void> {
  const activeCompanyId = getActiveCompanyId(companyId);
  const local = getLocalStore<InventoryProduct>(LOCAL_PRODUCTS_KEY, DEFAULT_PRODUCTS);
  const target = local.find(p => p.id === id);

  setLocalStore(LOCAL_PRODUCTS_KEY, local.filter(p => p.id !== id));

  if (target) {
    await logActivity('Producto eliminado', `Se eliminó el producto: ${target.name} (${target.sku})`, undefined, undefined, userName, activeCompanyId);
  }

  try {
    await deleteDoc(doc(db, PRODUCTS_COLLECTION, id));
  } catch (err) {
    console.warn('Firestore deleteProduct deferred:', err);
  }
}

// -------------------------------------------------------------------
// MOVEMENTS & KARDEX SERVICE (CONTROL DE EXISTENCIAS & COSTEO CPP)
// -------------------------------------------------------------------

export function subscribeToMovements(
  callback: (movements: InventoryMovement[]) => void, 
  companyId?: string
): () => void {
  const activeCompanyId = getActiveCompanyId(companyId);
  const rawLocal = getLocalStore<InventoryMovement>(LOCAL_MOVEMENTS_KEY, []);
  const cleanedLocal = stripDemoMovements(rawLocal);
  if (cleanedLocal.length !== rawLocal.length) {
    setLocalStore(LOCAL_MOVEMENTS_KEY, cleanedLocal);
  }
  const filtered = cleanedLocal.filter(m => m.companyId === activeCompanyId || (!m.companyId && activeCompanyId === 'comp-dh-publicidad'));
  callback(filtered);

  const unsubscribe = subscribeWhenAuthenticated(() => {
    const q = query(collection(db, MOVEMENTS_COLLECTION), where('companyId', '==', activeCompanyId));
    return onSnapshot(
      q,
      (snapshot) => {
        if (snapshot.empty && snapshot.metadata.fromCache) return;
        const allCloud = snapshot.docs.map(d => ({ id: d.id, ...d.data() })) as InventoryMovement[];

        // Automatically remove legacy demo movements from Firestore if still present
        allCloud
          .filter(m => LEGACY_DEMO_MOVEMENT_IDS.has(m.id) || LEGACY_DEMO_PRODUCT_IDS.has(m.productId))
          .forEach(m => {
            deleteDoc(doc(db, MOVEMENTS_COLLECTION, m.id)).catch(() => {});
          });

        const list = stripDemoMovements(allCloud);
        list.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
        setLocalStore(LOCAL_MOVEMENTS_KEY, list);
        callback(list);
      },
      (err) => console.warn('Movements onSnapshot fallback:', err)
    );
  });

  const handleLocalUpdate = () => {
    const updatedLocal = stripDemoMovements(getLocalStore<InventoryMovement>(LOCAL_MOVEMENTS_KEY, []));
    const updatedFiltered = updatedLocal.filter(
      m => m.companyId === activeCompanyId || (!m.companyId && activeCompanyId === 'comp-dh-publicidad')
    );
    callback(updatedFiltered);
  };

  if (typeof window !== 'undefined') {
    window.addEventListener('nova_inventory_movements_updated', handleLocalUpdate);
  }

  return () => {
    unsubscribe();
    if (typeof window !== 'undefined') {
      window.removeEventListener('nova_inventory_movements_updated', handleLocalUpdate);
    }
  };
}

export interface RegisterMovementInput {
  productId: string;
  type: InventoryMovementType;
  quantity: number;
  unitCost?: number; // Optional on exits (will use product.averageCost)
  reason: string;
  documentRef?: string;
  attachmentUrl?: string;
  attachmentName?: string;
  attachmentType?: string;
  attachmentSize?: number;
  projectId?: string;
  projectName?: string;
  invoiceId?: string;
  purchaseOrderId?: string;
  originWarehouseId?: string;
  destinationWarehouseId?: string;
  allowNegativeStock?: boolean;
  idempotencyKey?: string;
}

export async function registerMovement(
  input: RegisterMovementInput, 
  userName: string = 'Administrador', 
  companyId?: string
): Promise<{ success: boolean; movementId?: string; error?: string }> {
  const activeCompanyId = getActiveCompanyId(companyId);
  const now = new Date().toISOString();
  const quantity = Number(input.quantity) || 0;

  if (quantity <= 0) {
    return { success: false, error: 'La cantidad debe ser mayor a cero' };
  }

  // Idempotency check: prevent duplicate submissions
  if (input.idempotencyKey) {
    const existingMovements = getLocalStore<InventoryMovement>(LOCAL_MOVEMENTS_KEY, DEFAULT_MOVEMENTS);
    const dup = existingMovements.find(m => m.idempotencyKey === input.idempotencyKey);
    if (dup) {
      return { success: true, movementId: dup.id }; // Already processed safely
    }
  }

  // Fetch product (local cache first, fallback to Firestore so sales/invoices always find real cloud products)
  const products = getLocalProducts(activeCompanyId);
  let product = products.find(p => p.id === input.productId);
  if (!product) {
    try {
      const snap = await getDoc(doc(db, PRODUCTS_COLLECTION, input.productId));
      if (snap.exists()) {
        product = { id: snap.id, ...snap.data() } as InventoryProduct;
        const existingLocal = getLocalStore<InventoryProduct>(LOCAL_PRODUCTS_KEY, []);
        setLocalStore(LOCAL_PRODUCTS_KEY, [product, ...existingLocal.filter(p => p.id !== product!.id)]);
      }
    } catch (err) {
      console.warn('Firestore product lookup fallback failed:', err);
    }
  }
  if (!product) {
    return { success: false, error: 'Producto no encontrado' };
  }

  const previousStock = product.currentStock;
  let newStock = previousStock;
  let applicableUnitCost = product.averageCost || product.purchasePrice;
  let newAverageCost = product.averageCost;

  // Determine direction of movement
  const isIncoming = ['ENTRADA_COMPRA', 'DEVOLUCION_CLIENTE', 'AJUSTE_POSITIVO'].includes(input.type);
  const isOutgoing = ['SALIDA_VENTA', 'CONSUMO_PROYECTO', 'DEVOLUCION_PROVEEDOR', 'AJUSTE_NEGATIVO'].includes(input.type);
  const isTransfer = input.type === 'TRANSFERENCIA_BODEGA';

  if (isIncoming) {
    newStock = previousStock + quantity;
    const entryUnitCost = input.unitCost !== undefined ? Number(input.unitCost) : product.purchasePrice;
    applicableUnitCost = entryUnitCost;

    // Recalculate Weighted Average Cost (Costo Promedio Ponderado - CPP)
    // Formula: (CurrentStock * CurrentAvgCost + Qty * EntryCost) / (CurrentStock + Qty)
    const prevStockForCost = Math.max(previousStock, 0);
    const totalPreviousValue = prevStockForCost * (product.averageCost || entryUnitCost);
    const totalIncomingValue = quantity * entryUnitCost;
    const combinedUnits = prevStockForCost + quantity;

    if (combinedUnits > 0) {
      newAverageCost = Math.round((totalPreviousValue + totalIncomingValue) / combinedUnits);
    }
  } else if (isOutgoing) {
    // Validate stock to prevent negative inventory unless explicitly permitted
    if (previousStock < quantity && !input.allowNegativeStock) {
      return { 
        success: false, 
        error: `Existencias insuficientes. Stock actual de '${product.name}' es ${previousStock} ${product.unit}, se intentó descontar ${quantity}.` 
      };
    }
    newStock = previousStock - quantity;
    // For exits, the applicable cost is strictly the weighted average cost at that moment
    applicableUnitCost = product.averageCost || product.purchasePrice;
  } else if (isTransfer) {
    // Transfer does not change overall company stock, but can adjust warehouse tags
    newStock = previousStock;
  }

  const movementId = `mov-${Date.now()}-${Math.floor(Math.random() * 1000)}`;
  const totalCost = quantity * applicableUnitCost;

  const newMovement: InventoryMovement = {
    id: movementId,
    companyId: activeCompanyId,
    productId: product.id,
    productName: product.name,
    sku: product.sku,
    type: input.type,
    quantity,
    unitCost: applicableUnitCost,
    totalCost,
    previousStock,
    newStock,
    date: now.split('T')[0],
    userId: userName,
    userName,
    reason: input.reason.trim(),
    documentRef: input.documentRef?.trim() || '',
    attachmentUrl: input.attachmentUrl,
    attachmentName: input.attachmentName,
    attachmentType: input.attachmentType,
    attachmentSize: input.attachmentSize,
    projectId: input.projectId,
    projectName: input.projectName,
    invoiceId: input.invoiceId,
    purchaseOrderId: input.purchaseOrderId,
    originWarehouseId: input.originWarehouseId || product.warehouseId,
    destinationWarehouseId: input.destinationWarehouseId,
    status: 'CONFIRMADO',
    idempotencyKey: input.idempotencyKey,
    createdAt: now
  };

  // 1. Update product stock and average cost atomically in local cache
  const allProducts = getLocalStore<InventoryProduct>(LOCAL_PRODUCTS_KEY, DEFAULT_PRODUCTS);
  const updatedProducts = allProducts.map(p => {
    if (p.id === product.id) {
      return {
        ...p,
        currentStock: newStock,
        availableStock: Math.max(newStock - p.reservedStock, 0),
        averageCost: newAverageCost,
        purchasePrice: isIncoming && input.unitCost ? input.unitCost : p.purchasePrice,
        updatedAt: now
      };
    }
    return p;
  });
  setLocalStore(LOCAL_PRODUCTS_KEY, updatedProducts);

  // 2. Save movement
  const allMovements = getLocalStore<InventoryMovement>(LOCAL_MOVEMENTS_KEY, DEFAULT_MOVEMENTS);
  setLocalStore(LOCAL_MOVEMENTS_KEY, [newMovement, ...allMovements]);
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new Event('nova_inventory_movements_updated'));
  }

  // 3. Log Activity
  await logActivity(
    `Movimiento: ${input.type}`, 
    `${quantity} ${product.unit} de '${product.name}' (${input.reason}). Stock: ${previousStock} ➔ ${newStock}`, 
    input.projectId, 
    input.projectName, 
    userName, 
    activeCompanyId
  );

  // 4. Firestore Sync
  try {
    await setDoc(doc(db, MOVEMENTS_COLLECTION, movementId), cleanFirestoreData(newMovement));
    await updateDoc(doc(db, PRODUCTS_COLLECTION, product.id), cleanFirestoreData({
      currentStock: newStock,
      availableStock: Math.max(newStock - product.reservedStock, 0),
      averageCost: newAverageCost,
      purchasePrice: isIncoming && input.unitCost ? input.unitCost : product.purchasePrice,
      updatedAt: now
    }));
  } catch (err) {
    console.warn('Firestore movement sync postponed:', err);
  }

  return { success: true, movementId };
}

// Revert a confirmed movement via compensatory audit trail
export async function revertMovement(
  movementId: string, 
  reason: string, 
  userName: string = 'Administrador', 
  companyId?: string
): Promise<{ success: boolean; error?: string }> {
  const activeCompanyId = getActiveCompanyId(companyId);
  const allMovements = getLocalStore<InventoryMovement>(LOCAL_MOVEMENTS_KEY, DEFAULT_MOVEMENTS);
  const original = allMovements.find(m => m.id === movementId);

  if (!original) return { success: false, error: 'Movimiento no encontrado' };
  if (original.isReverted) return { success: false, error: 'Este movimiento ya fue revertido con anterioridad' };

  // Inverse movement type
  let inverseType: InventoryMovementType = 'REVERSION_MOVIMIENTO';
  const wasIncoming = ['ENTRADA_COMPRA', 'DEVOLUCION_CLIENTE', 'AJUSTE_POSITIVO'].includes(original.type);

  if (wasIncoming) {
    // Reverse an entry by making an exit
    inverseType = 'AJUSTE_NEGATIVO';
  } else {
    // Reverse an exit by making an entry
    inverseType = 'AJUSTE_POSITIVO';
  }

  const res = await registerMovement({
    productId: original.productId,
    type: inverseType,
    quantity: original.quantity,
    unitCost: original.unitCost,
    reason: `Reversión auditada de movimiento #${original.id}: ${reason}`,
    documentRef: original.documentRef || original.id
  }, userName, activeCompanyId);

  if (!res.success) return res;

  // Mark original movement as reverted
  const updatedMovements = allMovements.map(m => {
    if (m.id === movementId) {
      return {
        ...m,
        status: 'REVERTIDO' as const,
        isReverted: true,
        revertedByMovementId: res.movementId
      };
    }
    return m;
  });
  setLocalStore(LOCAL_MOVEMENTS_KEY, updatedMovements);

  try {
    await updateDoc(doc(db, MOVEMENTS_COLLECTION, movementId), cleanFirestoreData({
      status: 'REVERTIDO',
      isReverted: true,
      revertedByMovementId: res.movementId
    }));
  } catch (err) {
    console.warn('Firestore revertDoc update error:', err);
  }

  return { success: true };
}

// -------------------------------------------------------------------
// INTEGRATION 1: CONSUME MATERIALS FOR A PROJECT
// -------------------------------------------------------------------

export interface ProjectMaterialConsumptionInput {
  projectId: string;
  projectName?: string;
  productId: string;
  quantity: number;
  notes?: string;
}

export async function consumeMaterialForProject(
  input: ProjectMaterialConsumptionInput, 
  userName: string = 'Administrador', 
  companyId?: string
): Promise<{ success: boolean; movementId?: string; expenseId?: string; error?: string }> {
  const activeCompanyId = getActiveCompanyId(companyId);
  const products = getLocalProducts(activeCompanyId);
  const product = products.find(p => p.id === input.productId);
  if (!product) return { success: false, error: 'Producto no encontrado' };

  if (product.currentStock < input.quantity) {
    return {
      success: false,
      error: `Existencias insuficientes. Stock disponible: ${product.currentStock} ${product.unit}. Solicitado: ${input.quantity} ${product.unit}`
    };
  }

  // 1. Register Kardex movement
  const reasonText = `Consumo de material para proyecto: ${input.projectName || input.projectId}. ${input.notes || ''}`.trim();
  const movementRes = await registerMovement({
    productId: product.id,
    type: 'CONSUMO_PROYECTO',
    quantity: input.quantity,
    unitCost: product.averageCost,
    reason: reasonText,
    projectId: input.projectId,
    projectName: input.projectName,
    documentRef: input.projectId,
    idempotencyKey: `consumo-proj-${input.projectId}-${product.id}-${Date.now()}`
  }, userName, activeCompanyId);

  if (!movementRes.success || !movementRes.movementId) {
    return { success: false, error: movementRes.error };
  }

  const costTotal = input.quantity * (product.averageCost || product.purchasePrice);

  // 2. Register Expense in Project Costs (Category: Materiales)
  // This automatically calls recalculateProject(projectId) to reflect real project margin!
  const expenseId = await createExpense({
    companyId: activeCompanyId,
    projectId: input.projectId,
    projectName: input.projectName,
    date: new Date().toISOString().split('T')[0],
    category: 'Materiales',
    description: `[Inventario] ${input.quantity} ${product.unit} de ${product.name} (Ref: ${product.sku})`,
    provider: 'Inventario Interno',
    amount: costTotal,
    paymentMethod: 'Inventario',
    observations: `Movimiento de Kardex ID: ${movementRes.movementId}`
  }, userName, activeCompanyId);

  return { success: true, movementId: movementRes.movementId, expenseId };
}

// -------------------------------------------------------------------
// INTEGRATION 2: DEDUCT INVENTORY ON INVOICE SALE CONFIRMATION
// -------------------------------------------------------------------

export async function deductInventoryForInvoice(
  invoiceId: string, 
  invoiceNumber: string, 
  items: InvoiceItem[], 
  userName: string = 'Administrador', 
  companyId?: string
): Promise<{ success: boolean; deductedCount: number; errors: string[] }> {
  const activeCompanyId = getActiveCompanyId(companyId);
  let deductedCount = 0;
  const errors: string[] = [];

  for (const item of items) {
    if (!item.productId || !item.deductInventory) continue;

    const res = await registerMovement({
      productId: item.productId,
      type: 'SALIDA_VENTA',
      quantity: item.quantity,
      reason: `Venta facturada en documento ${invoiceNumber}`,
      invoiceId,
      documentRef: invoiceNumber,
      idempotencyKey: `invoice-deduct-${invoiceId}-${item.productId}`
    }, userName, activeCompanyId);

    if (res.success) {
      deductedCount++;
    } else if (res.error) {
      errors.push(`${item.productName}: ${res.error}`);
    }
  }

  return { success: errors.length === 0, deductedCount, errors };
}

// -------------------------------------------------------------------
// PURCHASES & SUPPLIER ORDERS SERVICE
// -------------------------------------------------------------------

export function subscribeToPurchases(
  callback: (purchases: PurchaseOrder[]) => void, 
  companyId?: string
): () => void {
  const activeCompanyId = getActiveCompanyId(companyId);
  const local = getLocalStore<PurchaseOrder>(LOCAL_PURCHASES_KEY, []);
  const filtered = local.filter(p => p.companyId === activeCompanyId || (!p.companyId && activeCompanyId === 'comp-dh-publicidad'));
  callback(filtered);

  const unsubscribe = subscribeWhenAuthenticated(() => {
    const q = query(collection(db, PURCHASES_COLLECTION), where('companyId', '==', activeCompanyId));
    return onSnapshot(
      q,
      (snapshot) => {
        if (snapshot.empty && snapshot.metadata.fromCache) return;
        const list = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() })) as PurchaseOrder[];
        list.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
        setLocalStore(LOCAL_PURCHASES_KEY, list);
        callback(list);
      },
      (err) => console.warn('Purchases onSnapshot fallback:', err)
    );
  });

  return () => {
    unsubscribe();
  };
}

export interface CreatePurchaseInput {
  supplierId: string;
  supplierName: string;
  expectedDeliveryDate?: string;
  items: Array<{
    productId: string;
    productName: string;
    sku: string;
    unit: ProductUnit;
    quantity: number;
    unitCost: number;
    taxRate?: number;
  }>;
  warehouseId?: string;
  warehouseName?: string;
  notes?: string;
}

export async function createPurchaseOrder(
  input: CreatePurchaseInput, 
  userName: string = 'Administrador', 
  companyId?: string
): Promise<string> {
  const activeCompanyId = getActiveCompanyId(companyId);
  const now = new Date().toISOString();
  const id = `po-${Date.now()}`;
  const orderNumber = `OC-${new Date().getFullYear()}-${Math.floor(1000 + Math.random() * 9000)}`;

  let subtotal = 0;
  let taxTotal = 0;

  const items = input.items.map((item, idx) => {
    const qty = Number(item.quantity) || 0;
    const cost = Number(item.unitCost) || 0;
    const itemSubtotal = qty * cost;
    const rate = Number(item.taxRate) || 0;
    const tax = Math.round(itemSubtotal * (rate / 100));
    const total = itemSubtotal + tax;

    subtotal += itemSubtotal;
    taxTotal += tax;

    return {
      id: `poi-${id}-${idx}`,
      productId: item.productId,
      productName: item.productName,
      sku: item.sku,
      unit: item.unit,
      quantity: qty,
      receivedQuantity: 0, // Starts at 0 until goods receipt is confirmed
      unitCost: cost,
      subtotal: itemSubtotal,
      taxRate: rate,
      taxAmount: tax,
      total
    };
  });

  const total = subtotal + taxTotal;

  const newOrder: PurchaseOrder = {
    id,
    companyId: activeCompanyId,
    orderNumber,
    supplierId: input.supplierId,
    supplierName: input.supplierName,
    date: now.split('T')[0],
    expectedDeliveryDate: input.expectedDeliveryDate,
    items,
    subtotal,
    taxTotal,
    total,
    status: 'PENDIENTE',
    warehouseId: input.warehouseId || DEFAULT_WAREHOUSE.id,
    warehouseName: input.warehouseName || DEFAULT_WAREHOUSE.name,
    notes: input.notes || '',
    createdBy: userName,
    createdAt: now,
    updatedAt: now
  };

  const local = getLocalStore<PurchaseOrder>(LOCAL_PURCHASES_KEY, []);
  setLocalStore(LOCAL_PURCHASES_KEY, [newOrder, ...local]);

  await logActivity(
    'Orden de compra creada', 
    `Se emitió la orden ${orderNumber} para ${input.supplierName} por valor de $${total.toLocaleString('es-CO')}`, 
    undefined, 
    undefined, 
    userName, 
    activeCompanyId
  );

  try {
    await setDoc(doc(db, PURCHASES_COLLECTION, id), cleanFirestoreData(newOrder));
  } catch (err) {
    console.warn('Firestore createPurchaseOrder deferred:', err);
  }

  return id;
}

// Receive partial or total goods from a purchase order
export async function receivePurchaseItems(
  purchaseId: string, 
  receiptItems: Array<{ productId: string; receivedNowQty: number; unitCost: number }>, 
  userName: string = 'Administrador', 
  companyId?: string
): Promise<{ success: boolean; error?: string }> {
  const activeCompanyId = getActiveCompanyId(companyId);
  const allOrders = getLocalStore<PurchaseOrder>(LOCAL_PURCHASES_KEY, []);
  const order = allOrders.find(o => o.id === purchaseId);
  if (!order) return { success: false, error: 'Orden de compra no encontrada' };

  if (order.status === 'RECIBIDO' || order.status === 'CANCELADO') {
    return { success: false, error: `La orden está en estado ${order.status} y no admite nuevas recepciones.` };
  }

  const now = new Date().toISOString();
  let totalPendingBefore = 0;
  let totalPendingAfter = 0;

  // Process each item received
  const updatedItems = order.items.map(item => {
    const receipt = receiptItems.find(r => r.productId === item.productId);
    const pendingBefore = Math.max(item.quantity - item.receivedQuantity, 0);
    totalPendingBefore += pendingBefore;

    if (!receipt || receipt.receivedNowQty <= 0) {
      totalPendingAfter += pendingBefore;
      return item;
    }

    const qtyToReceive = Math.min(receipt.receivedNowQty, pendingBefore);
    const newReceivedQty = item.receivedQuantity + qtyToReceive;
    const remainingPending = Math.max(item.quantity - newReceivedQty, 0);
    totalPendingAfter += remainingPending;

    // Increment inventory via controlled ENTRADA_COMPRA movement
    if (qtyToReceive > 0) {
      registerMovement({
        productId: item.productId,
        type: 'ENTRADA_COMPRA',
        quantity: qtyToReceive,
        unitCost: receipt.unitCost || item.unitCost,
        reason: `Recepción de mercancía según Orden de Compra ${order.orderNumber}`,
        purchaseOrderId: order.id,
        documentRef: order.orderNumber,
        destinationWarehouseId: order.warehouseId,
        idempotencyKey: `rcv-${order.id}-${item.productId}-${newReceivedQty}`
      }, userName, activeCompanyId).catch(err => console.warn('Movement error on goods receipt:', err));
    }

    return {
      ...item,
      receivedQuantity: newReceivedQty
    };
  });

  const newStatus = totalPendingAfter === 0 ? 'RECIBIDO' : 'PARCIALMENTE_RECIBIDO';

  const updatedOrder: PurchaseOrder = {
    ...order,
    items: updatedItems,
    status: newStatus,
    receivedAt: now,
    receivedBy: userName,
    updatedAt: now
  };

  setLocalStore(LOCAL_PURCHASES_KEY, allOrders.map(o => o.id === purchaseId ? updatedOrder : o));

  await logActivity(
    'Recepción de compras', 
    `Recepción registrada para orden ${order.orderNumber} (Estado: ${newStatus})`, 
    undefined, 
    undefined, 
    userName, 
    activeCompanyId
  );

  try {
    await updateDoc(doc(db, PURCHASES_COLLECTION, purchaseId), cleanFirestoreData({
      items: updatedItems,
      status: newStatus,
      receivedAt: now,
      receivedBy: userName,
      updatedAt: now
    }));
  } catch (err) {
    console.warn('Firestore receivePurchaseItems deferred:', err);
  }

  return { success: true };
}
