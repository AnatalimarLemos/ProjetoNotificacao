const axios = require('axios');
const { obter } = require('../database/connection');

class GlpiService {
  constructor() {
    this.sessionToken = null;
    this.baseUrl = process.env.GLPI_URL?.replace(/\/$/, '') + '/apirest.php';
    this.appToken = process.env.GLPI_APP_TOKEN;
  }

  async initSession() {
    try {
      console.log(`[GLPI] Iniciando sessão: ${this.baseUrl}`);

      const params = new URLSearchParams({
        app_token: this.appToken,
        login: process.env.GLPI_LOGIN,
        password: process.env.GLPI_PASSWORD
      });

      const response = await axios.get(`${this.baseUrl}/initSession?${params.toString()}`);

      if (!response.data?.session_token) {
        console.error('[GLPI] Resposta da API:', JSON.stringify(response.data));
        throw new Error('session_token não retornado pela API do GLPI');
      }

      this.sessionToken = response.data.session_token;

      const pool = obter();
      try {
        await pool.query(`UPDATE sessoes_glpi SET ativa = 0 WHERE ativa = 1`);
        await pool.query(`INSERT INTO sessoes_glpi (session_token, expira_em) VALUES ($1, NOW() + INTERVAL '8 hours')`, [this.sessionToken]);
      } catch (erroDb) {
        console.warn('[GLPI] Aviso: erro ao salvar sessão no banco:', erroDb.message);
      }

      console.log('[GLPI] Sessão inicializada com sucesso.');
      return this.sessionToken;
    } catch (erro) {
      console.error('[GLPI] Erro ao inicializar sessão:', JSON.stringify(erro.response?.data) || erro.message);
      throw new Error('Falha na autenticação com GLPI');
    }
  }

  async garantirSessao() {
    if (!this.sessionToken) {
      console.log('[GLPI] Session token ausente, criando nova sessão...');
      return this.initSession();
    }

    try {
      await axios.get(`${this.baseUrl}/getFullSession?app_token=${this.appToken}`, {
        headers: {
          'Session-Token': this.sessionToken
        }
      });
      return this.sessionToken;
    } catch (erro) {
      if (erro.response?.status === 401 || erro.response?.status === 400) {
        console.log('[GLPI] Sessão expirada ou inválida, renovando...');
        this.sessionToken = null;
        return this.initSession();
      }
      throw erro;
    }
  }

  async buscarChamadosAtualizados(minutos = 30) {
    await this.garantirSessao();

    try {
      const agora = new Date();
      const offsetManaus = -4 * 60;
      const agoraUtc = agora.getTime() + agora.getTimezoneOffset() * 60000;
      const agoraManaus = new Date(agoraUtc + offsetManaus * 60000);
      const dataLimite = new Date(agoraManaus.getTime() - minutos * 60 * 1000);

      const dataFormatada = dataLimite.getFullYear() + '-' +
        String(dataLimite.getMonth() + 1).padStart(2, '0') + '-' +
        String(dataLimite.getDate()).padStart(2, '0') + ' ' +
        String(dataLimite.getHours()).padStart(2, '0') + ':' +
        String(dataLimite.getMinutes()).padStart(2, '0') + ':' +
        String(dataLimite.getSeconds()).padStart(2, '0');

      console.log(`[GLPI] Buscando chamados desde: ${dataFormatada} (Manaus)`);

      const params = new URLSearchParams();
      params.append('criteria[0][link]', 'AND');
      params.append('criteria[0][field]', '19');
      params.append('criteria[0][searchtype]', 'morethan');
      params.append('criteria[0][value]', dataFormatada);
      params.append('is_deleted', '0');
      params.append('range', '0-50');
      params.append('sort', '19');
      params.append('order', 'DESC');
      params.append('forcedisplay[0]', '2');
      params.append('forcedisplay[1]', '3');
      params.append('forcedisplay[2]', '5');
      params.append('forcedisplay[3]', '8');
      params.append('forcedisplay[4]', '12');
      params.append('forcedisplay[5]', '15');
      params.append('forcedisplay[6]', '19');
      params.append('forcedisplay[7]', '71');
      params.append('forcedisplay[8]', '80');
      params.append('app_token', this.appToken);

      const response = await axios.get(`${this.baseUrl}/search/Ticket?${params.toString()}`, {
        headers: {
          'Session-Token': this.sessionToken
        }
      });

      console.log(`[GLPI] totalcount: ${response.data?.totalcount}, itens: ${response.data?.data?.length || 0}`);

      if (response.data?.data?.length > 0) {
        console.log(`[GLPI] Primeiro item:`, JSON.stringify(response.data.data[0]).substring(0, 500));
      }

      return this.parsearResultados(response.data);
    } catch (erro) {
      console.error('[GLPI] Erro ao buscar chamados:', JSON.stringify(erro.response?.data) || erro.message);
      return [];
    }
  }

  async buscarChamadoPorId(ticketId) {
    await this.garantirSessao();
    try {
      const response = await axios.get(`${this.baseUrl}/Ticket/${ticketId}?app_token=${this.appToken}`, {
        headers: { 'Session-Token': this.sessionToken }
      });
      return this.parsearChamado(response.data);
    } catch (erro) {
      console.error(`[GLPI] Erro ao buscar chamado ${ticketId}:`, erro.message);
      return null;
    }
  }

