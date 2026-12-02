import React, { useState, useEffect } from 'react';
import { useSearchParams } from 'react-router-dom';
import { 
  Package, 
  Boxes, 
  Layers, 
  RefreshCw, 
  ShoppingCart, 
  Truck, 
  Building2, 
  BarChart3, 
  Plus, 
  FolderKanban,
  Lock,
  Search,
  Sparkles
} from 'lucide-react';
import { useAuth } from '@/src/context/AuthContext';
import { useTenant } from '@/src/context/TenantContext';
import { 
  InventoryProduct, 
  InventoryCategory, 
  InventoryMovement, 
  InventorySupplier, 
  PurchaseOrder, 
  InventoryWarehouse,
  Project,
  InventoryPlanPermissions
} from '@/src/types';
import { 
  subscribeToProducts, 
  subscribeToCategories, 
  subscribeToMovements, 
  subscribeToSuppliers, 
  subscribeToPurchases, 
  subscribeToWarehouses,
  getActiveCompanyId 
} from '@/src/services/inventoryService';
import { subscribeToProjects } from '@/src/services/projectsService';
import { getInventoryPlanPermissions } from '@/src/services/saasService';
import { InventoryDashboard } from '@/src/components/inventory/InventoryDashboard';
import { ProductsTab } from '@/src/components/inventory/ProductsTab';
import { ProductModal } from '@/src/components/inventory/ProductModal';
import { ProductDetailModal } from '@/src/components/inventory/ProductDetailModal';
import { CategoriesTab } from '@/src/components/inventory/CategoriesTab';
import { MovementsTab } from '@/src/components/inventory/MovementsTab';
import { MovementModal } from '@/src/components/inventory/MovementModal';
import { PurchasesTab } from '@/src/components/inventory/PurchasesTab';
import { SuppliersTab } from '@/src/components/inventory/SuppliersTab';
import { WarehousesTab } from '@/src/components/inventory/WarehousesTab';
import { ProjectConsumptionModal } from '@/src/components/inventory/ProjectConsumptionModal';
import { InventoryReportsTab } from '@/src/components/inventory/InventoryReportsTab';
import { LoadingState } from '@/src/components/common/LoadingState';

type InventoryTabId = 
  | 'resumen' 
  | 'productos' 
  | 'categorias' 
  | 'movimientos' 
  | 'compras' 
  | 'proveedores' 
  | 'bodegas' 
  | 'reportes';

