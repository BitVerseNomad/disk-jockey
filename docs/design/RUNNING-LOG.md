# Running log — Disk Jockey (decisões, correções e preferências do dono)

> Regra de trabalho (pedido do dono, 2026-12-11): **tudo o que o dono disser — decisão,
> correção, preferência, rejeição — entra neste ficheiro no momento em que é dito, antes
> de agir.** Em caso de dúvida entre este log e a memória da conversa (compactação),
> **ganha o log.** Nunca confiar só no contexto da sessão.

## Instruções permanentes

- UI da app em **inglês**; light + dark, tema do sistema por omissão.
- **Nunca abrir Chrome/Playwright para testar.** Verificação só com typecheck/build e a
  app Electron instalada.
- Open Design: só local via MCP; só modelos **free**, `model` explícito em cada run;
  um run de cada vez (fila). Sem subagentes esquecidos — ou inline ou com limpeza imediata.
- Sem valores `px` arbitrários de layout: tokens Tailwind v4 `@theme` / escala `rem`
  (exceções: breakpoints de media query e bordas de 1px).
- Relatório final ao dono em **português**.
- Perguntas ao dono: **UMA de cada vez** (ordem direta, 2026-12-11). Nada de rondas com
  várias perguntas nem formulários.
- Antes de trabalho de UI novo, perguntar o design system (AGENTS global) — salvo quando
  o dono já escolheu (caso atual: desenho `dj-deepseek`/DaisyDisk, ver Decisões).

## Decisões tomadas

- 2026-12-10 — Nome **Disk Jockey** em todo o lado; bundle `com.bitversenomad.diskjockey`;
  janela default 1240×800, mín. 780×520. Electron (pedido: “quero uma ui, nativa, pode ser electron”).
- 2026-12-10 — Enviar para a Lixeira ou apagar de vez sem sair da app; apagar definitivo
  com confirmação nativa. Contabilidade por blocos alocados (`st.blocks × 512`, como o
  `du`): ficheiros sparse (ex.: `Docker.raw`) não contam a dobrar.
- 2026-12-10 — Brief inicial escolheu a house style pessoal (`personal-design-system`,
  cobalt/cool/soft) — ver `BRIEF.md`.
- **Pivot de desenho (dono aprovou o `dj-deepseek`)**: o flagship OD v5 (sem design system
  bound, provado via MCP) deixa de ser a fonte; a fonte passa a ser o projeto
  **`dj-deepseek`** (“DJ proto — DeepSeek V4.1 Flash Free”, `apple-hig`, DS `apple`).
  Fluxo: o OD constrói o design → o agente implementa **1:1** na Electron quando o design
  estiver acabado/perfeito. O dono disse ao dj para replicar a DaisyDisk e pediu reforço.
- **Copiar a DaisyDisk, fio a pavio, só a UI.** Layout/interações DaisyDisk (sunburst,
  sidebar volumes/favoritos, hover preview, clique perfura, centro = pai, Collector,
  Quick Look). Nossos: nome **Disk Jockey** e os dados/conteúdo. Sem branding/logo/assets
  DaisyDisk. Em conflito entre extras de pesquisa e fidelidade DaisyDisk → **ganha DaisyDisk**.
- 2026-12-11 — Pesquisa de queixas Windows→Mac gravada em
  `docs/research/windows-switcher-finder-complaints.md`. Extras a incorporar onde não
  quebrem a linguagem DaisyDisk: pesquisa global por nome via Spotlight (`mdfind`) com
  scope; breadcrumb/Up/endereço editável; **New ▸ ficheiro** (Finder só cria pasta);
  cut/copy/paste/move estilo Windows. "Melhor dos três": DaisyDisk + Explorer + Finder.
- 2026-12-11 — Matriz de interações obrigatória em `docs/design/INTERACTIONS.md`:
  lista = clique inspeciona, **duplo clique em pasta entra**; sunburst = clique perfura;
  menus de contexto funcionais; menus New e cut-paste; atalhos completos (⌘←/→/↑/↓,
  Ctrl/⌘C·X·V); protótipo **totalmente funcional** (zero botões mortos, menus fechados
  no load); Collector auto-explicativo; sem coluna de checkboxes permanente (ver Grill Q2);
  motion só como resposta a ações, com `prefers-reduced-motion` a desligar.

## Correções do dono (não repetir)

- **“daisyui” era DaisyDisk** (app macOS de análise de disco), não a lib Tailwind. Corrigido
  ao dj e assumido pelo agente.
- **Nada de Chromes para testar** (ordem direta, repetida). Só build + Electron.
- Rejeitado no desenho anterior: linhas chip/filter, “Collector 0 KB Review”,
  “Choose folder…”, colunas não responsivas, linhas a desalinhar ao abrir inspector,
  `<select>` nativo sem estilo, pixel-art/emoji na UI, botões-ícone mortos/sem nome,
  ícones iguais na sidebar colapsada, dados mock apresentados como reais no Electron.
- Sidebar collapse é **controlado pelo utilizador** (toggle PanelLeft), nunca forçado
  pela largura por omissão; ícones da rail colapsada distintos por favorito.
- Agente foi chamado a auditar código em vez de só relayar pedidos (16:48): confirmado no
  protótipo — sem `dblclick`, sem `contextmenu`, sem ⌘←/→/↓ nem Ctrl+C/V de ficheiros,
  coluna de checkboxes permanente, Collector sem explicação, `aria-label` do sunburst errado.

