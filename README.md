<p align="center">
  <img src="https://img.shields.io/badge/TypeScript-3178C6?style=for-the-badge&logo=typescript&logoColor=white" alt="TypeScript" />
  <img src="https://img.shields.io/badge/Crawlee-00C853?style=for-the-badge&logo=apify&logoColor=white" alt="Crawlee" />
  <img src="https://img.shields.io/badge/Playwright-2EAD33?style=for-the-badge&logo=playwright&logoColor=white" alt="Playwright" />
  <img src="https://img.shields.io/badge/Prisma-2D3748?style=for-the-badge&logo=prisma&logoColor=white" alt="Prisma" />
  <img src="https://img.shields.io/badge/PostgreSQL-4169E1?style=for-the-badge&logo=postgresql&logoColor=white" alt="PostgreSQL" />
</p>

<h1 align="center">🕷️ GoPartyCrawler</h1>

<p align="center">
  <strong>Web crawler para descoberta automática de eventos</strong>
</p>

<p align="center">
  Pipeline ETL que extrai eventos do <a href="https://pensanoevento.com.br">pensanoevento.com.br</a>, transforma e geocodifica os dados, carrega em banco staging e sincroniza com o backend de produção do GoParty.
</p>

---

## ✨ Features

| Feature | Descrição |
|---------|-----------|
| 🔍 **Descoberta** | Crawl automático de listagens com paginação e filtros por cidade |
| 📄 **Extração** | Parsing de HTML + Schema.org (JSON-LD) para dados estruturados |
| 🔄 **Transformação** | Normalização de datas, preços, categorias e endereços |
| 📍 **Geocodificação** | Resolução de coordenadas via API com cache local |
| 🗃️ **Staging** | Banco intermediário com deduplicação por hash de conteúdo |
| 🚀 **Sync** | Sincronização incremental com o banco de produção do GoPartyBack |
| ⏰ **Agendamento** | Modo scheduled com cron para execuções periódicas |
| 📊 **Logging** | Logs estruturados com Winston para monitoramento |

## 🏗️ Arquitetura

O crawler segue um pipeline **ETL (Extract → Transform → Load)** em 5 fases:

```
Phase 1: Discover     →  Crawl de listagens, coleta URLs de eventos
Phase 2: Extract      →  Scraping de cada evento (HTML + Schema.org)
Phase 3: Transform    →  Normalização + geocodificação
Phase 4: Load         →  Upsert no banco staging com dedup por hash
Phase 5: Sync         →  Push incremental para produção (GoPartyBack)
```

### Estrutura do Projeto

```
GoPartyCrawler/
├── src/
│   ├── config/                 # Configurações e categorias
│   ├── crawlers/
│   │   ├── listing.crawler.ts  # Descoberta de URLs de eventos
│   │   └── detail.crawler.ts   # Extração de detalhes por evento
│   ├── extractors/
│   │   ├── html.extractor.ts   # Parsing de HTML com Cheerio
│   │   └── schema-org.extractor.ts  # Extração de JSON-LD
│   ├── transformers/
│   │   ├── event.transformer.ts   # Normalização de eventos
│   │   ├── venue.transformer.ts   # Normalização de venues
│   │   └── price.transformer.ts   # Parsing de preços
│   ├── loaders/
│   │   ├── prisma-loader.ts    # Upsert no banco staging
│   │   └── geocoder.ts         # Geocodificação com cache
│   ├── sync/
│   │   └── sync.ts             # Sincronização staging → produção
│   ├── types/
│   │   └── scraped-event.ts    # Tipos do evento extraído
│   ├── utils/
│   │   ├── logger.ts           # Winston logger
│   │   └── dedup.ts            # Deduplicação por hash
│   └── main.ts                 # Entry point + scheduler
├── prisma/
│   └── schema.prisma           # Schema do banco staging
├── package.json
└── tsconfig.json
```

## 🛠️ Tech Stack

