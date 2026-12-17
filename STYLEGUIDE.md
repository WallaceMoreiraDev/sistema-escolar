# Guia de Estilos (Styleguide) - Plataforma Prumo

Este documento define as diretrizes visuais e de interação do **Prumo - Plataforma Escolar**. Toda nova tela, componente ou fluxo do Frontend deve seguir rigorosamente este padrão.

---

## 1. Tipografia, Paleta e Tokens Semânticos
- **Fonte Principal:** `Outfit` (Google Fonts, configurada como `font-sans` no Tailwind). Não misturar outras fontes; usar `font-bold`/`font-extrabold` para títulos e `font-medium` para textos auxiliares.
- **Paleta Base e Dark/Light Mode:**
  - **Primary:** Vermelho vibrante (`hsl(0 72% 51%)`, `--primary`).
  - **Base:** Variáveis semânticas do sistema (`bg-background`, `text-foreground`, `bg-card`, `text-muted-foreground`, `border-border`) mapeadas sobre Slate no Light e Dark Mode (`frontend/src/index.css`).
  - Nunca usar cores fixas chapadas (`bg-white`, `text-gray-900`) quando houver token semântico equivalente, preservando a inversão automática no Dark Mode.
- **Tokens Semânticos de Status e Módulos:**
  - Estados do sistema devem usar escalas consistentes de **success** (`emerald`), **warning** (`amber`), **info** (`sky`/`blue`) e **destructive** (`rose`/`red` via `--destructive`).
  - Módulos com identidade própria (ex.: **Espaço do Grêmio**) podem adotar paleta temática dedicada controlada por variáveis/classes consistentes, mantendo contraste WCAG e compatibilidade com Light e Dark Mode.

---

## 2. Identidade Visual (Glassmorphism & Profundidade)
Utilitários oficiais disponíveis em `frontend/src/index.css`:
- **`glass`**: Fundo translúcido (`bg-white/60 dark:bg-slate-900/65`), `backdrop-blur-xl` e borda sutil. Ideal para barras e controles leves.
- **`glass-card`**: Superfície padrão de cards (`rounded-2xl`, borda, sombra e elevação no hover).
- **`glass-panel`**: Painéis maiores, modais e barras de filtro (`bg-white/80 dark:bg-slate-900/90` com `backdrop-blur-2xl`).
- **Background Global:** Mesh gradient sutil no `<body>` (Light e Dark) para dar profundidade real ao blur dos componentes.
- **Arredondamento e Sombras:** Cards em `rounded-2xl` ou `rounded-3xl`; botões/inputs em `rounded-xl` ou `rounded-lg`; evitar cantos retos. Sombras coloridas sutis (ex.: `shadow-primary/20`) em CTAs principais.

---

## 3. Feedback Único e Estados de Salvamento (Obrigatório)
- **Toast Global Único:** Deve existir **1 único provedor de Toast global** no root da aplicação (escolha da implementação/biblioteca na etapa de código), garantindo feedback consistente sem banners duplicados pela tela.
- **Ciclo de 4 Estados em Todo Botão de Salvar/Mutação:**
  1. **`idle` / `dirty`:** Quando houver campos modificados, exibir indicador discreto de *"Alterações não salvas"*.
  2. **`saving`:** Botão desabilitado com spinner (`Loader2 animate-spin`) e texto de progresso (ex.: *"Salvando..."*).
  3. **`success`:** Feedback inline ao lado do botão (ex.: *"Salvo"*) + Toast global discreto.
  4. **`error`:** Mensagem de erro inline clara e específica **sem limpar o que o usuário digitou**.
- **Dirty Guard:** Em formulários com alterações não salvas, solicitar confirmação em modal amigável antes de fechar o modal/drawer ou trocar de aba.

---

## 4. Camadas de `z-index` (Escala Fixa)
Para impedir que notificações, dropdowns ou headers fiquem atrás de modais ou backdrops, seguir estritamente esta escala:
- `z-0` / `z-10`: Conteúdo base e cards da página.
- `z-20` / `z-30`: Headers sticky, barras de ação e rodapés sticky de formulário.
- `z-40`: Dropdowns, menus contextuais e popovers.
- `z-50`: Backdrops e modais/drawers (via Portal).
- `z-[60]`: Toast global e alertas críticos do sistema (sempre acima de qualquer modal).

