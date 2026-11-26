const request = require('supertest');
const app = require('../src/app');

// Requisito 2.1 – falta el campo aprobados
describe('Requisito 2.1 – cuerpo sin campo aprobados → 400', () => {
  test('cuerpo {} → 400 con { "error": ... }', async () => {
    const res = await request(app)
      .post('/habilitados')
      .send({});
    expect(res.status).toBe(400);
    expect(typeof res.body.error).toBe('string');
    expect(res.body.error.length).toBeGreaterThan(0);
  });

  test('cuerpo con otro campo → 400 con { "error": ... }', async () => {
    const res = await request(app)
      .post('/habilitados')
      .send({ otros: ['1INF25'] });
    expect(res.status).toBe(400);
    expect(typeof res.body.error).toBe('string');
    expect(res.body.error.length).toBeGreaterThan(0);
  });
});

// Requisito 2.2 – aprobados no es un arreglo
describe('Requisito 2.2 – aprobados no es un arreglo → 400', () => {
  test.each([
    { caso: 'string', valor: '1INF25' },
    { caso: 'número', valor: 5 },
    { caso: 'null', valor: null },
  ])('aprobados = $caso → 400', async ({ valor }) => {
    const res = await request(app)
      .post('/habilitados')
      .send({ aprobados: valor });
    expect(res.status).toBe(400);
    expect(typeof res.body.error).toBe('string');
    expect(res.body.error.length).toBeGreaterThan(0);
  });
});

// Requisito 2.3 – elementos no string
describe('Requisito 2.3 – elemento no string → 400', () => {
  test.each([
    { caso: '[1, "1INF25"]', valor: [1, '1INF25'] },
    { caso: '[null]', valor: [null] },
    { caso: '[{}]', valor: [{}] },
  ])('aprobados = $caso → 400', async ({ valor }) => {
    const res = await request(app)
      .post('/habilitados')
      .send({ aprobados: valor });
    expect(res.status).toBe(400);
    expect(typeof res.body.error).toBe('string');
    expect(res.body.error.length).toBeGreaterThan(0);
  });
});

// Requisito 2.4 – código con formato inválido, sin reflejar la entrada
describe('Requisito 2.4 – código inválido → 400 sin reflejar la entrada', () => {
  test('["1inf25"] → 400 y el error no contiene "<"', async () => {
    const res = await request(app)
      .post('/habilitados')
      .send({ aprobados: ['1inf25'] });
    expect(res.status).toBe(400);
    expect(typeof res.body.error).toBe('string');
    expect(res.body.error).not.toContain('<');
  });

  test('["1INF30<script>"] → 400 y el error no contiene "<"', async () => {
    const res = await request(app)
      .post('/habilitados')
      .send({ aprobados: ['1INF30<script>'] });
    expect(res.status).toBe(400);
    expect(typeof res.body.error).toBe('string');
    expect(res.body.error).not.toContain('<');
  });
});

// Requisito 2.5 – más de 100 elementos, en menos de 1000 ms
describe('Requisito 2.5 – más de 100 elementos → 400 en < 1000 ms', () => {
  test.each([101, 150])('%d códigos válidos → 400 en < 1000 ms', async (n) => {
    const aprobados = Array.from({ length: n }, (_, i) =>
      `1INF${String(i).padStart(2, '0')}`
    );
    const inicio = Date.now();
    const res = await request(app)
      .post('/habilitados')
      .send({ aprobados });
    const duracion = Date.now() - inicio;
    expect(res.status).toBe(400);
    expect(typeof res.body.error).toBe('string');
    expect(duracion).toBeLessThan(1000);
  });
});

// Requisito 2.6 – cuerpo mayor a 10 kb → 413
describe('Requisito 2.6 – cuerpo > 10 kb → 413', () => {
  test('cuerpo grande → 413 con { "error": ... } y sin stack', async () => {
    const grande = 'x'.repeat(20 * 1024); // 20 kb
    const res = await request(app)
      .post('/habilitados')
      .set('Content-Type', 'application/json')
      .send(JSON.stringify({ aprobados: ['1INF25'], relleno: grande }));
    expect(res.status).toBe(413);
    expect(typeof res.body.error).toBe('string');
    const cuerpo = JSON.stringify(res.body);
    expect(cuerpo).not.toContain('at ');
    expect(cuerpo).not.toMatch(/[\w-]+\.(js|json)/);
  });
});

