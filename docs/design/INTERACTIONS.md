# Contrato de interações — Disk Jockey (best of DaisyDisk + Explorer + Finder)

Fonte de verdade visual: protótipo Open Design `dj-deepseek` final. Este ficheiro regista a
matriz de cliques/teclas que a implementação Electron tem de cumprir 1:1. UI em inglês;
nomes/dados nossos (Disk Jockey); nada de assets/marca DaisyDisk nem DaisyUI.

## Matriz de cliques

### Sunburst (DaisyDisk)
- Hover/foco num segmento → preview na sidebar + inspector (nome, path, size on disk,
  logical se sparse). Hover **não** muda a seleção.
- Clique simples em segmento-pasta → **drill into** (entrar). Clique em segmento-ficheiro →
  selecionar + preview.
- Clique no centro (buraco) → pasta pai.
- Duplo clique num segmento → abrir/reveal no Finder.
- ⌘-clique num segmento → toggle da checkbox, sem perfurar.

### Lista/tabela (Finder + Explorer)
- Clique simples → selecionar + inspecionar. **Nunca** perfurar em clique simples.
- **Duplo clique em pasta → entrar/prefurar.** Duplo clique em ficheiro → abrir
  (no mock: Quick Look + affordance Open).
- Enter = duplo clique (pasta perfura, ficheiro abre/preview). Space = Quick Look.
- Pastas com chevron + tooltip “Double-click to open”. Hint no inspector vazio a ensinar:
  “Double-click a folder to open it · In the map, click a segment to drill in”.

### Menus de contexto (clique direito, têm de abrir mesmo)
- Num item: Open, Preview, Reveal in Finder, Copy Path, Cut, Copy, Paste, Move Here,
  Trash, Delete Permanently. (Sem Collector — removido, ver secção abaixo.)
- Em espaço vazio/pasta: New ▸ (New Folder ⇧⌘N, New Text File, New from Template…),
  Paste, Move Here (⌥⌘V), separador, toggle Show Hidden Items.
- Botão **New** na toolbar (clique esquerdo) abre o mesmo submenu New.
- Criar item: aparece na pasta atual do breadcrumb, selecionado, rename inline ativo,
  tamanho 0. Esc fecha menus.

### Navegação
- Breadcrumb sempre visível: botão Up (pai), segmentos clicáveis volume/raiz → atual,
  campo de path editável (⌘L). Sincronizado com drill do sunburst e clique no centro.
- O caminho **absoluto** está sempre visível na barra tipo browser (truncado pelo meio
  quando não cabe; completo ao focar ⌘L e sempre no Copy Path). Copy Path oferece:
  Absolute, Relative to Home, Relative to Current Folder.
- ⌘↑ = pai; ⌘[/⌘] = histórico; ⌘⇧G = Go to Folder; ⌘-clique no título = ancestral path.
- Sidebar volumes/favoritos: clique simples navega.
- Pesquisa: scope This Mac / Current Folder / Current Volume (custom, sem `<select>`);
  backend `mdfind -name`/`-onlyin` cruzado com tamanhos do scan.

## Teclas (todas funcionais, mostradas nos menus/tooltips)
- ⌘← / ⌘[ = back; ⌘→ / ⌘] = forward; ⌘↑ = pai; ⌘↓ = abrir/prefurar selecionado (= Enter);
  Space = Quick Look; ↑/↓ = mover seleção; PgUp/PgDn/Home/End = saltar.
- ⌘C **e Ctrl+C** = copiar ficheiros; ⌘X **e Ctrl+X** = cortar (ficheiros dimmed);
  ⌘V **e Ctrl+V** = colar (copy); ⌥⌘V = Move Here. Em campos de texto, C/V/X são texto nativo.
- ⌘F = pesquisa; ⌘L = editar path; ⇧⌘N = New Folder; ⌃⌘N = New Text File (família Ctrl/⌘+N
  do dono: criar pelo teclado tem de funcionar); ⌘⌫ / Delete = apagar seleção (Trash direto;
  definitivo só com confirmação); Esc fecha menu/diálogo/Quick Look.
- Option+clique num segmento do breadcrumb ou numa linha = copiar o path (absoluto),
  com confirmação visível (“Path copied”).

## Modelo de seleção (sem coluna de checkboxes permanente)
- Clique = selecionar um + inspecionar. ⌘-clique = adicionar/remover. Shift-clique = intervalo.
- Checkbox só aparece na linha sob o rato e nas linhas selecionadas (estilo Explorer).
- Sem zona de staging: apagar é direto na seleção (Trash reversível; definitivo com
  confirmação a listar itens+total). Hint no inspector vazio ensina clique/⌘-clique/
  Shift-clique/duplo clique.

## Collector: REMOVIDO (decisão do dono, 2026-12-11)
Sem Collector, sem staging, sem bandeja intermédia. Seleção → Trash (direto, reversível
via Put Back/undo na app) ou Delete Permanently (modal a listar itens+total, confirmação
explícita). O atalho ⌘⌫ = Trash na seleção.

## Setas de navegação auto-explicativas
Botões com ícone **e palavra** (Back / Forward / Up), agrupados antes da pesquisa,
titles com atalho; disabled quando sem histórico/pai. Up = breadcrumb Up = centro do sunburst.

## Motion (só resposta a ação; prefers-reduced-motion = instantâneo)
Drill/pai do sunburst: segmentos florescem do centro (~240ms). Hover: anel eleva +
preview crossfade. Map↔List crossfade. Menus/diálogos fade+scale 0.98→1 (120ms).
Scan com progresso animado. Nada anima em idle — exceto o progresso enquanto lê/scan
o disco. O wow é fluidez/precisão em resposta a ações; sem truques decorativos.

## Funcionalidade mínima do protótipo
Todos os controlos funcionam no mock (máquina de estados): tema, Map/List, navegação,
breadcrumb, path edit, pesquisa+scope, sort, New (cria na árvore), linhas
(click/dblclick/Enter/Space), checkboxes hover, menus de contexto, inspector
(Open/Reveal/Copy Path/Trash/Delete), Quick Look, sidebar, gauge hover, delete direto na seleção (sem Collector),
Copy Path absoluto/relativo (home/current) sempre acessível, Scan/Rescan,
splitters reais ou removidos. Menus **fechados no load**, um de cada vez,
fecham com Esc/clique fora/escolha; `aria-expanded` sincronizado. Responsivo:
780px sem scroll horizontal da página (tabela scrolla dentro), rail ≤1000px,
inspector drawer ≤1200px, breadcrumb trunca pelo meio, sunburst escala em SVG.

## Testes de aceitação (design + implementação)
1. Lista: duplo clique em pasta entra; breadcrumb atualiza.
2. Lista: duplo clique em ficheiro abre preview.
3. Mapa: clique em segmento-pasta perfura; centro volta ao pai.
4. Clique direito em espaço vazio → New ▸ New Text File → `untitled.txt` criado,
   selecionado, a renomear.
5. Clique direito num item → menu completo abre.
6. Enter/Space/⌘↑/⌘L/⌘F funcionam.
7. Scope de pesquisa filtra resultados.
Verificar a 1440/1240/980/780px, claro+escuro, sem erros de consola.
