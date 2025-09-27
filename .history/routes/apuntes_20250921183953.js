// routes/apuntes.js
const express = require('express');
const router = express.Router();
const C = require('../controllers/apuntesController');

router.get('/', C.getApuntes);
router.get('/:id', C.getApunte);
router.post('/', C.crearApunte);
router.put('/:id', C.actualizarApunte);   // 👈 nuevo
router.delete('/:id', C.borrarApunte);

module.exports = router;
