// src/pages/Perfil.jsx
import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { API } from '../config/api';

// --- Mini utilidades ---
const fmtDate = (iso) =>
  iso ? new Date(iso).toLocaleString() : '';

function SkeletonCard() {
  return (
    <div className="animate-pulse bg-white/70 backdrop-blur rounded-xl shadow-sm p-4 border border-gray-100">
      <div className="h-5 w-40 bg-gray-200 rounded mb-2" />
      <div className="h-4 w-64 bg-gray-200 rounded mb-1.5" />
      <div className="h-3 w-32 bg-gray-200 rounded" />
    </div>
  );
}

function Toast({ show, type = 'success', children }) {
  if (!show) return null;
  const color =
    type === 'error'
      ? 'bg-red-600'
      : type === 'info'
      ? 'bg-blue-600'
      : 'bg-emerald-600';
  return (
    <div className="fixed bottom-5 right-5 z-50">
      <div className={`${color} text-white px-4 py-2 rounded-lg shadow-lg`}>
        {children}
      </div>
    </div>
  );
}

export default function Perfil() {
  const navigate = useNavigate();

  // sesión desde localStorage
  const sesion = useMemo(() => {
    try { return JSON.parse(localStorage.getItem('usuario')); } catch { return null; }
  }, []);
  const token = localStorage.getItem('token');

  // derivados estables
  const sesionId = sesion?.id ?? null;
  const sesionTipo = sesion?.tipo ?? null;
  const sesionUsername = sesion?.username ?? sesion?.user ?? null;

  const role = sesionTipo;
  const username = sesionUsername ?? sesionId ?? null;

  const [apuntes, setApuntes] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  // modal confirm
  const [confirm, setConfirm] = useState({ open: false, id: null, titulo: '' });

  // toast
  const [toast, setToast] = useState({ show: false, type: 'success', msg: '' });
  const showToast = (msg, type = 'success') => {
    setToast({ show: true, type, msg });
    setTimeout(() => setToast({ show: false, type, msg: '' }), 1800);
  };

  // evita doble fetch por StrictMode
  const ranRef = useRef(false);

  useEffect(() => {
    if (ranRef.current) return;
    ranRef.current = true;

    (async () => {
      try {
        const headers = { 'Content-Type': 'application/json' };
        if (token) headers.Authorization = `Bearer ${token}`;

        const res = await fetch(`${API}/apuntes`, { headers, cache: 'no-store' });
        if (res.status === 204 || res.status === 304) { setApuntes([]); return; }

        const text = await res.text();
        const json = text ? JSON.parse(text) : { items: [] };
        if (!res.ok) throw new Error(json?.error || `HTTP ${res.status}`);

        const arr = Array.isArray(json.items) ? json.items : Array.isArray(json) ? json : [];

        let list = arr;
        if (role !== 'admin') {
          const who = sesionUsername || sesionTipo || username;
          const propios = arr.filter(a =>
            a.autor === who ||
            a.user === who ||
            a.usuario === who ||
            a.usuario_id === sesionId
          );
          if (propios.length > 0) list = propios;
        }

        setApuntes(list);
      } catch (e) {
        setError(String(e?.message || e));
      } finally {
        setLoading(false);
      }
    })();
  }, [token, role, username, sesionId, sesionTipo, sesionUsername]);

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
      showToast('Apunte borrado');
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setConfirm({ open: false, id: null, titulo: '' });
    }
  };

  if (!token && !sesion) {
    return (
      <div className="p-8 text-center">
        <p className="text-red-600">No has iniciado sesión.</p>
        <button onClick={() => navigate('/login')} className="mt-4 px-4 py-2 bg-blue-600 text-white rounded">
          Ir al login
        </button>
      </div>
    );
  }

  return (
    <div className="max-w-5xl mx-auto p-6">
      {/* header */}
      <div className="flex flex-wrap items-center justify-between gap-3 mb-6">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-full bg-indigo-600 text-white grid place-content-center font-bold">
            {String((sesionUsername || 'U')[0]).toUpperCase()}
          </div>
          <h2 className="text-2xl font-bold">Perfil de {sesionUsername || role || 'usuario'}</h2>
        </div>
        <div className="flex gap-2">
          <Link
            to="/subir"
            className="px-4 py-2 rounded-lg bg-indigo-600 text-white hover:bg-indigo-700 transition shadow-sm"
          >
            ➕ Subir apunte
          </Link>
          <button
            onClick={() => { localStorage.removeItem('token'); localStorage.removeItem('usuario'); navigate('/login'); }}
            className="px-4 py-2 rounded-lg bg-red-600 text-white hover:bg-red-700 transition shadow-sm"
          >
            Cerrar sesión
          </button>
        </div>
      </div>

      <h3 className="text-xl font-semibold mb-3 flex items-center gap-2">
        <span>📚 Apuntes subidos</span>
        {apuntes.length > 0 && (
          <span className="text-sm bg-gray-100 px-2 py-0.5 rounded-full">{apuntes.length}</span>
        )}
      </h3>

      {/* loader / error / empty / list */}
      {loading ? (
        <div className="space-y-3">
          <SkeletonCard />
          <SkeletonCard />
          <SkeletonCard />
        </div>
      ) : error ? (
        <p className="text-red-600">Error: {error}</p>
      ) : apuntes.length === 0 ? (
        <div className="bg-white/60 backdrop-blur p-8 rounded-xl border border-gray-100 text-center">
          <p className="text-gray-700 mb-3">Aún no has subido apuntes.</p>
          <Link to="/subir" className="inline-block px-4 py-2 rounded-lg bg-indigo-600 text-white hover:bg-indigo-700">
            Subir mi primer apunte
          </Link>
        </div>
      ) : (
        <div className="space-y-4">
          {apuntes.map(a => (
            <div
              key={a.id}
              className="bg-white/70 backdrop-blur rounded-xl border border-gray-100 p-5 shadow-sm hover:shadow-md transition"
            >
              <div className="flex items-start justify-between gap-4">
                <div className="min-w-0">
                  <h4 className="font-semibold text-lg truncate">
                    {a.titulo || `Apunte #${a.id}`}
                  </h4>
                  <p className="text-gray-700 whitespace-pre-line break-words">{a.descripcion}</p>

                  <div className="mt-2 flex flex-wrap items-center gap-2 text-sm text-gray-600">
                    <span className="px-2 py-0.5 rounded-full bg-gray-100 border border-gray-200">
                      Autor: <b>{a.autor || 'N/D'}</b>
                    </span>
                    {a.creado_en && (
                      <span className="px-2 py-0.5 rounded-full bg-gray-100 border border-gray-200">
                        {fmtDate(a.creado_en)}
                      </span>
                    )}
                  </div>
                </div>

                <div className="flex flex-col gap-2 shrink-0">
                  <Link
                    to={`/editar/${a.id}`}
                    className="inline-flex items-center gap-1 text-indigo-700 hover:text-indigo-900"
                    title="Editar"
                  >
                    ✏️ <span>Editar</span>
                  </Link>
                  <button
                    onClick={() => setConfirm({ open: true, id: a.id, titulo: a.titulo })}
                    className="inline-flex items-center gap-1 text-red-600 hover:text-red-800"
                    title="Borrar"
                  >
                    🗑️ <span>Borrar</span>
                  </button>
                </div>
              </div>
            </div>
          ))}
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
              <button
                className="px-4 py-2 rounded-lg border border-gray-300 hover:bg-gray-50"
                onClick={() => setConfirm({ open: false, id: null, titulo: '' })}
              >
                Cancelar
              </button>
              <button
                className="px-4 py-2 rounded-lg bg-red-600 text-white hover:bg-red-700"
                onClick={() => handleDelete(confirm.id)}
              >
                Borrar
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Toast */}
      <Toast show={toast.show} type={toast.type}>{toast.msg}</Toast>
    </div>
  );
}