## Estado atual (2026-12-11, ~16:50)

- `dj-deepseek` a correr passagens em fila no OD: (1) pesquisa Windows-switchers,
  (2) reforço “replicar DaisyDisk, só UI nossa”, (3) correção de interações,
  (4) funcionalidade total + atalhos + motion. Ficheiro ainda a mudar (v0008+, ~106 KB).
- **Implementação bloqueada** até o design estabilizar **e** passar nos testes de aceitação
  em `INTERACTIONS.md`. Depois: snapshot/diff final, implementar 1:1, rebuild, DMG assinado
  ad-hoc, instalar em `/Applications`, commit + push.
- 17:15 — passagem “funcionalidade total” (`f1249fbb`) acabou `succeeded`; auditoria ao
  código confirma handlers de `dblclick`/`contextmenu`, ⌃⌘N/⇧⌘N, Copy Path relativo e
  menus fechados no load, **mas trouxe o Collector de volta (68 menções)** por correr por
  último. Correção enviada (`6da23603`): remover Collector por completo + delete direto
  na seleção, sem regredir o resto.
- App atual no repo é a versão v5-based (com bug de layout da coluna Name da `<table>`
  por resolver) — superseded pelo pivot `dj-deepseek` se o desenho novo não a reaproveitar.

## Respostas do dono ao grill (2026-12-11)

- **Collector: FORA, para nada.** O dono não quer o conceito (nem explicado). Apagar é
  direto na seleção: Trash (reversível) ou Delete definitivo com confirmação/modal.
  Specs anteriores que mantinham Collector estão **superseded** por esta decisão.
- **Coluna de checkboxes permanente: FORA.** Shift+clique (intervalo) e ⌘-clique chegam
  para multi-select; checkbox só aparece ao selecionar/hover (“muito mais sexy”).
- **Prioridade confirmada:** fidelidade à UI DaisyDisk ganha; extras só onde não a partem.
- **Motion:** wow só como resposta a ações; nada de efeitos parados — **exceção: progresso
  enquanto lê/scan o disco**. O design deve surpreender pela positiva, sem truques (“nada
  de paneleirices”).
- **Teclado é prioritário** (acessibilidade + hábito do dono): todos os atalhos têm de
  funcionar, incluindo ⌘←/→/↑/↓, Ctrl/⌘C·X·V e família **Ctrl/⌘+N para criar ficheiro/pasta**.
- **Caminho sempre visível tipo browser** (barra de endereços): caminho absoluto onde
  estás, sempre; Option+clique copia path; Copy Path com **absoluto e relativo** —
  “indispensável”.
- Q5 (forma visual das setas Back/Forward/Up) ficou **em aberto**: o dono não sabe/não
  prioriza a forma; o comportamento de teclado é o obrigatório. Pergunta volta uma de cada vez.
- **Passagem “funcionalidade total” do dj (`running` desde 16:51): deixar correr** —
  ordem direta do dono (17:12): “deixa-o estar na vidinha dele”, sem cancelar nem stress.
  Correções vão depois (ou entram na queue dele); auditar o código quando ele acabar.
  A queue do OD é visível sem ferramenta MCP via
  `.../Open Design/.../data/runs/*/state.json` (filtrar `projectId` + `status`).
- **Waiter aprovado pelo dono (17:22):** manter waiter em background silencioso sobre a
  queue/ficheiro do dj; quando ele **acabar dentro das especificações** (auditoria aos
  testes de aceitação por código, sem Chrome), **o agente começa a implementar** na
  Electron a partir do design final. Sem o dono ter de vir perguntar se parou.

- **Sessão única no Open Design (dono, 17:52):** todo o trabalho OD do Disk Jockey acontece
  **sempre na mesma conversa** (`dj-deepseek` / `bb0fd941-…`) para o agente não perder
  contexto. Nunca criar projeto/conversa novos para este design; cada `start_run` novo
  entra nessa conversa (confirmado na run `470fee81`: mesmo `conversationId`).
- **Diagnóstico de permissões (dono: “vais tu perceber o que se está a passar”):** o storm
  de prompts é TCC do macOS + assinatura ad-hoc que muda a cada build (esquece grants) +
  scan automático à Home a tocar Desktop/Documentos/Downloads/Google Drive. Correção:
  detetar Full Disk Access (leitura de `TCC.db`), modal único de onboarding, pastas
  protegidas como “Permission needed” sem FDA em vez de walk+prompts.
- **Correção do dono (17:41, “what the fuck is this?”):** a app aberta vazia (“This folder is
  empty”, 0 itens) foi-lhe mostrada como render-check e pareceu final. Regra: **nunca
  apresentar/abrir a app para o dono sem verificar dados reais a correr no Electron**
  (scan populado em screenshot). Build+typecheck verdes não chegam; era falha de workflow
  (verificação rasa), não de modelo. Causas encontradas e corrigidas: handler
  `app:startDir` em falta no main (scan inicial nunca arrancava), override CSS `#root` em
  vez do `#app` real (janela não preenchia a altura), traffic lights reais sobre o título.

## Pendentes

- Q5 (aberta): setas Back/Forward/Up — rotuladas com palavra, ou só ícones com tooltip?
  (Uma pergunta de cada vez; recomendação atual: palavra visível.)
