import { lazy, Suspense } from 'react';
import { BrowserRouter, Route, Routes } from 'react-router-dom';
import { ThemeProvider } from './app/theme.js';
import { Login, Protected } from './features/auth/Auth.js';
import type { Role } from './types/index.js';
import { AppShell } from './layouts/AppShell.js';
import { NotFound } from './components/ui.js';
import { RouteBoundary } from './app/RouteBoundary.js';
import { AppToaster } from './app/Toaster.js';
import './styles.css';

const Dashboard = lazy(() =>
  import('./features/dashboard/DashboardPage.js').then((m) => ({ default: m.Dashboard })),
);
const Customers = lazy(() =>
  import('./features/customers/CustomersPage.js').then((m) => ({ default: m.Customers })),
);
const CustomerDetail = lazy(() =>
  import('./features/customers/CustomerDetailPage.js').then((m) => ({ default: m.CustomerDetail })),
);
const Products = lazy(() =>
  import('./features/products/ProductsPage.js').then((m) => ({ default: m.Products })),
);
const ProductDetail = lazy(() =>
  import('./features/products/ProductDetailPage.js').then((m) => ({ default: m.ProductDetail })),
);
const Orders = lazy(() =>
  import('./features/orders/OrdersPage.js').then((m) => ({ default: m.Orders })),
);
const OrderDetail = lazy(() =>
  import('./features/orders/OrderDetailPage.js').then((m) => ({ default: m.OrderDetail })),
);
const Inventory = lazy(() =>
  import('./features/inventory/InventoryPage.js').then((m) => ({ default: m.Inventory })),
);
const Invoices = lazy(() =>
  import('./features/invoices/InvoicesPage.js').then((m) => ({ default: m.Invoices })),
);
const InvoiceDetail = lazy(() =>
  import('./features/invoices/InvoiceDetailPage.js').then((m) => ({ default: m.InvoiceDetail })),
);

function ApplicationRoutes({ role }: { role: Role }) {
  return (
    <RouteBoundary>
      <Suspense
        fallback={
          <div className="state" role="status">
            Loading page&hellip;
          </div>
        }
      >
        <Routes>
          <Route path="/dashboard" element={<Dashboard />} />
          <Route path="/customers" element={<Customers role={role} />} />
          <Route path="/customers/:id" element={<CustomerDetail />} />
          <Route path="/products" element={<Products role={role} />} />
          <Route path="/products/:id" element={<ProductDetail />} />
          <Route path="/orders" element={<Orders role={role} />} />
          <Route path="/orders/:id" element={<OrderDetail role={role} />} />
          <Route path="/inventory" element={<Inventory />} />
          <Route path="/invoices" element={<Invoices />} />
          <Route path="/invoices/:id" element={<InvoiceDetail />} />
          <Route path="*" element={<NotFound />} />
        </Routes>
      </Suspense>
    </RouteBoundary>
  );
}

export default function App() {
  return (
    <ThemeProvider>
      <AppToaster />
      <BrowserRouter>
        <Routes>
          <Route path="/login" element={<Login />} />
          <Route
            path="*"
            element={
              <Protected>
                {(user) => (
                  <AppShell user={user}>
                    <ApplicationRoutes role={user.role} />
                  </AppShell>
                )}
              </Protected>
            }
          />
        </Routes>
      </BrowserRouter>
    </ThemeProvider>
  );
}
