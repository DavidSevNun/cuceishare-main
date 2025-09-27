// src/pages/Perfil.jsx
import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { API } from '../config/api';
import FileList from './components/FileList';



// ---------- helpers ----------
const fmtDate = (iso) => (iso ? new Date(iso).toLocaleString() : '');
const roleTone = (autor = '') => {
  const a = (autor || '').toLowerCase();
  if (a.includes('admin'))      return { ring: 'ring-red-400',     left: 'border-red-400',     pill: 'bg-red-50 text-red-700' };
  if (a.includes('profe'))      return { ring: 'ring-amber-400',   left: 'border-amber-400',   pill: 'bg-amber-50 text-amber-700' };
  if (a.includes('estudiante')) return { ring: 'ring-emerald-400', left: 'border-emerald-400', pill: 'bg-emerald-50 text-emerald-700' };
  return { ring: 'ring-indigo-400', left: 'border-indigo-400', pill: 'bg-indigo-50 text-indigo-700' };
};

function SkeletonCard() {
  return (
    <div className="animate-pulse bg-white/80 rounded-xl shadow-sm p-5 border border-gray-100">
      <div className="h-5 w-40 bg-gray-200 rounded mb-3" />
      <div className="h-4 w-64 bg-gray-200 rounded mb-2" />
      <div className="h-3 w-32 bg-gray-200 rounded" />
    </div>
  );
}
function Toast({ show, type = 'success', children }) {
  if (!show) return null;
  const color = type === 'error' ? 'bg-red-600' : type === 'info' ? 'bg-blue-600' : 'bg-emerald-600';
  return (
    <div className="fixed bottom-5 right-5 z-50">
      <div className={`${color} text-white px-4 py-2 rounded-lg shadow-lg`}>{children}</div>
    </div>
  );
}

