// Servicio de cálculo de cursos habilitados.
// Función pura: el catálogo se obtiene exclusivamente a través del repositorio,
// nunca leyendo data/cursos.json de forma directa.
const repositorio = require('../data/repositorio');

/**
 * Recibe un Set (o arreglo) de códigos aprobados ya validados y deduplicados.
 * Devuelve el arreglo de cursos habilitados (id no aprobado y todos los
 * prerrequisitos aprobados), ordenado por ciclo ascendente con cycle: null
 * al final y, dentro de cada grupo, por id ascendente. Cada objeto tiene
 * exactamente las seis claves del contrato.
 */
function calcularHabilitados(aprobados) {
  const aprobadosSet = aprobados instanceof Set ? aprobados : new Set(aprobados);

  return repositorio
    .listar()
    .filter(
      (curso) =>
        !aprobadosSet.has(curso.id) &&
        curso.prerequisites.every((p) => aprobadosSet.has(p))
    )
    .sort((a, b) => {
      // cycle: null (electivos) al final.
      if (a.cycle === null && b.cycle === null) return a.id < b.id ? -1 : a.id > b.id ? 1 : 0;
      if (a.cycle === null) return 1;
      if (b.cycle === null) return -1;
      if (a.cycle !== b.cycle) return a.cycle - b.cycle;
      return a.id < b.id ? -1 : a.id > b.id ? 1 : 0;
    })
    .map((curso) => ({
      id: curso.id,
      name: curso.name,
      credits: curso.credits,
      cycle: curso.cycle,
      type: curso.type,
      prerequisites: curso.prerequisites,
    }));
}

module.exports = { calcularHabilitados };
