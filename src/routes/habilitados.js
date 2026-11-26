const express = require('express');
const { calcularHabilitados } = require('../services/habilitados');

const router = express.Router();

const CODIGO_CURSO = /^[0-9A-Z]{6}$/;
const MAX_APROBADOS = 100;

router.post('/', (req, res) => {
  const { aprobados } = req.body || {};

  if (aprobados === undefined) {
    return res.status(400).json({ error: 'el campo aprobados es requerido' });
  }

  if (!Array.isArray(aprobados)) {
    return res
      .status(400)
      .json({ error: 'aprobados debe ser un arreglo de códigos' });
  }

  if (aprobados.length > MAX_APROBADOS) {
    return res
      .status(400)
      .json({ error: 'aprobados admite como máximo 100 elementos' });
  }

  for (const elemento of aprobados) {
    if (typeof elemento !== 'string') {
      return res
        .status(400)
        .json({ error: 'cada elemento de aprobados debe ser un string' });
    }
    if (!CODIGO_CURSO.test(elemento)) {
      return res.status(400).json({
        error: 'código inválido: debe tener 6 caracteres alfanuméricos en mayúsculas',
      });
    }
  }

  const habilitados = calcularHabilitados(new Set(aprobados));
  return res.status(200).json(habilitados);
});

module.exports = router;
