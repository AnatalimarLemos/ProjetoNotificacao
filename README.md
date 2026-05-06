# GLPI Notify Desk

Sistema de notificações em tempo real integrado ao GLPI, com app Desktop Electron para Windows.

## Arquitetura

```
GLPI → Backend (Node.js) → WebSocket → Electron → Notificação Windows
```

### Componentes

- **Backend**: Node.js + Express + Socket.IO
- **Desktop**: Electron + Socket.IO Client
- **Banco de dados**: SQLite (MVP) / PostgreSQL (produção)
- **Comunicação**: WebSocket em tempo real

---

## Estrutura do Projeto

```
GLPI-Notify-Desk/
├── backend/                          # Servidor Node.js
│   ├── src/
│   │   ├── config/                   # Configurações
│   │   │   └── database.js
│   │   ├── controllers/              # Controladores REST
│   │   │   ├── AuthController.js
│   │   │   └── NotificacaoController.js
│   │   ├── middleware/               # Middlewares
│   │   │   └── auth.js
│   │   ├── models/                   # Modelos de dados
│   │   │   ├── UsuarioModel.js
│   │   │   ├── ChamadoModel.js
│   │   │   └── NotificacaoModel.js
│   │   ├── routes/                   # Rotas da API
│   │   │   ├── authRoutes.js
│   │   │   └── notificacaoRoutes.js
│   │   ├── services/                 # Serviços de negócio
│   │   │   ├── GlpiService.js
│   │   │   ├── NotificacaoService.js
│   │   │   └── WebSocketService.js
│   │   ├── database/                 # Banco de dados
│   │   │   ├── connection.js
│   │   │   ├── migrate.js
│   │   │   └── migrations/
│   │   └── server.js                 # Entry point
│   ├── .env.example
│   └── package.json
│
├── electron/                         # App Desktop
│   ├── assets/                       # Recursos (ícones, sons)
│   ├── src/
│   │   ├── main/                     # Processo principal
│   │   │   └── index.js
│   │   ├── preload/                  # Bridge segura
│   │   │   └── index.js
│   │   └── renderer/                 # Interface
│   │       ├── index.html
│   │       ├── styles.css
│   │       └── renderer.js
│   └── package.json
│
├── docker/                           # Docker Compose
│   └── docker-compose.yml
│
└── README.md
```

---

## Banco de Dados (SQLite - MVP)

### Tabelas

| Tabela | Descrição |
|--------|-----------|
| `usuarios` | Usuários do sistema com token de acesso |
| `chamados` | Espelha os chamados do GLPI |
| `notificacoes` | Notificações pendentes/ativas |
| `historico_notificacoes` | Histórico permanente |
| `sessoes_glpi` | Controle de sessão com GLPI |
| `controle_notificacoes` | Evita notificações duplicadas |

---

## Fluxo de Autenticação

1. **Backend**: Usuário registra/login via `/api/auth/login`
2. **Token**: Recebe `token_acesso` (UUID) + JWT
3. **Electron**: Armazena token localmente (`config.json`)
4. **WebSocket**: Autentica via `socket.emit('autenticar', { token })`
5. **Validação**: Backend verifica token no banco em cada conexão

### Fluxo Visual

```
Electron → POST /api/auth/login → Backend
         ← { token, jwt, usuario }
         → socket.emit('autenticar', { token })
         ← socket.on('autenticacao_sucesso')
```

---

## Fluxo de Notificação

```
1. Backend consulta GLPI a cada N segundos (polling)
2. Identifica chamados atualizados desde última consulta
3. Mapeia usuários relacionados (solicitante, técnico)
4. Verifica controle de duplicação (controle_notificacoes)
5. Agrupa notificações por usuário (janela de 5s)
6. Envia via WebSocket ao Electron
7. Electron exibe notificação nativa do Windows
8. Toca som customizado (se ativado)
9. Ao clicar: abre chamado no navegador
10. Registra no histórico
```

