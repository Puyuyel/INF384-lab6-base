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