  async buscarSeguindoChamado(ticketId) {
    await this.garantirSessao();
    try {
      const response = await axios.get(`${this.baseUrl}/Ticket/${ticketId}/Ticket_User?app_token=${this.appToken}`, {
        headers: { 'Session-Token': this.sessionToken }
      });
      return response.data || [];
    } catch (erro) {
      console.error(`[GLPI] Erro ao buscar seguidores:`, erro.message);
      return [];
    }
  }

  async buscarUsuarioGlpi(usuarioId) {
    await this.garantirSessao();
    try {
      const response = await axios.get(`${this.baseUrl}/User/${usuarioId}?app_token=${this.appToken}`, {
        headers: { 'Session-Token': this.sessionToken }
      });
      return response.data;
    } catch (erro) {
      console.error(`[GLPI] Erro ao buscar usuário:`, erro.message);
      return null;
    }
  }

  parsearResultados(data) {
    if (!data?.data) return [];

    const fieldMap = {
      '1': 'titulo',
      '2': 'glpiId',
      '3': 'statusRaw',
      '5': 'tecnicoId',
      '8': 'categoria',
      '12': 'prioridadeRaw',
      '15': 'criadoEmGlpi',
      '19': 'atualizadoEmGlpi',
      '71': 'solicitanteId',
      '80': 'entidade'
    };

    return data.data.map(item => {
      const campos = {};
      if (Array.isArray(item)) {
        item.forEach(col => {
          if (col && typeof col === 'object') {
            Object.assign(campos, col);
          }
        });
      } else if (typeof item === 'object') {
        Object.assign(campos, item);
      }

      const mapeado = {};
      for (const [key, val] of Object.entries(campos)) {
        mapeado[fieldMap[key] || key] = val;
      }

      mapeado.status = this.mapearStatus(campos['3']);
      mapeado.prioridade = this.mapearPrioridade(campos['12']);
      mapeado.titulo = campos['1'] || 'Sem título';
      mapeado.glpiId = parseInt(campos['2'] || 0) || 0;
      mapeado.solicitanteId = campos['71'] ? parseInt(campos['71']) : null;
      mapeado.tecnicoId = campos['5'] ? parseInt(campos['5']) : null;

      return mapeado;
    });
  }

  parsearChamado(data) {
    if (!data) return null;
    const chamado = data.data || data;
    return {
      glpiId: chamado.id,
      titulo: chamado.name || 'Sem título',
      descricao: chamado.content || '',
      status: this.mapearStatus(chamado.status),
      prioridade: this.mapearPrioridade(chamado.priority),
      categoria: chamado.itilcategories_name || 'Sem categoria',
      solicitanteId: chamado.users_id_recipient,
      tecnicoId: chamado.users_id_assign,
      criadoEmGlpi: chamado.date,
      atualizadoEmGlpi: chamado.date_mod
    };
  }

  mapearStatus(codigo) {
    const map = { 1: 'Novo', 2: 'Em andamento', 3: 'Em andamento (planejado)', 4: 'Pendente', 5: 'Solucionado', 6: 'Fechado' };
    return map[codigo] || `Status ${codigo}`;
  }

  mapearPrioridade(codigo) {
    const map = { 1: 'Muito baixa', 2: 'Baixa', 3: 'Média', 4: 'Alta', 5: 'Muito alta', 6: 'Emergência' };
    return map[codigo] || `Prioridade ${codigo}`;
  }

  async encerrarSessao() {
    if (!this.sessionToken) return;
    try {
      await axios.get(`${this.baseUrl}/killSession?app_token=${this.appToken}`, {
        headers: { 'Session-Token': this.sessionToken }
      });
      console.log('[GLPI] Sessão encerrada.');
    } catch (erro) {
      console.error('[GLPI] Erro ao encerrar sessão:', erro.message);
    }
  }

  async validarCredenciais(login, senha) {
    try {
      const params = new URLSearchParams({ app_token: this.appToken, login, password: senha });
      const response = await axios.get(`${this.baseUrl}/initSession?${params.toString()}`);
      const sessionToken = response.data.session_token;
      if (!sessionToken) return { valido: false };

      const fullSession = await axios.get(`${this.baseUrl}/getFullSession?app_token=${this.appToken}`, {
        headers: { 'Session-Token': sessionToken }
      });

      const glpiId = fullSession.data?.session?.glpiID;
      const nome = fullSession.data?.session?.glpi_realname || fullSession.data?.session?.name || login;
      const email = fullSession.data?.session?.email || null;

      if (!glpiId) return { valido: false };

      await axios.get(`${this.baseUrl}/killSession?app_token=${this.appToken}`, {
        headers: { 'Session-Token': sessionToken }
      });

      return { valido: true, glpiId, nome, email };
    } catch (erro) {
      console.error(`[GLPI-Auth] Erro:`, JSON.stringify(erro.response?.data));
      return { valido: false };
    }
  }
}

module.exports = new GlpiService();