---

## 5. Modal vs. Página Dedicada
- **Usar Modal apenas para:** confirmações destrutivas/dirty guard, avisos curtos ou formulários simples de etapa única.
- **Usar Rota/Página Dedicada para:** módulos com múltiplas abas, CRUDs completos, upload de arquivos/imagens, listas paginadas ou fluxos com histórico (ex.: `/app/notificacoes`, Painel da Turma, Admin).

---

## 6. Navegação de Painéis Admin
- **Limite de Abas Horizontais:** Máximo de **4 a 5 abas horizontais planas**.
- **Acima de 5 seções:** Migrar para **sub-sidebar vertical agrupada por domínio** com rotas reais (sincronizadas por URL), garantindo **zero scrollbar horizontal no desktop**.

---

## 7. Hierarquia de Botões e Ações Destrutivas
- **Primary (`bg-primary text-primary-foreground`):** 1 CTA principal por bloco/tela (ex.: *Salvar*, *Publicar*, *Criar*).
- **Secondary (`bg-white/80 dark:bg-slate-800 border`):** Ações importantes alternativas (ex.: *Imprimir*, *Exportar*, *Editar*). Deve ter contraste claro para **nunca parecer desabilitado**.
- **Ghost (`hover:bg-slate-100 dark:hover:bg-slate-800`):** Ações auxiliares leves (ex.: *Cancelar*, *Fechar*, *Ver detalhes*).
- **Destructive (`text-destructive` / outline `rose`):** Ações raras e irreversíveis (ex.: *Excluir turma*, *Expulsar membro*). **Nunca** usar o mesmo peso visual sólido do CTA primário ao lado dele; exigir modal de confirmação amigável.

---

## 8. Formulários, Textos e Empty States
- **Contador Live:** Todo campo com limite de caracteres (`maxLength`) deve exibir contador em tempo real (`atual/máximo`).
- **Rodapé Sticky:** Formulários longos em páginas ou painéis devem manter a barra de salvar/cancelar fixa (`sticky bottom-0`) com fundo translúcido para evitar rolagem excessiva.
- **Empty States Humanos:** Explicar com clareza o porquê de a lista estar vazia e qual o próximo passo (sem placeholders secos repetidos em períodos de pausa ou férias escolares).
- **Texto Colado de Mensageiros e Emojis:**
  - Proibido usar emojis nativos em labels, títulos, botões e código criados pela IA (usar **Lucide React**).
  - Textos colados pelo usuário em avisos/atividades **não** devem ter seu conteúdo corrompido; formatação simples (negrito `*texto*` e links `https://`) deve usar renderização JSX segura (nunca `dangerouslySetInnerHTML` sem sanitização).

---

## 9. Cards de Estatísticas / KPIs (Legibilidade)
Todo card de KPI em painéis analíticos deve obrigatoriamente conter 5 elementos:
1. **Título claro** do indicador.
2. **Número principal** em destaque.
3. **Base / Denominador** (ex.: *"de 28 alunos"*).
4. **Janela de tempo** explícita (ex.: *"últimos 7 dias"* ou *"nos últimos 30 dias"*).
5. **Legenda curta** explicando o que o número significa na prática.
- Métricas que representam o mesmo conceito na mesma tela devem obrigatoriamente vir da **mesma fonte e filtro**.

---

## 10. Animações Proporcionais
- **Destaques e Boas-Vindas:** Preservar entradas suaves (`animate-in fade-in slide-in-from-bottom-4 duration-700`) e hover com elevação (`hover:-translate-y-1`) em cards de destaque, dashboard e onboarding.
- **Telas Operacionais, Listas, Tabelas e Painéis Admin:** Restringir transições a **`150–250ms`** sem saltos verticais ou escalas exageradas, priorizando velocidade de leitura e clique.