// Requisito 2.7 – JSON malformado → 400
describe('Requisito 2.7 – cuerpo no es JSON válido → 400', () => {
  test('"{no json" → 400 con { "error": ... }', async () => {
    const res = await request(app)
      .post('/habilitados')
      .set('Content-Type', 'application/json')
      .send('{no json');
    expect(res.status).toBe(400);
    expect(typeof res.body.error).toBe('string');
    expect(res.body.error.length).toBeGreaterThan(0);
  });
});

// ─── Tarea 2: Cálculo de habilitados y contrato del endpoint ─────────────────

const repositorio = require('../src/data/repositorio');

// Requisito 1.2 – ["1INF25","1INF27","1INF49"] → 200 con 27 cursos
describe('Requisito 1.2 – aprobados ejemplo → 27 cursos', () => {
  const APROBADOS_EJEMPLO = ['1INF25', '1INF27', '1INF49'];

  test('status 200 y exactamente 27 cursos', async () => {
    const res = await request(app)
      .post('/habilitados')
      .send({ aprobados: APROBADOS_EJEMPLO });
    expect(res.status).toBe(200);
    expect(Array.isArray(res.body)).toBe(true);
    expect(res.body.length).toBe(27);
  });

  test('incluye 1INF29, 1INF30, 1INF31, 1INF32', async () => {
    const res = await request(app)
      .post('/habilitados')
      .send({ aprobados: APROBADOS_EJEMPLO });
    const ids = res.body.map((c) => c.id);
    expect(ids).toContain('1INF29');
    expect(ids).toContain('1INF30');
    expect(ids).toContain('1INF31');
    expect(ids).toContain('1INF32');
  });
});

// Requisito 1.3 – aprobados: [] → 200 con 26 cursos sin prerrequisitos
describe('Requisito 1.3 – aprobados vacío → 26 cursos sin prereqs', () => {
  test('status 200 y exactamente 26 cursos', async () => {
    const res = await request(app)
      .post('/habilitados')
      .send({ aprobados: [] });
    expect(res.status).toBe(200);
    expect(res.body.length).toBe(26);
  });

  test('todos los cursos devueltos tienen prerequisites: []', async () => {
    const res = await request(app)
      .post('/habilitados')
      .send({ aprobados: [] });
    for (const curso of res.body) {
      expect(curso.prerequisites).toEqual([]);
    }
  });
});

// Requisito 1.4 – todos los ids del catálogo → 200 con []
describe('Requisito 1.4 – todos los cursos aprobados → 200 con []', () => {
  test('respuesta vacía', async () => {
    const todosLosIds = repositorio.listar().map((c) => c.id);
    const res = await request(app)
      .post('/habilitados')
      .send({ aprobados: todosLosIds });
    expect(res.status).toBe(200);
    expect(res.body).toEqual([]);
  });
});

// Requisito 1.5 – código inexistente no cambia el resultado
describe('Requisito 1.5 – código inexistente no altera el resultado', () => {
  const BASE = ['1INF25', '1INF27', '1INF49'];

  test('misma longitud y mismos ids en el mismo orden', async () => {
    const [resBase, resExtra] = await Promise.all([
      request(app).post('/habilitados').send({ aprobados: BASE }),
      request(app)
        .post('/habilitados')
        .send({ aprobados: [...BASE, 'ZZZ999'] }),
    ]);
    expect(resExtra.status).toBe(200);
    expect(resExtra.body.length).toBe(resBase.body.length);
    const idsBase = resBase.body.map((c) => c.id);
    const idsExtra = resExtra.body.map((c) => c.id);
    expect(idsExtra).toEqual(idsBase);
  });
});

// Requisito 1.6 – cada objeto tiene exactamente las seis claves del contrato
describe('Requisito 1.6 – cada objeto tiene exactamente id, name, credits, cycle, type, prerequisites', () => {
  const CLAVES_ESPERADAS = ['id', 'name', 'credits', 'cycle', 'type', 'prerequisites'];

  test('sin claves de más ni de menos', async () => {
    const res = await request(app)
      .post('/habilitados')
      .send({ aprobados: ['1INF25', '1INF27', '1INF49'] });
    expect(res.status).toBe(200);
    for (const curso of res.body) {
      const claves = Object.keys(curso).sort();
      expect(claves).toEqual([...CLAVES_ESPERADAS].sort());
    }
  });
});

