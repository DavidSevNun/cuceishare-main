// routes/apuntes.js
const router = require('express').Router();
const {
  getApuntes,
  getApunte,
  crearApunte,
  borrarApunte,
  actualizarApunte,
} = require('../controllers/apuntesController');

router.get('/', getApuntes);
router.get('/:id', getApunte);
router.post('/', crearApunte);
router.put('/:id', actualizarApunte);   // <- esta línea causaba el 404 si actualizarApunte era undefined
router.delete('/:id', borrarApunte);

module.exports = router;

