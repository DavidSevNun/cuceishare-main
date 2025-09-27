import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { API } from '../config/api';

export default function Perfil() {
  const navigate = useNavigate();
  const sesion = useMemo(() => {
    try { return JSON.parse(localStorage.getItem('usuario')); } catch { return null; }
  }, []);
  const token = localStorage.getItem('token');
  const role = sesion?.tipo; // 'admin' | 'profesor' | 'estudiante'
  const username = sesion?.username || sesion?.id || sesion?.user || null;

  const [apuntes, setApuntes] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError]     = useState(null);

  // evita doble fetch por StrictMode en dev
  const ranRef = useRef(false);

  useEffect(() => {
    if (ranRef.current) return;
    ranRef.current = true;

    (async () => {
      try {
        const headers = { 'Content-Type': 'application/json' };
        if (token) headers.Authorization = `Bearer ${token}`;

        const res = await fetch(`${API}/apuntes`, { headers, cache: 'no-store' });

        if (res.status === 204 || res.status === 304) {
          setApuntes([]);
          return;
        }

        const text = await res.text();
        const json = text ? JSON.parse(text) : { items: [] };

        if (!res.ok) {
          throw new Error(json?.error || `HTTP ${res.status}`);
        }

        // 👇 tu backend trae la lista en json.items
        const arr = Array.isArray(json.items) ? json.items : Array.isArray(json) ? json : [];

        // Opcional: filtrar por autor según rol/sesión
        let list = arr;
        if (role !== 'admin') {
          const who = sesion?.username || sesion?.tipo || username;
          const propios = arr.filter(a =>
            a.autor === who ||
            a.user === who ||
            a.usuario === who ||
            a.usuario_id === sesion?.id
          );
          if (propios.length > 0) list = propios; // fallback: si no hay match, muestra todo
        }

        setApuntes(list);
      } catch (err) {
        console.error('[Perfil] fetch apuntes error:', err);
        setError(String(err?.message || err));
      } finally {
        setLoading(false);
      }
    })();
  }, [token, role, username]);

  if (!token && !sesion) {
    return (
      <div className="p-6 text-center">
        <p className="text-red-600">No has iniciado sesión.</p>
        <button onClick={() => navigate('/login')} className="mt-4 px-4 py-2 bg-blue-600 text-white rounded">
          Ir al login
        </button>
      </div>
    );
  }

  return (
    <div className="max-w-5xl mx-auto p-6">
      <div className="flex justify-between items-center mb-6">
        <h2 className="text-2xl font-bold">👤 Perfil de {sesion?.username || role || 'usuario'}</h2>
        <div className="flex gap-2">
          <Link to="/subir" className="px-3 py-1 bg-indigo-600 text-white rounded">➕ Subir apunte</Link>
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
                <Link to={`/editar/${a.id}`} className="text-blue-600 hover:underline">✏️ Editar</Link>
                {/* Si tienes DELETE activo:
                <button onClick={() => handleDelete(a.id)} className="text-red-600 hover:underline">🗑️ Borrar</button>
                */}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
