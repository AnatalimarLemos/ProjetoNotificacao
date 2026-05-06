const { Pool } = require('pg');

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  ssl: process.env.NODE_ENV === 'production' ? { rejectUnauthorized: false } : false
});

// Função para garantir que o pool está ativo
async function conectar() {
  try {
    await pool.query('SELECT NOW()');
    console.log('[Database] Conectado ao PostgreSQL com sucesso.');
    return pool;
  } catch (erro) {
    console.error('[Database] Erro ao conectar ao PostgreSQL:', erro.message);
    throw erro;
  }
}

function obter() {
  return pool;
}

function salvar() {
  // No PostgreSQL não é necessário salvar manualmente
}

async function fechar() {
  await pool.end();
  console.log('[Database] Conexões encerradas.');
}

module.exports = { conectar, obter, salvar, fechar };
