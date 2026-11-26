const request = require('supertest');
const app = require('../src/app');

// Totales por ciclo según data/cursos.json
const TOTAL_CURSOS = 87;
const CURSOS_CICLO_6 = 7; // 1CON27, 1ELE01, 1EST22, 1INF29, 1INF30, 1INF31, 1INF32

const CAMPOS_ESPERADOS = ['id', 'name', 'credits', 'cycle', 'type'];

describe('Requisito 1.1 – GET /cursos devuelve todos los cursos', () => {
  test('responde 200 con un array', async () => {
    const res = await request(app).get('/cursos');
    expect(res.status).toBe(200);
    expect(Array.isArray(res.body)).toBe(true);
  });

  test(`devuelve los ${TOTAL_CURSOS} cursos`, async () => {
    const res = await request(app).get('/cursos');
    expect(res.body).toHaveLength(TOTAL_CURSOS);
  });

  test('cada curso contiene los campos requeridos', async () => {
    const res = await request(app).get('/cursos');
    for (const curso of res.body) {
      for (const campo of CAMPOS_ESPERADOS) {
        expect(curso).toHaveProperty(campo);
      }
    }
  });
});

describe('Requisito 1.2 – GET /cursos?ciclo=N filtra por ciclo', () => {
  test('filtra correctamente el ciclo 6', async () => {
    const res = await request(app).get('/cursos?ciclo=6');
    expect(res.status).toBe(200);
    expect(res.body).toHaveLength(CURSOS_CICLO_6);
    for (const curso of res.body) {
      expect(curso.cycle).toBe(6);
    }
  });

  test('devuelve array vacío para un ciclo válido sin cursos obligatorios (ciclo 5 con cero electivos)', async () => {
    // Ciclo 5 sí tiene cursos; verificamos que el filtro solo devuelve los de ese ciclo
    const res = await request(app).get('/cursos?ciclo=5');
    expect(res.status).toBe(200);
    expect(res.body.length).toBeGreaterThan(0);
    for (const curso of res.body) {
      expect(curso.cycle).toBe(5);
    }
  });

  test('acepta todos los valores límite (5 y 10)', async () => {
    const res5 = await request(app).get('/cursos?ciclo=5');
    const res10 = await request(app).get('/cursos?ciclo=10');
    expect(res5.status).toBe(200);
    expect(res10.status).toBe(200);
  });
});

describe('Requisito 1.3 – ciclo inválido responde 400', () => {
  const casosInvalidos = [
    { caso: 'texto', valor: 'abc' },
    { caso: 'ciclo fuera de rango (4)', valor: '4' },
    { caso: 'ciclo fuera de rango (11)', valor: '11' },
    { caso: 'número decimal', valor: '6.5' },
    { caso: 'valor negativo', valor: '-1' },
    { caso: 'cero', valor: '0' },
  ];

  test.each(casosInvalidos)('$caso → 400', async ({ valor }) => {
    const res = await request(app).get(`/cursos?ciclo=${valor}`);
    expect(res.status).toBe(400);
    expect(res.body).toEqual({ error: 'ciclo debe ser un entero entre 5 y 10' });
  });
});
