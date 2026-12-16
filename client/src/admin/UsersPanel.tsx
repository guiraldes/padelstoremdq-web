import { useCallback, useEffect, useState } from "react";
import { KeyRound, Loader2, Plus, ShieldCheck, Trash2, UserRound, X } from "lucide-react";
import { api } from "./api";
import { currentUser, PERMISSION_INFO, ROLE_PRESETS, type Permission } from "./perm";

type StaffUser = {
  id: number;
  username: string;
  name: string;
  permissions: Permission[];
  active: boolean;
  createdAt: string;
  lastLoginAt: string | null;
};

type Draft = { id: number | null; name: string; username: string; password: string; permissions: Permission[] };
const EMPTY: Draft = { id: null, name: "", username: "", password: "", permissions: ["caja"] };

const dateTime = (value: string | null) =>
  value
    ? new Intl.DateTimeFormat("es-AR", { dateStyle: "short", timeStyle: "short", timeZone: "America/Argentina/Buenos_Aires" }).format(new Date(value))
    : "Nunca";

/** Usuarios del panel y la caja, con permisos por tarea. */
export default function UsersPanel({ notify }: { notify: (text: string, error?: boolean) => void }) {
  const [users, setUsers] = useState<StaffUser[]>([]);
  const [owner, setOwner] = useState("admin");
  const [draft, setDraft] = useState<Draft | null>(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    try {
      const data = await api<{ users: StaffUser[]; owner: string }>("/admin/users");
      setUsers(data.users);
      setOwner(data.owner);
    } catch (error) {
      notify((error as Error).message, true);
    }
  }, [notify]);

  useEffect(() => {
    void load();
  }, [load]);

  const save = async () => {
    if (!draft) return;
    setBusy(true);
    try {
      if (draft.id === null) {
        await api("/admin/users", {
          method: "POST",
          body: JSON.stringify({ name: draft.name, username: draft.username, password: draft.password, permissions: draft.permissions }),
        });
        notify(`Usuario ${draft.username} creado`);
      } else {
        await api(`/admin/users/${draft.id}`, {
          method: "PUT",
          body: JSON.stringify({ name: draft.name, permissions: draft.permissions, ...(draft.password ? { password: draft.password } : {}) }),
        });
        notify(draft.password ? "Usuario y contraseña actualizados" : "Usuario actualizado");
      }
      setDraft(null);
      await load();
    } catch (error) {
      notify((error as Error).message, true);
    } finally {
      setBusy(false);
    }
  };

  const toggleActive = async (user: StaffUser) => {
    try {
      await api(`/admin/users/${user.id}`, { method: "PUT", body: JSON.stringify({ active: !user.active }) });
      notify(user.active ? `${user.name} ya no puede entrar` : `${user.name} puede entrar de nuevo`);
      await load();
    } catch (error) {
      notify((error as Error).message, true);
    }
  };

  const remove = async (user: StaffUser) => {
    if (!window.confirm(`¿Borrar el usuario ${user.username}? Si solo querés que no entre por un tiempo, usá "Desactivar".`)) return;
    try {
      await api(`/admin/users/${user.id}`, { method: "DELETE" });
      notify("Usuario borrado");
      await load();
    } catch (error) {
      notify((error as Error).message, true);
    }
  };

  const togglePerm = (perm: Permission) =>
    setDraft((prev) =>
      prev
        ? {
            ...prev,
            permissions: prev.permissions.includes(perm)
              ? prev.permissions.filter((p) => p !== perm)
              : perm === "visitante"
                ? ["visitante"]
                : [...prev.permissions.filter((p) => p !== "visitante"), perm],
          }
        : prev,
    );

  const me = currentUser();

  return (
    <div className="max-w-5xl">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h2 className="text-2xl font-semibold text-paper">Usuarios y permisos</h2>
          <p className="mt-1 max-w-2xl text-sm text-paper/55">
            Cada persona entra con su propio usuario al panel, a la caja y al sitio en construcción, y solo ve lo que su
            permiso le habilita. Si desactivás o le cambiás la contraseña a alguien, se le cierra la sesión.
          </p>
        </div>
        <button type="button" className="btn btn-gold" onClick={() => setDraft({ ...EMPTY })}>
          <Plus size={15} /> Nuevo usuario
        </button>
      </div>

      <div className="mt-6 grid gap-3">
        <div className="card flex flex-wrap items-center gap-4 p-4">
          <span className="flex h-11 w-11 items-center justify-center rounded-full bg-gold/15 text-gold">
            <ShieldCheck size={20} />
          </span>
          <div className="min-w-0 flex-1">
            <p className="font-semibold text-paper">
              Dueño <span className="font-mono text-xs text-paper/50">· {owner}</span>
            </p>
            <p className="text-xs text-paper/50">Todos los permisos. Su contraseña se cambia en Railway (ADMIN_PASSWORD).</p>
          </div>
          <span className="pill pill-on">Acceso total</span>
        </div>

        {users.map((user) => (
          <div key={user.id} className={`card flex flex-wrap items-center gap-4 p-4 ${user.active ? "" : "opacity-55"}`}>
            <span className="flex h-11 w-11 items-center justify-center rounded-full bg-panel-2 text-paper/70">
              <UserRound size={20} />
            </span>
            <div className="min-w-0 flex-1">
              <p className="font-semibold text-paper">
                {user.name} <span className="font-mono text-xs text-paper/50">· {user.username}</span>
                {me?.id === user.id ? <span className="ml-2 text-xs text-gold">(vos)</span> : null}
              </p>
              <div className="mt-1.5 flex flex-wrap gap-1.5">
                {user.permissions.length ? (
                  PERMISSION_INFO.filter((p) => user.permissions.includes(p.key)).map((p) => (
                    <span key={p.key} className="rounded-full border border-line px-2 py-0.5 text-[0.7rem] text-paper/70">
                      {p.label}
                    </span>
                  ))
                ) : (
                  <span className="text-xs text-paper/45">Solo consulta de precios</span>
                )}
              </div>
              <p className="mt-1.5 text-[0.7rem] text-paper/40">Último ingreso: {dateTime(user.lastLoginAt)}</p>
            </div>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                className="btn btn-ghost px-3 py-1.5 text-xs"
                onClick={() => setDraft({ id: user.id, name: user.name, username: user.username, password: "", permissions: user.permissions })}
              >
                <KeyRound size={13} /> Editar
              </button>
              <button type="button" className="btn btn-ghost px-3 py-1.5 text-xs" onClick={() => void toggleActive(user)}>
                {user.active ? "Desactivar" : "Activar"}
              </button>
              <button type="button" className="btn btn-danger px-2.5 py-1.5" onClick={() => void remove(user)} aria-label="Borrar">
                <Trash2 size={14} />
              </button>
            </div>
          </div>
        ))}
        {!users.length ? (
          <p className="py-6 text-center text-sm text-paper/45">Todavía no hay usuarios. Creá el primero con "Nuevo usuario".</p>
        ) : null}
      </div>

      {draft ? (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/60 p-0 sm:items-center sm:p-4" onClick={() => setDraft(null)}>
          <form
            className="card flex max-h-[92vh] w-full max-w-2xl flex-col overflow-hidden"
            onClick={(e) => e.stopPropagation()}
            onSubmit={(e) => {
              e.preventDefault();
              void save();
            }}
          >
            <div className="flex items-center justify-between border-b border-line px-5 py-4">
              <h3 className="text-lg font-semibold text-paper">{draft.id === null ? "Nuevo usuario" : `Editar ${draft.username}`}</h3>
              <button type="button" onClick={() => setDraft(null)} className="text-paper/50 hover:text-paper" aria-label="Cerrar">
                <X size={18} />
              </button>
            </div>
            <div className="overflow-y-auto px-5 py-4">
              <div className="grid gap-3 sm:grid-cols-3">
                <div>
                  <label htmlFor="u-name">Nombre</label>
                  <input id="u-name" required value={draft.name} onChange={(e) => setDraft({ ...draft, name: e.target.value })} placeholder="Ej. Martina" />
                </div>
                <div>
                  <label htmlFor="u-user">Usuario</label>
                  <input
                    id="u-user"
                    required
                    disabled={draft.id !== null}
                    value={draft.username}
                    onChange={(e) => setDraft({ ...draft, username: e.target.value.toLowerCase().replace(/[^a-z0-9._-]/g, "") })}
                    placeholder="ej. martina"
                    autoComplete="off"
                  />
                </div>
                <div>
                  <label htmlFor="u-pass">{draft.id === null ? "Contraseña" : "Nueva contraseña"}</label>
                  <input
                    id="u-pass"
                    type="password"
                    required={draft.id === null}
                    minLength={8}
                    value={draft.password}
                    onChange={(e) => setDraft({ ...draft, password: e.target.value })}
                    placeholder={draft.id === null ? "Mínimo 8 caracteres" : "Dejar vacío para no cambiarla"}
                    autoComplete="new-password"
                  />
                </div>
              </div>

              <p className="mb-2 mt-5 text-[0.68rem] uppercase tracking-[0.2em] text-gold">Plantillas</p>
              <div className="flex flex-wrap gap-2">
                {ROLE_PRESETS.map((preset) => {
                  const active =
                    preset.permissions.length === draft.permissions.length && preset.permissions.every((p) => draft.permissions.includes(p));
                  return (
                    <button
                      key={preset.name}
                      type="button"
                      title={preset.help}
                      onClick={() => setDraft({ ...draft, permissions: [...preset.permissions] })}
                      className={`rounded-full border px-3 py-1.5 text-xs ${active ? "border-gold bg-gold/15 text-gold" : "border-line text-paper/70 hover:border-gold/60"}`}
                    >
                      {preset.name}
                    </button>
                  );
                })}
              </div>

              <p className="mb-2 mt-5 text-[0.68rem] uppercase tracking-[0.2em] text-gold">Permisos</p>
              <div className="grid gap-2 sm:grid-cols-2">
                {PERMISSION_INFO.map((perm) => {
                  const on = draft.permissions.includes(perm.key);
                  return (
                    <label
                      key={perm.key}
                      className={`!mb-0 flex cursor-pointer gap-3 rounded-lg border p-3 transition-colors ${on ? "border-gold/60 bg-gold/5" : "border-line hover:border-paper/30"}`}
                    >
                      <input type="checkbox" checked={on} onChange={() => togglePerm(perm.key)} className="mt-1 h-4 w-4 shrink-0" />
                      <span>
                        <span className="block text-sm font-semibold normal-case tracking-normal text-paper">{perm.label}</span>
                        <span className="block text-xs font-normal normal-case tracking-normal text-paper/50">{perm.help}</span>
                      </span>
                    </label>
                  );
                })}
              </div>
              <p className="mt-3 text-xs text-paper/45">
                Cualquier usuario (salvo los visitantes) puede ver los productos, consultar precios en la caja y ver el sitio en construcción. Los visitantes entran por la pantalla "Nos estamos renovando" con su usuario y ven la tienda sin precios.
              </p>
            </div>
            <div className="flex justify-end gap-2 border-t border-line px-5 py-3">
              <button type="button" className="btn btn-ghost" onClick={() => setDraft(null)}>
                Cancelar
              </button>
              <button type="submit" className="btn btn-gold" disabled={busy}>
                {busy ? <Loader2 size={14} className="animate-spin" /> : null} Guardar
              </button>
            </div>
          </form>
        </div>
      ) : null}
    </div>
  );
}
