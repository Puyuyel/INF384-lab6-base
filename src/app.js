const path = require('path');
const express = require('express');
const repositorio = require('./data/repositorio');

const app = express();

app.use(express.json());
app.use(express.static(path.join(__dirname, '..', 'public')));

app.get('/health', (req, res) => {
  res.json({ status: 'ok', cursos: repositorio.listar().length });
});

// Aquí se montará el router de cursos: app.use('/cursos', require('./routes/cursos'));
app.use('/cursos', require('./routes/cursos'));

// Middleware de manejo de errores (debe tener exactamente 4 parámetros).
// eslint-disable-next-line no-unused-vars
app.use((err, req, res, next) => {
  const status = err.status || err.statusCode || 500;
  const message =
    process.env.NODE_ENV === 'production'
      ? 'Error interno del servidor'
      : err.message || 'Error interno del servidor';

  res.status(status).json({ error: message });
});

module.exports = app;
