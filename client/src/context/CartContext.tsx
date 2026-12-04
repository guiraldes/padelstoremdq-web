import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { getProduct, transferPrice, type Product } from "@/data/products";
import { useProducts } from "@/data/catalog";

export type CartLine = {
  slug: string;
  qty: number;
  size?: number | string;
  color?: string;
};

export type CartEntry = CartLine & { product: Product };

type CartContextValue = {
  lines: CartLine[];
  entries: CartEntry[];
  count: number;
  listTotal: number;
  transferTotal: number;
  savings: number;
  isOpen: boolean;
  openCart: () => void;
  closeCart: () => void;
  add: (slug: string, qty?: number, size?: number | string, color?: string) => void;
  remove: (slug: string, size?: number | string, color?: string) => void;
  setQty: (slug: string, qty: number, size?: number | string, color?: string) => void;
  clear: () => void;
};

const STORAGE_KEY = "psmdq-cart-v1";

const CartContext = createContext<CartContextValue | null>(null);

const readStored = (): CartLine[] => {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as CartLine[];
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (line) =>
        line &&
        typeof line.slug === "string" &&
        line.slug.trim().length > 0 &&
        typeof line.qty === "number" &&
        line.qty > 0,
    );
  } catch {
    return [];
  }
};

export function CartProvider({ children }: { children: ReactNode }) {
  const catalog = useProducts();
  const [lines, setLines] = useState<CartLine[]>(readStored);
  const [isOpen, setIsOpen] = useState(false);

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(lines));
    } catch {
      // localStorage puede estar bloqueado en modo privado.
    }
  }, [lines]);

  const openCart = useCallback(() => setIsOpen(true), []);
  const closeCart = useCallback(() => setIsOpen(false), []);

  const sameLine = (l: CartLine, slug: string, size?: number | string, color?: string) =>
    l.slug === slug && l.size === size && (l.color ?? undefined) === (color ?? undefined);

  const add = useCallback((slug: string, qty = 1, size?: number | string, color?: string) => {
    setLines((prev) => {
      const index = prev.findIndex((l) => sameLine(l, slug, size, color));
      if (index === -1) return [...prev, { slug, qty, size, color }];
      const next = [...prev];
      next[index] = { ...next[index], qty: next[index].qty + qty };
      return next;
    });
    setIsOpen(true);
  }, []);

  const remove = useCallback((slug: string, size?: number | string, color?: string) => {
    setLines((prev) => prev.filter((l) => !sameLine(l, slug, size, color)));
  }, []);

  const setQty = useCallback(
    (slug: string, qty: number, size?: number | string, color?: string) => {
      setLines((prev) =>
        qty <= 0
          ? prev.filter((l) => !sameLine(l, slug, size, color))
          : prev.map((l) =>
              sameLine(l, slug, size, color) ? { ...l, qty: Math.min(qty, 10) } : l,
            ),
      );
    },
    [],
  );

  const clear = useCallback(() => setLines([]), []);

  const entries = useMemo(
    () =>
      lines
        .map((line) => {
          const product = getProduct(line.slug);
          return product ? { ...line, product } : null;
        })
        .filter((entry): entry is CartEntry => entry !== null),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [lines, catalog],
  );

  const count = useMemo(() => entries.reduce((acc, e) => acc + e.qty, 0), [entries]);
  const listTotal = useMemo(
    () => entries.reduce((acc, e) => acc + e.product.price * e.qty, 0),
    [entries],
  );
  const transferTotal = useMemo(() => transferPrice(listTotal), [listTotal]);

  const value = useMemo<CartContextValue>(
    () => ({
      lines,
      entries,
      count,
      listTotal,
      transferTotal,
      savings: listTotal - transferTotal,
      isOpen,
      openCart,
      closeCart,
      add,
      remove,
      setQty,
      clear,
    }),
    [
      lines,
      entries,
      count,
      listTotal,
      transferTotal,
      isOpen,
      openCart,
      closeCart,
      add,
      remove,
      setQty,
      clear,
    ],
  );

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}

export function useCart() {
  const ctx = useContext(CartContext);
  if (!ctx) throw new Error("useCart debe usarse dentro de CartProvider");
  return ctx;
}
