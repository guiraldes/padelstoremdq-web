/** Usuario con sesión y sus permisos (se carga al iniciar el panel o la caja). */
export type Permission =
  | "productos_editar"
  | "costos"
  | "caja"
  | "ventas"
  | "conteo"
  | "clientes"
  | "interesados"
  | "sitio"
  | "usuarios"
  | "visitante";

export type SessionUser = { id: number; username: string; name: string; owner: boolean; permissions: Permission[] };

export const PERMISSION_INFO: { key: Permission; label: string; help: string }[] = [
  { key: "caja", label: "Vender en la caja", help: "Cobrar ventas en el punto de venta y escanear productos." },
  { key: "ventas", label: "Ventas e informes", help: "Ver el historial de ventas, anular ventas y descargar informes." },
  { key: "productos_editar", label: "Editar productos", help: "Crear, editar y borrar productos, precios, fotos, stock y etiquetas." },
  { key: "costos", label: "Ver costos y márgenes", help: "Ver el costo, la ganancia y el valor del inventario. Sin esto no ve costos en ningún lado." },
  { key: "conteo", label: "Conteos de inventario", help: "Hacer conteos con el lector y actualizar el stock al cerrarlos." },
  { key: "clientes", label: "Clientes y pedidos web", help: "Ver y gestionar clientes y pedidos de la tienda online." },
  { key: "interesados", label: "Interesados en stock", help: "Ver quién pidió aviso cuando entre un producto." },
  { key: "sitio", label: "Configuración del sitio", help: "Cinta de avisos, decoración navideña, sitio en construcción e importaciones." },
  { key: "usuarios", label: "Usuarios y permisos", help: "Crear usuarios y cambiar sus permisos. Darlo solo a personas de confianza." },
  { key: "visitante", label: "Visitante (solo mirar)", help: "Ve la tienda en construcción como va quedando, sin precios. No entra al panel ni a la caja. Anula los demás permisos." },
];

/** Plantillas rápidas para crear usuarios. */
export const ROLE_PRESETS: { name: string; help: string; permissions: Permission[] }[] = [
  { name: "Visitante", help: "Ve la tienda en construcción sin precios.", permissions: ["visitante"] },
  { name: "Vendedor", help: "Cobra en la caja y consulta precios.", permissions: ["caja"] },
  { name: "Encargado de stock", help: "Carga productos, hace conteos y etiquetas, sin ver costos.", permissions: ["productos_editar", "conteo"] },
  { name: "Encargado del local", help: "Caja, ventas, stock, clientes e interesados.", permissions: ["caja", "ventas", "productos_editar", "conteo", "clientes", "interesados"] },
  { name: "Administrador", help: "Todo, incluidos costos y usuarios.", permissions: ["caja", "ventas", "productos_editar", "costos", "conteo", "clientes", "interesados", "sitio", "usuarios"] },
];

let current: SessionUser | null = null;
export const setCurrentUser = (user: SessionUser | null) => {
  current = user;
};
export const currentUser = () => current;
export const can = (perm: Permission) => Boolean(current?.permissions.includes(perm));
