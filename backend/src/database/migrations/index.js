const { obter } = require('../connection');

const migrations = [
  `CREATE TABLE IF NOT EXISTS usuarios (
    id SERIAL PRIMARY KEY,
    glpi_id INTEGER UNIQUE,
    nome TEXT NOT NULL,
    email TEXT UNIQUE,
    senha TEXT,
    token_acesso TEXT UNIQUE,
    ativo INTEGER DEFAULT 1,
    criado_em TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    atualizado_em TIMESTAMP DEFAULT CURRENT_TIMESTAMP
  )`,

  `CREATE TABLE IF NOT EXISTS chamados (
    id SERIAL PRIMARY KEY,
    glpi_id INTEGER UNIQUE NOT NULL,
    titulo TEXT NOT NULL,
    descricao TEXT,
    status TEXT,
    prioridade TEXT,
    categoria TEXT,
    solicitante_id INTEGER,
    tecnico_id INTEGER,
    criado_em_glpi TIMESTAMP,
    atualizado_em_glpi TIMESTAMP,
    sincronizado_em TIMESTAMP DEFAULT CURRENT_TIMESTAMP
  )`,

  `CREATE TABLE IF NOT EXISTS notificacoes (
    id SERIAL PRIMARY KEY,
    usuario_id INTEGER NOT NULL,
    chamado_id INTEGER NOT NULL,
    tipo TEXT NOT NULL,
    titulo TEXT NOT NULL,
    mensagem TEXT,
    agrupado INTEGER DEFAULT 0,
    grupo_id TEXT,
    lida INTEGER DEFAULT 0,
    enviada_em TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    lida_em TIMESTAMP,
    FOREIGN KEY (usuario_id) REFERENCES usuarios(id),
    FOREIGN KEY (chamado_id) REFERENCES chamados(id)
  )`,

  `CREATE TABLE IF NOT EXISTS historico_notificacoes (
    id SERIAL PRIMARY KEY,
    usuario_id INTEGER NOT NULL,
    chamado_id INTEGER NOT NULL,
    tipo TEXT NOT NULL,
    titulo TEXT NOT NULL,
    mensagem TEXT,
    enviada_em TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (usuario_id) REFERENCES usuarios(id),
    FOREIGN KEY (chamado_id) REFERENCES chamados(id)
  )`,

  `CREATE TABLE IF NOT EXISTS sessoes_glpi (
    id SERIAL PRIMARY KEY,
    session_token TEXT NOT NULL,
    criado_em TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    expira_em TIMESTAMP,
    ativa INTEGER DEFAULT 1
  )`,

  `CREATE TABLE IF NOT EXISTS controle_notificacoes (
    id SERIAL PRIMARY KEY,
    usuario_glpi_id INTEGER NOT NULL,
    chamado_glpi_id INTEGER NOT NULL,
    tipo TEXT NOT NULL,
    enviado_em TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    UNIQUE(usuario_glpi_id, chamado_glpi_id, tipo)
  )`,

  `CREATE INDEX IF NOT EXISTS idx_notificacoes_usuario ON notificacoes(usuario_id, lida)`,
  `CREATE INDEX IF NOT EXISTS idx_notificacoes_grupo ON notificacoes(grupo_id)`,
  `CREATE INDEX IF NOT EXISTS idx_chamados_glpi ON chamados(glpi_id)`,
  `CREATE INDEX IF NOT EXISTS idx_controle_glpi ON controle_notificacoes(usuario_glpi_id, chamado_glpi_id)`
];

async function executarMigrations() {
  const pool = obter();
  console.log('[Migration] Executando migrações...');

  for (const sql of migrations) {
    await pool.query(sql);
  }

  console.log('[Migration] Todas as migrações executadas com sucesso.');
  return true;
}

async function iniciar() {
  try {
    const { conectar } = require('../connection');
    await conectar();
    await executarMigrations();
    console.log('[Migration] Concluído.');
    process.exit(0);
  } catch (erro) {
    console.error('[Migration] Erro:', erro.message);
    process.exit(1);
  }
}

if (require.main === module) {
  iniciar();
}

module.exports = { executarMigrations };
