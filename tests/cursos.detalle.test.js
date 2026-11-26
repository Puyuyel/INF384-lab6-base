const request = require('supertest');
const app = require('../src/app');

describe('GET /cursos/:codigo', () => {
  // Valida: Requisito 2.1
  test('devuelve el curso con requisitos resueltos a código y nombre', async () => {
    const respuesta = await request(app).get('/cursos/1INF30');

    expect(respuesta.status).toBe(200);
    expect(respuesta.body).toEqual({
      id: '1INF30',
      name: 'Programación 3',
      credits: 5.0,
      cycle: 6,
      type: 'obligatorio',
      prerequisites: [{ id: '1INF25', name: 'Programación 2' }],
    });
  });

  // Valida: Requisito 2.1
  test('devuelve prerequisites vacío para un curso sin requisitos', async () => {
    const respuesta = await request(app).get('/cursos/1GES92');

    expect(respuesta.status).toBe(200);
    expect(respuesta.body.prerequisites).toEqual([]);
  });

  // Valida: Requisito 2.2
  test('responde 404 con error cuando el código no existe', async () => {
    const respuesta = await request(app).get('/cursos/XXX999');

    expect(respuesta.status).toBe(404);
    expect(respuesta.body).toEqual({ error: 'curso no encontrado' });
  });
});