| Tecnologia | Uso |
|------------|-----|
| ![TypeScript](https://img.shields.io/badge/TypeScript-3178C6?style=flat-square&logo=typescript&logoColor=white) | Linguagem — tipagem estrita |
| ![Crawlee](https://img.shields.io/badge/Crawlee-00C853?style=flat-square&logo=apify&logoColor=white) | Framework de crawling |
| ![Playwright](https://img.shields.io/badge/Playwright-2EAD33?style=flat-square&logo=playwright&logoColor=white) | Browser automation para páginas dinâmicas |
| ![Cheerio](https://img.shields.io/badge/Cheerio-E88C1F?style=flat-square&logo=cheerio&logoColor=white) | Parsing de HTML server-side |
| ![Prisma](https://img.shields.io/badge/Prisma-2D3748?style=flat-square&logo=prisma&logoColor=white) | ORM para banco staging |
| ![PostgreSQL](https://img.shields.io/badge/PostgreSQL-4169E1?style=flat-square&logo=postgresql&logoColor=white) | Banco de dados staging e produção |
| **Croner** | Agendamento cron nativo |
| **Winston** | Logging estruturado |

## 🚀 Getting Started

### Pré-requisitos

- Node.js `>=20`
- pnpm `>=10`
- PostgreSQL (staging database)

### Instalação

```bash
# Clone o repositório
git clone https://github.com/Everson2022/GoPartyCrawler.git
cd GoPartyCrawler

# Instale as dependências
pnpm install

# Configure as variáveis de ambiente
cp .env.example .env
# Edite .env com DATABASE_URL e outras configs

# Gere o Prisma Client
pnpm prisma:generate

# Aplique o schema no banco
pnpm prisma:push
```

### Variáveis de Ambiente

```env
DATABASE_URL=postgresql://user:pass@localhost:5432/goparty_staging
BACKEND_DATABASE_URL=postgresql://user:pass@localhost:5432/goparty_prod
```

### Comandos

```bash
# Executar crawl único
pnpm crawl

# Executar com agendamento (cron)
pnpm crawl:scheduled

# Sincronizar staging → produção
pnpm sync

# Banco de dados
pnpm prisma:generate   # Gerar client
pnpm prisma:push       # Aplicar schema
pnpm prisma:migrate    # Criar migration
```

## 🔄 Pipeline ETL

### Phase 1 — Discover
Navega pelas páginas de listagem do site-alvo, coletando URLs de eventos com filtro por cidade configurada.

### Phase 2 — Extract
Para cada URL descoberta, extrai detalhes do evento usando duas estratégias complementares:
- **HTML Extractor** — Parsing do DOM com Cheerio (título, descrição, imagens, local)
- **Schema.org Extractor** — Dados estruturados JSON-LD quando disponíveis

### Phase 3 — Transform
Normaliza os dados brutos:
- Parsing de datas e horários
- Extração e normalização de preços
- Categorização automática do evento
- Geocodificação do endereço (com cache local em `geocode-cache.json`)

### Phase 4 — Load
Upsert no banco staging (`staged_events`) com deduplicação baseada em hash do conteúdo. Eventos já existentes são atualizados apenas se houve mudança.

### Phase 5 — Sync
Sincronização incremental com o banco de produção do [GoPartyBack](https://github.com/Everson2022/GoPartyBack):
- Cria ou reutiliza venues por nome/endereço
- Cria ou atualiza eventos vinculados
- Marca registros sincronizados no staging

## 📊 Modelo de Dados (Staging)

```prisma
model StagedEvent {
  id             String    @id @default(uuid())
  sourceId       String
  sourceSite     String
  sourceUrl      String
  dataHash       String          // Dedup por conteúdo
  title          String
  description    String
  locationName   String
  address        String
  imageUrl       String
  category       String
  date           DateTime
  startTime      String
  latitude       Float
  longitude      Float
  price          Float
  isFree         Boolean
  tags           String[]
  galleryUrls    String[]
  venueName      String
  venueAddress   String
  venueCategory  String
  syncedAt       DateTime?       // null = pendente de sync

  @@unique([sourceSite, sourceId])
}
```

## 🔗 Ecossistema GoParty

| Repositório | Descrição |
|-------------|-----------|
| [GoPartyBack](https://github.com/Everson2022/GoPartyBack) | API REST — NestJS + Clean Architecture |
| **GoPartyCrawler** | Web crawler ETL (este repositório) |

---

<p align="center">
  Feito com ☕ para o ecossistema <strong>GoParty</strong>
</p>