export const Inventory: React.FC = () => {
  const { user } = useAuth();
  const { currentCompany, currentPlan } = useTenant();
  const activeCompanyId = currentCompany?.id || getActiveCompanyId();

  // Plan permissions
  const permissions: InventoryPlanPermissions = getInventoryPlanPermissions(currentPlan?.planId);

  // URL search params sync
  const [searchParams, setSearchParams] = useSearchParams();
  const tabFromUrl = searchParams.get('tab') as InventoryTabId | null;

  // Active tab state
  const [activeTab, setActiveTab] = useState<InventoryTabId>(() => {
    const validTabs: InventoryTabId[] = [
      'resumen', 'productos', 'categorias', 'movimientos', 
      'compras', 'proveedores', 'bodegas', 'reportes'
    ];
    return tabFromUrl && validTabs.includes(tabFromUrl) ? tabFromUrl : 'resumen';
  });

  useEffect(() => {
    if (tabFromUrl && tabFromUrl !== activeTab) {
      setActiveTab(tabFromUrl);
    }
  }, [tabFromUrl]);

  const handleTabChange = (newTab: InventoryTabId) => {
    setActiveTab(newTab);
    setSearchParams({ tab: newTab });
  };

  // Live collections
  const [products, setProducts] = useState<InventoryProduct[]>([]);
  const [categories, setCategories] = useState<InventoryCategory[]>([]);
  const [movements, setMovements] = useState<InventoryMovement[]>([]);
  const [suppliers, setSuppliers] = useState<InventorySupplier[]>([]);
  const [purchases, setPurchases] = useState<PurchaseOrder[]>([]);
  const [warehouses, setWarehouses] = useState<InventoryWarehouse[]>([]);
  const [projects, setProjects] = useState<Project[]>([]);
  const [loading, setLoading] = useState(true);

  // Modals state
  const [isProductModalOpen, setIsProductModalOpen] = useState(false);
  const [productToEdit, setProductToEdit] = useState<InventoryProduct | null>(null);
  const [selectedProductForDetail, setSelectedProductForDetail] = useState<InventoryProduct | null>(null);
  const [isMovementModalOpen, setIsMovementModalOpen] = useState(false);
  const [movementInitialProduct, setMovementInitialProduct] = useState<InventoryProduct | null>(null);
  const [isConsumptionModalOpen, setIsConsumptionModalOpen] = useState(false);
  const [consumptionInitialProduct, setConsumptionInitialProduct] = useState<InventoryProduct | null>(null);

  useEffect(() => {
    setLoading(true);
    const unsubProd = subscribeToProducts(setProducts, activeCompanyId);
    const unsubCat = subscribeToCategories(setCategories, activeCompanyId);
    const unsubMov = subscribeToMovements(setMovements, activeCompanyId);
    const unsubSup = subscribeToSuppliers(setSuppliers, activeCompanyId);
    const unsubPur = subscribeToPurchases(setPurchases, activeCompanyId);
    const unsubWh = subscribeToWarehouses(setWarehouses, activeCompanyId);
    const unsubProj = subscribeToProjects(setProjects, activeCompanyId);

    const timer = setTimeout(() => setLoading(false), 200);

    return () => {
      clearTimeout(timer);
      unsubProd();
      unsubCat();
      unsubMov();
      unsubSup();
      unsubPur();
      unsubWh();
      unsubProj();
    };
  }, [activeCompanyId]);

  const tabs: { id: InventoryTabId; label: string; icon: React.ElementType; requiresPlan?: 'business' | 'enterprise' }[] = [
    { id: 'resumen', label: 'Resumen', icon: Boxes },
    { id: 'productos', label: 'Productos', icon: Package },
    { id: 'categorias', label: 'Categorías', icon: Layers },
    { id: 'movimientos', label: 'Movimientos', icon: RefreshCw },
    { id: 'compras', label: 'Compras', icon: ShoppingCart, requiresPlan: permissions.allowPurchases ? undefined : 'business' },
    { id: 'proveedores', label: 'Proveedores', icon: Truck, requiresPlan: permissions.allowSuppliers ? undefined : 'business' },
    { id: 'bodegas', label: 'Bodegas', icon: Building2 },
    { id: 'reportes', label: 'Reportes', icon: BarChart3, requiresPlan: permissions.allowValuationReports ? undefined : 'business' },
  ];

  const handleOpenProductCreate = () => {
    setProductToEdit(null);
    setIsProductModalOpen(true);
  };

  const handleOpenProductEdit = (prod: InventoryProduct) => {
    setProductToEdit(prod);
    setIsProductModalOpen(true);
  };

  const handleOpenMovementModalForProduct = (prod?: InventoryProduct) => {
    setMovementInitialProduct(prod || null);
    setIsMovementModalOpen(true);
  };

  const handleOpenConsumptionModalForProduct = (prod?: InventoryProduct) => {
    setConsumptionInitialProduct(prod || null);
    setIsConsumptionModalOpen(true);
  };

  if (loading && products.length === 0) {
    return (
      <div className="py-20 flex justify-center">
        <LoadingState message="Cargando inventario empresarial y existencias..." />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Top Navigation Bar with Tabs */}
      <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 shadow-xs overflow-hidden">
        <div className="flex items-center overflow-x-auto p-1.5 scrollbar-thin scrollbar-thumb-slate-300 dark:scrollbar-thumb-slate-700">
          {tabs.map(tab => {
            const Icon = tab.icon;
            const isActive = activeTab === tab.id;
            const isLocked = tab.requiresPlan !== undefined;

            return (
              <button
                key={tab.id}
                onClick={() => handleTabChange(tab.id)}
                className={`flex items-center gap-2 px-3.5 py-2 rounded-lg text-xs font-semibold whitespace-nowrap transition-all ${
                  isActive
                    ? 'bg-blue-600 text-white shadow-xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800'
                }`}
              >
                <Icon className={`w-4 h-4 ${isActive ? 'text-white' : 'text-slate-400'}`} />
                <span>{tab.label}</span>
                {isLocked && (
                  <span className="text-[9px] font-bold px-1.5 py-0.2 rounded bg-amber-100 dark:bg-amber-950/80 text-amber-700 dark:text-amber-400 border border-amber-300 dark:border-amber-800 flex items-center gap-0.5">
                    <Lock className="w-2.5 h-2.5" /> Plan {tab.requiresPlan}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </div>

      {/* Tab Content */}
      {activeTab === 'resumen' && (
        <InventoryDashboard
          products={products}
          movements={movements}
          purchases={purchases}
          categories={categories}
          warehouses={warehouses}
          onOpenProductModal={handleOpenProductCreate}
          onOpenMovementModal={() => handleOpenMovementModalForProduct()}
          onOpenConsumptionModal={() => handleOpenConsumptionModalForProduct()}
          onOpenPurchaseModal={() => handleTabChange('compras')}
          onSelectProduct={prod => setSelectedProductForDetail(prod)}
          onSwitchTab={tab => handleTabChange(tab as InventoryTabId)}
        />
      )}

      {activeTab === 'productos' && (
        <ProductsTab
          products={products}
          categories={categories}
          warehouses={warehouses}
          onOpenCreateModal={handleOpenProductCreate}
          onEditProduct={handleOpenProductEdit}
          onSelectProduct={prod => setSelectedProductForDetail(prod)}
          onConsumeProduct={handleOpenConsumptionModalForProduct}
          companyId={activeCompanyId}
          userName={user?.displayName || 'Administrador'}
        />
      )}

      {activeTab === 'categorias' && (
        <CategoriesTab
          categories={categories}
          products={products}
          companyId={activeCompanyId}
          userName={user?.displayName || 'Administrador'}
        />
      )}

      {activeTab === 'movimientos' && (
        <MovementsTab
          movements={movements}
          products={products}
          onOpenNewMovement={() => handleOpenMovementModalForProduct()}
          onOpenConsumptionModal={() => handleOpenConsumptionModalForProduct()}
          companyId={activeCompanyId}
          userName={user?.displayName || 'Administrador'}
        />
      )}

      {activeTab === 'compras' && (
        permissions.allowPurchases ? (
          <PurchasesTab
            purchases={purchases}
            suppliers={suppliers}
            products={products}
            warehouses={warehouses}
            onRefresh={() => {}}
            companyId={activeCompanyId}
            userName={user?.displayName || 'Administrador'}
          />
        ) : (
          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-8 text-center max-w-lg mx-auto shadow-xs">
            <div className="w-14 h-14 rounded-2xl bg-amber-50 dark:bg-amber-950/80 text-amber-600 dark:text-amber-400 flex items-center justify-center mx-auto mb-4 border border-amber-200 dark:border-amber-800">
              <Lock className="w-7 h-7" />
            </div>
            <h3 className="text-base font-bold text-slate-900 dark:text-white mb-2">
              Módulo de Compras incluido en NOVA Business
            </h3>
            <p className="text-xs text-slate-500 mb-6 leading-relaxed">
              El plan Essential incluye el catálogo de productos y stock básico. Para emitir órdenes de compra a proveedores, gestionar recepciones parciales y automatizar el costeo CPP, actualiza al plan Business.
            </p>
            <button
              onClick={() => setActiveTab('resumen')}
              className="px-5 py-2 bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold rounded-lg shadow-xs"
            >
              Volver al Resumen de Inventario
            </button>
          </div>
        )
      )}

      {activeTab === 'proveedores' && (
        permissions.allowSuppliers ? (
          <SuppliersTab
            suppliers={suppliers}
            companyId={activeCompanyId}
            userName={user?.displayName || 'Administrador'}
          />
        ) : (
          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-8 text-center max-w-lg mx-auto shadow-xs">
            <div className="w-14 h-14 rounded-2xl bg-amber-50 dark:bg-amber-950/80 text-amber-600 dark:text-amber-400 flex items-center justify-center mx-auto mb-4 border border-amber-200 dark:border-amber-800">
              <Lock className="w-7 h-7" />
            </div>
            <h3 className="text-base font-bold text-slate-900 dark:text-white mb-2">
              Directorio de Proveedores disponible en NOVA Business
            </h3>
            <p className="text-xs text-slate-500 mb-6 leading-relaxed">
              Administra proveedores, contactos comerciales, condiciones de crédito y vinculación directa con órdenes de compra.
            </p>
            <button
              onClick={() => setActiveTab('resumen')}
              className="px-5 py-2 bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold rounded-lg shadow-xs"
            >
              Volver al Resumen de Inventario
            </button>
          </div>
        )
      )}

      {activeTab === 'bodegas' && (
        <WarehousesTab
          warehouses={warehouses}
          products={products}
          permissions={permissions}
          companyId={activeCompanyId}
          userName={user?.displayName || 'Administrador'}
        />
      )}

      {activeTab === 'reportes' && (
        <InventoryReportsTab
          products={products}
          movements={movements}
          purchases={purchases}
          categories={categories}
          projects={projects}
        />
      )}

      {/* Product Modal (Create / Edit) */}
      <ProductModal
        isOpen={isProductModalOpen}
        onClose={() => setIsProductModalOpen(false)}
        productToEdit={productToEdit}
        categories={categories}
        warehouses={warehouses}
        onSaved={() => {}}
        companyId={activeCompanyId}
        userName={user?.displayName || 'Administrador'}
      />

      {/* Product Detail Modal (Kardex inspection) */}
      <ProductDetailModal
        product={selectedProductForDetail}
        movements={movements}
        onClose={() => setSelectedProductForDetail(null)}
        onEdit={prod => {
          setSelectedProductForDetail(null);
          handleOpenProductEdit(prod);
        }}
        onAddMovement={prod => {
          setSelectedProductForDetail(null);
          handleOpenMovementModalForProduct(prod);
        }}
        onConsumeProject={prod => {
          setSelectedProductForDetail(null);
          handleOpenConsumptionModalForProduct(prod);
        }}
      />

      {/* Manual Movement Modal */}
      <MovementModal
        isOpen={isMovementModalOpen}
        onClose={() => setIsMovementModalOpen(false)}
        products={products}
        warehouses={warehouses}
        initialProduct={movementInitialProduct}
        onSaved={() => {}}
        companyId={activeCompanyId}
        userName={user?.displayName || 'Administrador'}
      />

      {/* Project Consumption Modal */}
      <ProjectConsumptionModal
        isOpen={isConsumptionModalOpen}
        onClose={() => setIsConsumptionModalOpen(false)}
        projects={projects}
        products={products}
        initialProduct={consumptionInitialProduct}
        onConsumed={() => {}}
        companyId={activeCompanyId}
        userName={user?.displayName || 'Administrador'}
      />
    </div>
  );
};
