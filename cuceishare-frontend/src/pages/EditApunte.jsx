// src/pages/EditApunte.jsx
import { useEffect, useState } from 'react';
import { useNavigate, useParams, Link } from 'react-router-dom';
import { API } from '../config/api';

export default function EditApunte() {
  const { id } = useParams();
  const navigate = useNavigate();
  const token = localStorage.getItem('token');

  const [titulo, setTitulo] = useState('');
  const [descripcion, setDescripcion] = useState('');
  const [autor, setAutor] = useState('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(null);

  useEffect(() => {
    (async () => {
      try {
        const res = await fetch(`${API}/apuntes/${id}`, {
          headers: { 'Content-Type': 'application/json' }
        });
        const json = await res.json();
        if (!res.ok) throw new Error(json?.error || `HTTP ${res.status}`);
        setTitulo(json.titulo || '');
        setDescripcion(json.descripcion || '');
        setAutor(json.autor || '');
      } catch (e) {
        setError(String(e?.message || e));
      } finally {
        setLoading(false);
      }
    })();
  }, [id]);

  const onSubmit = async (e) => {
    e.preventDefault();
    setSaving(true);
    setError(null);
    try {
      const res = await fetch(`${API}/apuntes/${id}`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({ titulo, descripcion, autor }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(json?.error || `HTTP ${res.status}`);
      navigate('/perfil'); // vuelve al perfil al guardar
    } catch (e) {
      setError(String(e?.message || e));
    } finally {
      setSaving(false);
    }
  };

  if (loading) return <div className="p-6">Cargando…</div>;
  if (error) return (
    <div className="p-6 text-red-600">
      Error: {error} — <Link to="/perfil" className="text-blue-600 underline">Volver</Link>
    </div>
  );

  return (
    <div className="max-w-2xl mx-auto p-6">
      <h2 className="text-2xl font-bold mb-4">✏️ Editar apunte #{id}</h2>
      <form onSubmit={onSubmit} className="space-y-4">
        <div>
          <label className="block font-semibold mb-1">Título</label>
          <input
            className="w-full border rounded p-2"
            value={titulo}
            onChange={(e) => setTitulo(e.target.value)}
            required
          />
        </div>
        <div>
          <label className="block font-semibold mb-1">Descripción</label>
          <textarea
            className="w-full border rounded p-2 min-h-[120px]"
            value={descripcion}
            onChange={(e) => setDescripcion(e.target.value)}
          />
        </div>
        <div>
          <label className="block font-semibold mb-1">Autor</label>
          <input
            className="w-full border rounded p-2"
            value={autor}
            onChange={(e) => setAutor(e.target.value)}
          />
        </div>
        <div className="flex gap-2">
          <button
            type="submit"
            disabled={saving}
            className="px-4 py-2 bg-indigo-600 text-white rounded disabled:opacity-60"
          >
            {saving ? 'Guardando…' : 'Guardar cambios'}
          </button>
          <Link to="/perfil" className="px-4 py-2 bg-gray-200 rounded">Cancelar</Link>
        </div>
      </form>
    </div>
  );
}
