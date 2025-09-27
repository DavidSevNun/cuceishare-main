// src/pages/Buscar.jsx
import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { API } from '../config/api';

const normalizeArray = (data) => {
  if (Array.isArray(data)) return data;
  if (data && Array.isArray(data.items)) return data.items;
  if (data && Array.isArray(data.apuntes)) return data.apuntes;
  return [];
};

export default function Buscar() {
  const [q, setQ] = useState('');
  const [debouncedQ, setDebouncedQ] = useState('');
  const [apuntes, setApuntes] = useState([]);     // siempre arreglo
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  // debounce de la query para no spamear
  useEffect(() => {
    const t = setTimeout(() => setDebouncedQ(q.trim()), 300);
    return () => clearTimeout(t);
  }, [q]);

  useEffect(() => {
    let cancel = false;
    (async () => {
      try {
        setLoading(true);
        setError(null);

        const params = new URLSearchParams();
        if (debouncedQ) params.set('q', debouncedQ);

        const res = await fetch(`${API}/apuntes?${params.toString()}`, { cache: 'no-store' });
        const text = await res.text();
        const json = text ? JSON.parse(text) : [];
        if (!res.ok) throw new Error(json?.error || `HTTP ${res.status}`);

        const arr = normalizeArray(json);
        if (!cancel) setApuntes(arr);
      } catch (e) {
        if (!cancel) {
          setApuntes([]);     // asegura arreglo
          setError(String(e?.message || e));
        }
      } finally {
        if (!cancel) setLoading(false);
      }
    })();
    return () => { cancel = true; };
  }, [debouncedQ]);

  // filtro adicional en cliente (por si el backend no filtró)
  const visibles = useMemo(() => {
    const list = Array.isArray(apuntes) ? apuntes : [];
    if (!debouncedQ) return list;
    const ql = debouncedQ.toLowerCase();
    return list.filter(a =>
      String(a.titulo || '').toLowerCase().includes(ql) ||
      String(a.descripcion || '').toLowerCase().includes(ql) ||
      String(a.autor || '').toLowerCase().includes(ql)
    );
  }, [apuntes, debouncedQ]);

  return (
    <div className="max-w-5xl mx-auto p-6">
      <h1 className="text-2xl font-bold mb-4">🔎 Buscar apuntes</h1>

      <input
        value={q}
        onChange={(e) => setQ(e.target.value)}
        placeholder="Título, descripción o autor…"
        className="w-full sm:w-96 px-3 py-2 rounded-lg border border-gray-300 focus:outline-none focus:ring-2 focus:ring-indigo-400"
      />

      <div className="mt-4">
        {loading && <p>Cargando…</p>}
        {!loading && error && <p className="text-red-600">Error: {error}</p>}

        {!loading && !error && visibles.length === 0 && (
          <p className="text-gray-600">No se encontraron apuntes.</p>
        )}

        {!loading && !error && visibles.length > 0 && (
          <ul className="space-y-3">
            {visibles.map(a => (
              <li key={a.id} className="bg-white/80 p-4 rounded-lg shadow border border-gray-100">
                <div className="flex items-center justify-between gap-4">
                  <div>
                    <h3 className="font-semibold">{a.titulo || `Apunte #${a.id}`}</h3>
                    <p className="text-gray-700">{a.descripcion}</p>
                    <p className="text-sm text-gray-500">Autor: {a.autor || 'N/D'}</p>
                  </div>
                  <Link
                    to={`/apunte/${a.id}`}
                    className="px-3 py-1.5 rounded-lg bg-indigo-600 text-white hover:bg-indigo-700"
                  >
                    Ver
                  </Link>
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}

