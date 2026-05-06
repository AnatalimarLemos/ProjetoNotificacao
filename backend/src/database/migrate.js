const { executarMigrations } = require('./migrations');

async function iniciar() {
  try {
    await executarMigrations();
    console.log('[Migrate] Migrações concluídas com sucesso.');
    process.exit(0);
  } catch (erro) {
    console.error('[Migrate] Erro ao executar migrações:', erro.message);
    process.exit(1);
  }
}

iniciar();
