import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";

export type Customer = {
  id: number;
  firstName: string;
  lastName: string;
  email: string;
  phone: string;
  address: string;
  city: string;
  province: string;
  postalCode: string;
  marketingOptIn: boolean;
  createdAt: string;
};

export type OrderItem = {
  id: number;
  productSlug: string;
  name: string;
  brand: string | null;
  size: string | null;
  color: string | null;
  qty: number;
  unitPrice: number;
};

export type CustomerOrder = {
  id: number;
  number: number;
  status: string;
  statusLabel: string;
  delivery: string;
  trackingCode: string | null;
  subtotal: number;
  total: number;
  itemsCount: number;
  currencyView: string;
  createdAt: string;
  items: OrderItem[];
};

export type RegisterInput = {
  firstName: string;
  lastName: string;
  email: string;
  phone: string;
  password: string;
  marketingOptIn: boolean;
  website?: string;
};

export async function accountApi<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(`/api${path}`, {
    credentials: "same-origin",
    headers: { "Content-Type": "application/json", Accept: "application/json" },
    ...init,
  });
  const text = await response.text();
  let data: { error?: string } = {};
  try {
    data = text ? JSON.parse(text) : {};
  } catch {
    // respuesta no JSON
  }
  if (!response.ok) throw new Error(data?.error ?? "No pudimos conectar con la tienda. Probá de nuevo.");
  return data as T;
}

type AccountValue = {
  customer: Customer | null;
  loading: boolean;
  refresh: () => Promise<void>;
  login: (email: string, password: string) => Promise<Customer>;
  register: (input: RegisterInput) => Promise<Customer>;
  logout: () => Promise<void>;
  setCustomer: (customer: Customer | null) => void;
};

const AccountContext = createContext<AccountValue | null>(null);

export function AccountProvider({ children }: { children: ReactNode }) {
  const [customer, setCustomer] = useState<Customer | null>(null);
  const [loading, setLoading] = useState(true);

  const refresh = useCallback(async () => {
    try {
      const data = await accountApi<{ customer: Customer | null }>("/public/account/me");
      setCustomer(data.customer);
    } catch {
      setCustomer(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  const login = useCallback(async (email: string, password: string) => {
    const data = await accountApi<{ customer: Customer }>("/public/account/login", {
      method: "POST",
      body: JSON.stringify({ email, password }),
    });
    if (!data.customer) throw new Error("No pudimos ingresar. Probá de nuevo.");
    setCustomer(data.customer);
    return data.customer;
  }, []);

  const register = useCallback(async (input: RegisterInput) => {
    const data = await accountApi<{ customer: Customer }>("/public/account/register", {
      method: "POST",
      body: JSON.stringify(input),
    });
    if (!data.customer) throw new Error("No se pudo crear la cuenta. Probá de nuevo.");
    setCustomer(data.customer);
    return data.customer;
  }, []);

  const logout = useCallback(async () => {
    await accountApi("/public/account/logout", { method: "POST", body: "{}" }).catch(() => undefined);
    setCustomer(null);
  }, []);

  const value = useMemo(
    () => ({ customer, loading, refresh, login, register, logout, setCustomer }),
    [customer, loading, refresh, login, register, logout],
  );
  return <AccountContext.Provider value={value}>{children}</AccountContext.Provider>;
}

export function useAccount() {
  const ctx = useContext(AccountContext);
  if (!ctx) throw new Error("useAccount debe usarse dentro de AccountProvider");
  return ctx;
}
