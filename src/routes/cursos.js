const express = require('express');
const repositorio = require('../data/repositorio');

const router = express.Router();

// Valida que ciclo sea un entero entre 5 y 10.
function esCicloValido(valor) {
  if (!/^\d+$/.test(valor)) return false;
  const n = Number(valor);
  return Number.isInteger(n) && n >= 5 && n <= 10;
}

// Resuelve los requisitos de un curso a objetos { id, name }.
function resolverRequisitos(codigos) {
  return codigos.map((codigo) => {
    const requisito = repositorio.obtener(codigo);
    return { id: codigo, name: requisito ? requisito.name : null };
  });
}

router.get('/:codigo', (req, res) => {
  const curso = repositorio.obtener(req.params.codigo);

  if (!curso) {
    return res.status(404).json({ error: 'curso no encontrado' });
  }

  return res.json({
    id: curso.id,
    name: curso.name,
    credits: curso.credits,
    cycle: curso.cycle,
    type: curso.type,
    prerequisites: resolverRequisitos(curso.prerequisites),
  });
});

router.get('/', (req, res) => {
  const { ciclo } = req.query;

  if (ciclo !== undefined && !esCicloValido(ciclo)) {
    return res
      .status(400)
      .json({ error: 'ciclo debe ser un entero entre 5 y 10' });
  }

  const cursos =
    ciclo === undefined
      ? repositorio.listar()
      : repositorio.listarPorCiclo(Number(ciclo));

  return res.json(cursos);
});

module.exports = router;
