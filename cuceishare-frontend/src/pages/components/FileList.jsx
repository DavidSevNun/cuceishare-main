// src/components/FileList.jsx
import { useEffect, useState, useCallback } from 'react';
import { API } from '../../config/api';

export default function FileList({ apunteId }) {
  const token = localStorage.getItem('token');
  const [files, setFiles] = useState([]);
  const [upLoading, setUpLoading] = useState(false);
  const [err, setErr] = useState(null);

  const load = useCallback(async () => {
    try {
      setErr(null);
      const res = await fetch(`${API}/apuntes/${apunteId}/archivos`);
      const json = await res.json();
      if (!res.ok) throw new Error(json?.error || `HTTP ${res.status}`);
      setFiles(json);
    } catch (e) {
      setErr(String(e?.message || e));
    }
  }, [apunteId]);

  useEffect(() => { load(); }, [load]);

  const onUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const form = new FormData();
    form.append('archivo', file);
    try {
      setUpLoading(true);
      const res = await fetch(`${API}/apuntes/${apunteId}/archivo`, {
        method: 'POST',
        headers: { ...(token ? { Authorization: `Bearer ${token}` } : {}) },
        body: form,
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(json?.error || `HTTP ${res.status}`);
      await load();
    } catch (e) {
      alert(e.message);
    } finally {
      setUpLoading(false);
      e.target.value = '';
    }
  };

  const onDelete = async (id) => {
    if (!window.confirm('¿Eliminar archivo?')) return;
    try {
      const res = await fetch(`${API}/apuntes/archivo/${id}`, {
        method: 'DELETE',
        headers: { ...(token ? { Authorization: `Bearer ${token}` } : {}) },
      });
      if (res.status !== 204 && !res.ok) {
        const json = await res.json().catch(() => ({}));
        throw new Error(json?.error || `HTTP ${res.status}`);
      }
      setFiles(f => f.filter(x => x.id !== id));
    } catch (e) {
      alert(e.message);
    }
  };

  return (
    <div className="space-y-2">
      <div className="flex items-center gap-2">
        <input
          type="file"
          accept=".pdf,.png,.jpg,.jpeg"
          onChange={onUpload}
          disabled={upLoading}
        />
        {upLoading && <span className="text-xs text-slate-500">Subiendo…</span>}
      </div>

      {err && <p className="text-xs text-red-600">{err}</p>}

      {files.length === 0 ? (
        <p className="text-xs text-slate-500">No hay archivos.</p>
      ) : (
        <ul className="text-sm list-disc pl-5">
          {files.map(f => (
            <li key={f.id} className="flex items-center gap-3">
              <a
                href={`${API}/apuntes/archivo/${f.id}`}
                target="_blank"
                rel="noreferrer"
                className="text-indigo-700 hover:underline"
                title={f.originalname}
              >
                {f.originalname}
              </a>
              <button
                onClick={() => onDelete(f.id)}
                className="text-rose-600 hover:underline text-xs"
              >
                Borrar
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
