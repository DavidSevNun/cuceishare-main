// src/pages/Perfil.jsx
import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { API } from '../config/api';

export default function Perfil() {
  const navigate = useNavigate();

  // sesión desde localStorage (compatible con tu backend actual)
  const sesion = useMemo(() => {
    try { return JSON.parse(localStorage.getItem('usuario')); } catch { return null; }
  }, []);
  const token = localStorage.getItem('token');

  // Derivados estables (para evitar warnings de deps)
  const sesionId = sesion?.id ?? null;
  const sesionTipo = sesion?.tipo ?? null;                           // 'admin' | 'profesor' | 'estudiante'
  const sesionUsername = sesion?.username ?? sesion?.user ?? null;

  const role = sesionTipo;                                           // usa estos dos en todo el archivo
  const username = sesionUsername ?? sesionId ?? null;

  const [apuntes, setApuntes] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  // evita doble fetch por StrictMode en desarrollo
  const ranRef = useRef(false);

  useEffect(() => {
    if (ranRef.current) return;
    ranRef.current = true;

    (async () => {
      try {
        const headers = { 'Content-Type': 'application/json' };
        if (token) headers.Authorization = `Bearer ${token}`;

        const res = await fetch(`${API}/apuntes`, {
          headers,
          cache: 'no-store', // evita 304 con cuerpo vacío
        });

        if (res.status === 204 || res.status === 304) {
          setApuntes([]);
          return;
        }

        // parseo seguro
        const text = await res.text();
        const json = text ? JSON.parse(text) : { items: [] };
        if (!res.ok) throw new Error(json?.error || `HTTP ${res.status}`);

        // tu backend devuelve { items: [...] }
        const arr = Array.isArray(json.items) ? json.items
                  : Array.isArray(json)       ? json
                  : [];

        // Filtro por autor (fallback: si no hay match, muestra todo menos que seas admin)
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
        console.error('[Perfil] fetch apuntes error:', e);
        setError(String(e?.message || e));
      } finally {
        setLoading(false);
      }
    })();
  // deps completas y estables (no usar sesion?.algo directo)
  }, [token, role, username, sesionId, sesionTipo, sesionUsername]);

  // (Opcional) borrar apunte si ya tienes DELETE en backend
  const handleDelete = async (id) => {
    if (!window.confirm('¿Seguro que quieres eliminar este apunte?')) return;
    try {
      const res = await fetch(`${API}/apuntes/${id}`, {
        method: 'DELETE',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
      });
      const body = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(body?.error || `HTTP ${res.status}`);
      setApuntes(prev => prev.filter(a => a.id !== id));
    } catch (err) {
      alert(`No se pudo borrar: ${err.message}`);
    }
  };

  if (!token && !sesion) {
    return (
      <div className="p-6 text-center">
        <p className="text-red-600">No has iniciado sesión.</p>
        <button
          onClick={() => navigate('/login')}
          className="mt-4 px-4 py-2 bg-blue-600 text-white rounded"
        >
          Ir al login
        </button>
      </div>
    );
  }

  return (
    <div className="max-w-5xl mx-auto p-6">
      <div className="flex justify-between items-center mb-6">
        <h2 className="text-2xl font-bold">👤 Perfil de {sesionUsername || role || 'usuario'}</h2>
        <div className="flex gap-2">
          <Link to="/subir" className="px-3 py-1 bg-indigo-600 text-white rounded">
            ➕ Subir apunte
          </Link>
          <button
            onClick={() => { localStorage.removeItem('token'); localStorage.removeItem('usuario'); navigate('/login'); }}
            className="px-3 py-1 bg-red-600 text-white rounded"
          >
            Cerrar sesión
          </button>
        </div>
      </div>

      <h3 className="text-xl font-semibold mb-4">📚 Apuntes subidos</h3>

      {loading ? (
        <p>Cargando apuntes…</p>
      ) : error ? (
        <p className="text-red-600">Error: {error}</p>
      ) : apuntes.length === 0 ? (
        <p>No hay apuntes para mostrar.</p>
      ) : (
        <div className="space-y-4">
          {apuntes.map(a => (
            <div key={a.id} className="flex justify-between items-start bg-white p-4 rounded-lg shadow">
              <div>
                <h4 className="font-semibold text-lg">{a.titulo || `Apunte #${a.id}`}</h4>
                <p className="text-gray-700 whitespace-pre-line">{a.descripcion}</p>
                <p className="text-gray-500 text-sm mt-1">Autor: {a.autor || 'N/D'}</p>
              </div>
              <div className="flex flex-col space-y-2 ml-4">
                <Link to={`/editar/${a.id}`} className="text-blue-600 hover:underline">
                  ✏️ Editar
                </Link>
                <button onClick={() => handleDelete(a.id)} className="text-red-600 hover:underline">
                  🗑️ Borrar
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
