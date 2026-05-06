require('dotenv').config();
const { executarMigrations } = require('./migrations');
const UsuarioModel = require('../models/UsuarioModel');

async function seed() {
  await executarMigrations();

  const existente = UsuarioModel.buscarPorEmail('admin@admin.com');

  if (existente) {
    console.log('[Seed] Usuário admin já existe.');
    return;
  }

  UsuarioModel.criar({
    glpiId: 1,
    nome: 'Administrador',
    email: 'admin@admin.com',
    senha: 'admin123'
  });

  console.log('[Seed] Usuário criado: admin@admin.com / admin123');
}

seed().then(() => process.exit(0));