// ---------- página ----------
export default function Perfil() {
  const navigate = useNavigate();

  // sesión (legacy)
  const sesion = useMemo(() => { try { return JSON.parse(localStorage.getItem('usuario')); } catch { return null; } }, []);
  const token = localStorage.getItem('token');

  // derivados estables
  const sesionId = sesion?.id ?? null;
  const sesionTipo = sesion?.tipo ?? null;
  const sesionUsername = sesion?.username ?? sesion?.user ?? null;
  const role = sesionTipo;
  const username = sesionUsername ?? sesionId ?? null;

  // estado datos
  const [apuntes, setApuntes] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  // búsqueda / paginación
  const [q, setQ] = useState('');
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [total, setTotal] = useState(0);
  const [pages, setPages] = useState(1);

  // debounce de q
  const [debouncedQ, setDebouncedQ] = useState('');
  useEffect(() => {
    const t = setTimeout(() => setDebouncedQ(q.trim()), 300);
    return () => clearTimeout(t);
  }, [q]);

  // modal borrar + toast
  const [confirm, setConfirm] = useState({ open: false, id: null, titulo: '' });
  const [toast, setToast] = useState({ show: false, type: 'success', msg: '' });
  const showToast = (msg, type = 'success') => {
    setToast({ show: true, type, msg });
    setTimeout(() => setToast({ show: false, type, msg: '' }), 1800);
  };

  // fetch datos
  const ranRef = useRef(false);
  useEffect(() => {
    let cancelled = false;
    if (!ranRef.current) ranRef.current = true;

    (async () => {
      try {
        setLoading(true);
        const headers = { 'Content-Type': 'application/json' };
        if (token) headers.Authorization = `Bearer ${token}`;

        const params = new URLSearchParams({
          ...(debouncedQ ? { q: debouncedQ } : {}),
          page: String(page),
          pageSize: String(pageSize),
        });

        const res = await fetch(`${API}/apuntes?${params.toString()}`, { headers, cache: 'no-store' });
        if (cancelled) return;

        if (res.status === 204 || res.status === 304) {
          setApuntes([]); setTotal(0); setPages(1);
          return;
        }

        const text = await res.text();
        const json = text ? JSON.parse(text) : { items: [], total: 0, pages: 1, page: 1 };
        if (!res.ok) throw new Error(json?.error || `HTTP ${res.status}`);

        const arr = Array.isArray(json.items) ? json.items : Array.isArray(json) ? json : [];
        setTotal(Number(json.total || arr.length || 0));
        setPages(Number(json.pages || 1));

        // filtro por rol (fallback)
        let list = arr;
        if (role !== 'admin') {
          const who = sesionUsername || sesionTipo || username;
          const propios = arr.filter(a =>
            a.autor === who || a.user === who || a.usuario === who || a.usuario_id === sesionId
          );
          if (propios.length > 0) list = propios;
        }

        setApuntes(list);
      } catch (e) {
        setError(String(e?.message || e));
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();

    return () => { cancelled = true; };
  }, [token, role, username, sesionId, sesionTipo, sesionUsername, debouncedQ, page, pageSize]);

  // borrar
  const handleDelete = async (id) => {
    try {
      const res = await fetch(`${API}/apuntes/${id}`, {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
      });
      if (res.status !== 204 && !res.ok) {
        const body = await res.json().catch(() => ({}));
        throw new Error(body?.error || `HTTP ${res.status}`);
      }
      setApuntes(prev => prev.filter(a => a.id !== id));
      setTotal(t => Math.max(0, t - 1));
      showToast('Apunte borrado');
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setConfirm({ open: false, id: null, titulo: '' });
    }
  };

  if (!token && !sesion) {
    return (
      <div className="min-h-screen grid place-items-center bg-gradient-to-br from-indigo-50 via-white to-emerald-50">
        <div className="p-8 text-center bg-white rounded-xl shadow border">
          <p className="text-red-600">No has iniciado sesión.</p>
          <button onClick={() => navigate('/login')} className="mt-4 px-4 py-2 bg-blue-600 text-white rounded">
            Ir al login
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-indigo-50 via-white to-emerald-50">
      <div className="max-w-5xl mx-auto p-6">
        {/* header */}
        <div className="flex flex-wrap items-center justify-between gap-3 mb-6">
          <div className="flex items-center gap-3">
            <div className={`w-10 h-10 rounded-full bg-indigo-600 text-white grid place-content-center font-bold ring-4 ring-offset-2 ${roleTone(sesionUsername || role).ring}`}>
              {String((sesionUsername || 'U')[0]).toUpperCase()}
            </div>
            <h2 className="text-2xl font-bold">Perfil de {sesionUsername || role || 'usuario'}</h2>
          </div>
          <div className="flex gap-2">
            <Link to="/subir" className="px-4 py-2 rounded-lg bg-indigo-600 text-white shadow-md hover:shadow-lg hover:bg-indigo-700 transition">
              ➕ Subir apunte
            </Link>
            <button
              onClick={() => { localStorage.removeItem('token'); localStorage.removeItem('usuario'); navigate('/login'); }}
              className="px-4 py-2 rounded-lg bg-rose-600 text-white shadow-md hover:shadow-lg hover:bg-rose-700 transition"
            >
              Cerrar sesión
            </button>
          </div>
        </div>

        <h3 className="text-xl font-semibold mb-3 flex items-center gap-2">
          <span>📚 Apuntes subidos</span>
          {total > 0 && (
            <span className="text-sm bg-slate-900/5 text-slate-700 px-2 py-0.5 rounded-full border border-slate-200">
              {total}
            </span>
          )}
        </h3>

        {/* controles: buscador + page size + rango */}
        <div className="mb-4 flex flex-wrap items-center gap-3">
          <input
            value={q}
            onChange={(e) => { setQ(e.target.value); setPage(1); }}
            placeholder="Buscar tus apuntes…"
            className="w-full sm:w-72 px-3 py-2 rounded-lg border border-gray-300 focus:outline-none focus:ring-2 focus:ring-indigo-400"
          />
          <select
            value={pageSize}
            onChange={(e) => { setPageSize(Number(e.target.value)); setPage(1); }}
            className="px-3 py-2 rounded-lg border border-gray-300 focus:outline-none focus:ring-2 focus:ring-indigo-400"
          >
            <option value={5}>5 por página</option>
            <option value={10}>10 por página</option>
            <option value={20}>20 por página</option>
          </select>

          <div className="ml-auto text-sm text-slate-600">
            {total > 0 && (
              <>Mostrando <b>{(page - 1) * pageSize + 1}</b>–<b>{Math.min(page * pageSize, total)}</b> de <b>{total}</b></>
            )}
          </div>
        </div>

        {/* contenido */}
        {loading ? (
          <div className="space-y-3">
            <SkeletonCard /><SkeletonCard /><SkeletonCard />
          </div>
        ) : error ? (
          <p className="text-red-600">Error: {error}</p>
        ) : apuntes.length === 0 ? (
          <div className="bg-white/80 p-8 rounded-xl border border-gray-100 text-center shadow-sm">
            <p className="text-gray-700 mb-3">No hay apuntes que coincidan.</p>
            <button onClick={() => { setQ(''); setPage(1); }} className="px-4 py-2 rounded-lg border border-gray-300 hover:bg-gray-50">
              Limpiar filtros
            </button>
          </div>
        ) : (
          <div className="space-y-4">
            {apuntes.map(a => {
              const tone = roleTone(a.autor);
              return (
                <div key={a.id} className={`bg-white/80 rounded-xl border border-gray-100 p-5 shadow-sm hover:shadow-md transition border-l-4 ${tone.left}`}>
                  <div className="flex items-start justify-between gap-4">
                    <div className="min-w-0">
                      <h4 className="font-semibold text-lg truncate">{a.titulo || `Apunte #${a.id}`}</h4>
                      <p className="text-gray-700 whitespace-pre-line break-words">{a.descripcion}</p>
                      <div className="mt-2 flex flex-wrap items-center gap-2 text-sm">
                        <span className={`px-2 py-0.5 rounded-full border ${tone.pill} border-transparent`}>
                          Autor: <b>{a.autor || 'N/D'}</b>
                        </span>
                        {a.creado_en && (
                          <span className="px-2 py-0.5 rounded-full bg-slate-50 text-slate-700 border border-slate-200">
                            {fmtDate(a.creado_en)}
                          </span>
                        )}
                      </div>
                    </div>

                    {/* acciones */}
                    <div className="flex flex-col gap-2 shrink-0">
                      <Link to={`/editar/${a.id}`} className="inline-flex items-center gap-1 text-indigo-700 hover:text-indigo-900" title="Editar">
                        ✏️ <span>Editar</span>
                      </Link>
                      <button
                        onClick={() => setConfirm({ open: true, id: a.id, titulo: a.titulo })}
                        className="inline-flex items-center gap-1 text-rose-600 hover:text-rose-800"
                        title="Borrar"
                      >
                        🗑️ <span>Borrar</span>
                      </button>
                    </div>
                  </div>

                  {/* sección de archivos */}
                  <div className="mt-3 text-sm">
                    <label className="block font-semibold mb-1">Archivos</label>
                    <FileList apunteId={a.id} />
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {/* paginación */}
        {!loading && pages > 1 && (
          <div className="mt-6 flex items-center justify-center gap-2">
            <button
              onClick={() => setPage(p => Math.max(1, p - 1))}
              disabled={page <= 1}
              className="px-3 py-1.5 rounded-lg border border-gray-300 disabled:opacity-40 hover:bg-gray-50"
            >
              ◀ Anterior
            </button>
            <span className="text-sm text-slate-700">
              Página <b>{page}</b> de <b>{pages}</b>
            </span>
            <button
              onClick={() => setPage(p => Math.min(pages, p + 1))}
              disabled={page >= pages}
              className="px-3 py-1.5 rounded-lg border border-gray-300 disabled:opacity-40 hover:bg-gray-50"
            >
              Siguiente ▶
            </button>
          </div>
        )}

        {/* Modal confirmación */}
        {confirm.open && (
          <div className="fixed inset-0 bg-black/50 backdrop-blur-sm grid place-items-center z-40">
            <div className="bg-white rounded-xl p-6 w-full max-w-md shadow-xl">
              <h4 className="text-lg font-semibold mb-2">¿Borrar apunte?</h4>
              <p className="text-gray-700 mb-4">
                Vas a borrar <b>{confirm.titulo || `#${confirm.id}`}</b>. Esta acción no se puede deshacer.
              </p>
              <div className="flex justify-end gap-2">
                <button className="px-4 py-2 rounded-lg border border-gray-300 hover:bg-gray-50" onClick={() => setConfirm({ open: false, id: null, titulo: '' })}>
                  Cancelar
                </button>
                <button className="px-4 py-2 rounded-lg bg-rose-600 text-white hover:bg-rose-700" onClick={() => handleDelete(confirm.id)}>
                  Borrar
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Toast */}
        <Toast show={toast.show} type={toast.type}>{toast.msg}</Toast>
      </div>
    </div>
  );
}