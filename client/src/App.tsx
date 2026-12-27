import { BrowserRouter, Route, Routes } from 'react-router-dom';
import { ThemeProvider } from './app/theme.js';
import { Login, Protected } from './features/auth/Auth.js';
import type { Role } from './types/index.js';
import { AppShell } from './layouts/AppShell.js';
import {
  Dashboard,
  Customers,
  Products,
  Orders,
  Inventory,
  Invoices,
  CustomerDetail,
  ProductDetail,
  OrderDetail,
  InvoiceDetail,
} from './features/erpPages.js';
import { NotFound } from './components/ui.js';
import './styles.css';

function ApplicationRoutes({ role }: { role: Role }) {
  return (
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
  );
}

export default function App() {
  return (
    <ThemeProvider>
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