// Requisito 1.1 – corrección lógica y orden
describe('Requisito 1.1 – corrección lógica y orden del resultado', () => {
  const APROBADOS = ['1INF25', '1INF27', '1INF49'];

  test('ningún curso devuelto está en aprobados', async () => {
    const aprobadosSet = new Set(APROBADOS);
    const res = await request(app)
      .post('/habilitados')
      .send({ aprobados: APROBADOS });
    expect(res.status).toBe(200);
    for (const curso of res.body) {
      expect(aprobadosSet.has(curso.id)).toBe(false);
    }
  });

  test('todos los prerequisites de cada curso devuelto están en aprobados', async () => {
    const aprobadosSet = new Set(APROBADOS);
    const res = await request(app)
      .post('/habilitados')
      .send({ aprobados: APROBADOS });
    for (const curso of res.body) {
      for (const prereq of curso.prerequisites) {
        expect(aprobadosSet.has(prereq)).toBe(true);
      }
    }
  });

  test('ordenado por ciclo ascendente con null al final, luego por id ascendente', async () => {
    const res = await request(app)
      .post('/habilitados')
      .send({ aprobados: APROBADOS });
    const cursos = res.body;
    for (let i = 1; i < cursos.length; i++) {
      const prev = cursos[i - 1];
      const curr = cursos[i];
      const cycleOk =
        prev.cycle === null
          ? curr.cycle === null
          : curr.cycle === null || prev.cycle <= curr.cycle;
      expect(cycleOk).toBe(true);
      if (prev.cycle === curr.cycle) {
        expect(prev.id <= curr.id).toBe(true);
      }
    }
  });
});

// Método no POST a /habilitados → 404
describe('Métodos distintos de POST → 404', () => {
  test.each(['get', 'put', 'delete', 'patch'])(
    '%s /habilitados → 404',
    async (method) => {
      const res = await request(app)[method]('/habilitados');
      expect(res.status).toBe(404);
    }
  );
});
// ─── Tarea 3: Middleware de errores genérico sin stack trace ────────────────

// Requisito 3.1 – error no controlado → 500 { "error": "error interno" }
describe('Requisito 3.1 – error no controlado → 500 con mensaje fijo', () => {
  afterEach(() => {
    repositorio.listar.mockRestore();
  });

  test('fallo del repositorio → 500 con exactamente { "error": "error interno" }', async () => {
    jest
      .spyOn(repositorio, 'listar')
      .mockImplementation(() => {
        throw new Error('falla');
      });

    const res = await request(app)
      .post('/habilitados')
      .send({ aprobados: [] });

    expect(res.status).toBe(500);
    expect(res.body).toEqual({ error: 'error interno' });
  });
});

// Requisito 3.2 – sin stack traces ni rutas de archivo en errores
describe('Requisito 3.2 – cuerpos de error sin stack ni rutas de archivo', () => {
  const SERPIENTES = ['at ', 'src/', 'src\\', 't:\\'];

  function sinInfoInterna(cuerpo) {
    const serializado = JSON.stringify(cuerpo);
    for (const secuencia of SERPIENTES) {
      expect(serializado).not.toContain(secuencia);
    }
  }

  test('2.4 – error de código inválido no expone stack ni rutas', async () => {
    const res = await request(app)
      .post('/habilitados')
      .send({ aprobados: ['1inf25'] });
    expect(res.status).toBe(400);
    sinInfoInterna(res.body);
  });

  test('2.6 – error 413 no expone stack ni rutas', async () => {
    const grande = 'x'.repeat(20 * 1024); // 20 kb
    const res = await request(app)
      .post('/habilitados')
      .set('Content-Type', 'application/json')
      .send(JSON.stringify({ aprobados: ['1INF25'], relleno: grande }));
    expect(res.status).toBe(413);
    sinInfoInterna(res.body);
  });

  test('2.7 – error de JSON malformado no expone stack ni rutas', async () => {
    const res = await request(app)
      .post('/habilitados')
      .set('Content-Type', 'application/json')
      .send('{no json');
    expect(res.status).toBe(400);
    sinInfoInterna(res.body);
  });

  test('3.1 – error interno 500 no expone stack ni rutas', async () => {
    jest
      .spyOn(repositorio, 'listar')
      .mockImplementation(() => {
        throw new Error('falla');
      });

    const res = await request(app)
      .post('/habilitados')
      .send({ aprobados: [] });

    expect(res.status).toBe(500);
    sinInfoInterna(res.body);

    repositorio.listar.mockRestore();
  });
});
