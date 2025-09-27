const router = require('express').Router();
const multer = require('multer');
const path = require('path');
const fs = require('fs');

// storage local
const storage = multer.diskStorage({
  destination: (_, __, cb) => cb(null, path.join(__dirname, '..', 'uploads')),
  filename: (_, file, cb) => {
    const unique = Date.now() + '-' + Math.round(Math.random() * 1e9);
    const safe = file.originalname.replace(/[^\w.\-]+/g, '_');
    cb(null, `${unique}-${safe}`);
  },
});
const upload = multer({
  storage,
  limits: { fileSize: 20 * 1024 * 1024 }, // 20MB
  fileFilter: (_, file, cb) => {
    const ok = /pdf|png|jpe?g/i.test(file.mimetype);
    cb(ok ? null : new Error('Tipo de archivo no permitido'), ok);
  },
});

const {
  getApuntes, getApunte, crearApunte, borrarApunte, actualizarApunte,
} = require('../controllers/apuntesController');

// CRUD
router.get('/', getApuntes);
router.get('/:id', getApunte);
router.post('/', crearApunte);
router.put('/:id', actualizarApunte);
router.delete('/:id', borrarApunte);

// --- archivos ---
router.post('/:id/archivo', upload.single('archivo'), async (req, res) => {
  try {
    const apunteId = Number(req.params.id);
    if (!Number.isFinite(apunteId)) return res.status(400).json({ error: 'id inválido' });
    if (!req.file) return res.status(400).json({ error: 'archivo requerido' });

    // Guarda metadata en DB (tabla apunte_archivos)
    const { pool } = require('../db');
    const { filename, mimetype, size, originalname } = req.file;
    const { rows } = await pool.query(
      `INSERT INTO apunte_archivos (apunte_id, filename, originalname, mimetype, size, creado_en)
       VALUES ($1, $2, $3, $4, $5, NOW())
       RETURNING id, apunte_id, filename, originalname, mimetype, size, creado_en`,
      [apunteId, filename, originalname, mimetype, size]
    );
    res.status(201).json(rows[0]);
  } catch (e) {
    console.error('Upload error:', e);
    res.status(500).json({ error: 'No se pudo subir el archivo' });
  }
});

router.get('/:id/archivos', async (req, res) => {
  try {
    const apunteId = Number(req.params.id);
    if (!Number.isFinite(apunteId)) return res.status(400).json({ error: 'id inválido' });
    const { pool } = require('../db');
    const { rows } = await pool.query(
      `SELECT id, apunte_id, filename, originalname, mimetype, size, creado_en
         FROM apunte_archivos
        WHERE apunte_id = $1
        ORDER BY creado_en DESC`,
      [apunteId]
    );
    res.json(rows);
  } catch (e) {
    console.error('List files error:', e);
    res.status(500).json({ error: 'No se pudieron listar los archivos' });
  }
});

router.get('/archivo/:fileId', async (req, res) => {
  try {
    const fileId = Number(req.params.fileId);
    if (!Number.isFinite(fileId)) return res.status(400).json({ error: 'id inválido' });
    const { pool } = require('../db');
    const { rows } = await pool.query(
      `SELECT filename, originalname, mimetype
         FROM apunte_archivos
        WHERE id = $1`,
      [fileId]
    );
    if (!rows.length) return res.status(404).json({ error: 'Archivo no encontrado' });
    const file = rows[0];
    const p = path.join(__dirname, '..', 'uploads', file.filename);
    if (!fs.existsSync(p)) return res.status(410).json({ error: 'Archivo no disponible' });

    res.setHeader('Content-Type', file.mimetype);
    res.setHeader('Content-Disposition', `inline; filename="${encodeURIComponent(file.originalname)}"`);
    fs.createReadStream(p).pipe(res);
  } catch (e) {
    console.error('Download error:', e);
    res.status(500).json({ error: 'No se pudo recuperar el archivo' });
  }
});

router.delete('/archivo/:fileId', async (req, res) => {
  try {
    const fileId = Number(req.params.fileId);
    if (!Number.isFinite(fileId)) return res.status(400).json({ error: 'id inválido' });
    const { pool } = require('../db');
    const { rows } = await pool.query(
      `DELETE FROM apunte_archivos
        WHERE id = $1
      RETURNING filename`,
      [fileId]
    );
    if (!rows.length) return res.status(404).json({ error: 'Archivo no encontrado' });

    const path_ = require('path');
    const fs_ = require('fs');
    const p = path_.join(__dirname, '..', 'uploads', rows[0].filename);
    if (fs_.existsSync(p)) fs_.unlinkSync(p);

    res.status(204).end();
  } catch (e) {
    console.error('Delete file error:', e);
    res.status(500).json({ error: 'No se pudo borrar el archivo' });
  }
});

module.exports = router;