---

## Instalação

### Pré-requisitos

- Node.js 18+ instalado
- Git (opcional)
- Acesso à API do GLPI (App Token)

### 1. Backend

```bash
cd backend
npm install
copy .env.example .env
# Edite o .env com suas configurações
npm run migrate
npm run dev
```

### 2. Electron

```bash
cd electron
npm install
npm start
```

### Configuração do .env

```env
PORT=3000
GLPI_URL=https://seu-glpi.com/apirest.php
GLPI_APP_TOKEN=seu_app_token
JWT_SECRET=sua_chave_secreta
GLPI_POLL_INTERVAL=30
HISTORY_RETENTION_DAYS=90
```

---

## Uso

1. **Inicie o backend**: `cd backend && npm run dev`
2. **Inicie o Electron**: `cd electron && npm start`
3. **Configure a URL do servidor** na tela de login
4. **Faça login** com suas credenciais
5. **Configure a URL do GLPI** nas configurações para abrir chamados

### Funcionalidades

- [x] Notificações em tempo real via WebSocket
- [x] Agrupamento de notificações (janela de 5s)
- [x] Som customizado de notificação
- [x] Abertura direta do chamado ao clicar
- [x] Início automático com o Windows
- [x] Bandeja do sistema (system tray)
- [x] Tela de login
- [x] Tela de configurações
- [x] Tela de histórico
- [x] Controle de notificações duplicadas
- [ ] Integração com WhatsApp (futuro)
- [ ] Integração com Telegram (futuro)
- [ ] PostgreSQL em produção (futuro)

---

## APIs do Backend

### Autenticação

| Método | Rota | Descrição |
|--------|------|-----------|
| POST | `/api/auth/login` | Login do usuário |
| POST | `/api/auth/registrar` | Registro de novo usuário |
| GET | `/api/auth/me` | Dados do usuário autenticado |

### Notificações

| Método | Rota | Descrição |
|--------|------|-----------|
| GET | `/api/notificacoes/nao-lidas` | Busca não lidas |
| GET | `/api/notificacoes/historico` | Busca histórico |
| PUT | `/api/notificacoes/:id/lida` | Marca como lida |
| PUT | `/api/notificacoes/todas-lidas` | Marca todas como lidas |

### WebSocket Events

| Evento | Direção | Descrição |
|--------|---------|-----------|
| `autenticar` | Client → Server | Autentica conexão |
| `nova_notificacao` | Server → Client | Nova notificação |
| `marcar_lida` | Client → Server | Marca como lida |
| `buscar_historico` | Client → Server | Busca histórico |
| `buscar_nao_lidas` | Client → Server | Busca não lidas |

---

## Build para Windows

```bash
cd electron
npm run build:win
```

O instalador será gerado em `electron/dist/`.

---

## Produção com PostgreSQL

1. Suba o banco: `cd docker && docker-compose up -d`
2. Altere a conexão no `backend/src/config/database.js`
3. Execute as migrações: `npm run migrate`

---

## Segurança

- Tokens de acesso UUID únicos por usuário
- JWT para autenticação API
- Rate limiting (100 req/15min)
- Helmet para headers de segurança
- CORS configurável
- Context isolation no Electron
- Validação de tokens no WebSocket

---

## Roadmap

### Fase 1 - MVP (Atual)
- [x] Backend com polling GLPI
- [x] Electron com notificações
- [x] WebSocket em tempo real
- [x] Agrupamento e som

### Fase 2 - Evolução
- [ ] PostgreSQL
- [ ] Painel web administrativo
- [ ] Filtros de notificação por categoria/prioridade
- [ ] Som customizável pelo usuário

### Fase 3 - Integrações
- [ ] WhatsApp (Twilio ou Evolution API)
- [ ] Telegram Bot
- [ ] Push notifications mobile

---

## Licença

MIT
