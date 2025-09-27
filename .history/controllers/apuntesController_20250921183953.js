// controllers/apuntesController.js
const { pool } = require('../db');

async function actualizarApunte(req, res) {
  try {
    const id = Number(req.params.id);
    if (!Number.isFinite(id)) return res.status(400).json({ error: 'id inválido' });

    const { titulo, descripcion, autor } = req.body || {};

    const { rows } = await pool.query(
      `UPDATE apuntes
          SET titulo      = COALESCE(NULLIF($2,''), titulo),
              descripcion = COALESCE(NULLIF($3,''), descripcion),
              autor       = COALESCE(NULLIF($4,''), autor)
        WHERE id = $1
      RETURNING id, titulo, descripcion, autor, creado_en`,
      [id, titulo, descripcion, autor]
    );

    if (!rows.length) return res.status(404).json({ error: 'Apunte no encontrado' });
    res.json(rows[0]);
  } catch (e) {
    console.error('Error al actualizar apunte:', e);
    res.status(500).json({ error: 'No se pudo actualizar el apunte' });
  }
}

module.exports = {
  getApuntes, getApunte, crearApunte, borrarApunte, actualizarApunte
};

// Utilidades
const toInt = (v, d) => {
  const n = parseInt(v, 10);
  return Number.isFinite(n) && n > 0 ? n : d;
};
const sanitizeOrder = (v, def = 'creado_en') => {
  // Evitamos inyección en ORDER BY limitando a columnas permitidas
  const allowed = new Set(['creado_en', 'titulo', 'autor', 'id']);
  return allowed.has(v) ? v : def;
};
const sanitizeDir = (v, def = 'DESC') =>
  v && v.toUpperCase() === 'ASC' ? 'ASC' : def;

/** GET /api/apuntes
 *  Query:
 *   - q: búsqueda en titulo/descripcion (opcional)
 *   - page, pageSize (por defecto 1 y 10)
 *   - orderBy: creado_en|titulo|autor|id
 *   - dir: ASC|DESC
 */
async function getApuntes(req, res) {
  try {
    const { q, page = '1', pageSize = '10', orderBy, dir } = req.query;

    const p = toInt(page, 1);
    const ps = Math.min(toInt(pageSize, 10), 100);
    const offset = (p - 1) * ps;

    const where = [];
    const params = [];
    let idx = 1;

    if (q) {
      where.push(`(titulo ILIKE $${idx} OR descripcion ILIKE $${idx})`);
      params.push(`%${q}%`);
      idx++;
    }

    const whereSql = where.length ? `WHERE ${where.join(' AND ')}` : '';
    const orderCol = sanitizeOrder(orderBy);
    const orderDir = sanitizeDir(dir);

    const totalSql = `SELECT COUNT(*)::int AS total FROM apuntes ${whereSql}`;
    const listSql = `
      SELECT id, titulo, descripcion, autor, creado_en
      FROM apuntes
      ${whereSql}
      ORDER BY ${orderCol} ${orderDir}
      LIMIT ${ps} OFFSET ${offset}
    `;

    const [{ rows: [{ total }] }, { rows: items }] = await Promise.all([
      pool.query(totalSql, params),
      pool.query(listSql, params),
    ]);

    res.json({
      page: p,
      pageSize: ps,
      total,
      pages: Math.ceil((total || 0) / ps),
      items,
    });
  } catch (e) {
    console.error('Error al leer apuntes:', e);
    res.status(500).json({ error: 'No se pudieron leer los apuntes' });
  }
}

async function getApunte(req, res) {
  try {
    const id = Number(req.params.id);
    if (!Number.isFinite(id)) return res.status(400).json({ error: 'id inválido' });

    const { rows } = await pool.query(
      `SELECT id, titulo, descripcion, autor, creado_en
         FROM apuntes
        WHERE id = $1`,
      [id]
    );
    if (!rows.length) return res.status(404).json({ error: 'Apunte no encontrado' });
    res.json(rows[0]);
  } catch (e) {
    console.error('Error al leer apunte:', e);
    res.status(500).json({ error: 'No se pudo leer el apunte' });
  }
}

async function crearApunte(req, res) {
  try {
    let { titulo, descripcion, autor } = req.body || {};
    titulo = (titulo || '').trim();
    descripcion = (descripcion || '').trim();
    autor = (autor || '').trim();

    if (!titulo) return res.status(400).json({ error: 'titulo es requerido' });
    if (titulo.length > 200) return res.status(400).json({ error: 'titulo demasiado largo' });

    const { rows } = await pool.query(
      `INSERT INTO apuntes (titulo, descripcion, autor, creado_en)
       VALUES ($1, NULLIF($2,''), NULLIF($3,''), NOW())
       RETURNING id, titulo, descripcion, autor, creado_en`,
      [titulo, descripcion, autor]
    );
    res.status(201).json(rows[0]);
  } catch (e) {
    console.error('Error al crear apunte:', e);
    res.status(500).json({ error: 'No se pudo crear el apunte' });
  }
}

async function borrarApunte(req, res) {
  try {
    const id = Number(req.params.id);
    if (!Number.isFinite(id)) return res.status(400).json({ error: 'id inválido' });

    const { rowCount } = await pool.query(`DELETE FROM apuntes WHERE id = $1`, [id]);
    if (!rowCount) return res.status(404).json({ error: 'Apunte no encontrado' });

    // 204 No Content indica borrado exitoso sin cuerpo
    res.status(204).end();
  } catch (e) {
    console.error('Error al borrar apunte:', e);
    res.status(500).json({ error: 'No se pudo borrar el apunte' });
  }
}

module.exports = { getApuntes, getApunte, crearApunte, borrarApunte };
