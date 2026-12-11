# Pesquisa — queixas de quem vem do Windows (Finder/Explorer) e o que implementar no Disk Jockey

Data: 2026-12-11 · Âmbito: fóruns/Reddit/Stack Exchange + documentação oficial Apple/Microsoft/DaisyDisk.  
Método: algumas páginas de fórum devolveram 403/vazio ao fetch direto neste ambiente; nesses casos as citações são os snippets indexados (Ecosia) dos threads, mais as páginas oficiais equivalentes. Onde a afirmação é “o DaisyDisk não tem X”, a leitura foi: não consta no guia oficial v4/atalhos consultado (não é prova de ausência absoluta na app).

## Resumo executivo

As queixas repetidas de switchers Windows→Mac, úteis para um analisador de disco, são quatro:

1. **Pesquisa em todo o disco confusa/lenta no Finder** — scope por omissão na pasta atual, mistura nome/conteúdo, índice Spotlight opaco.
2. **Navegação por caminho fraca** — sem breadcrumb sempre visível por omissão; ir ao pai/raiz exige atalhos escondidos (⌘↑, ⌘-click no título, path bar opt-in).
3. **Não dá para criar um ficheiro novo vazio no sítio** — Finder só cria pasta; “novo ficheiro de texto” no Windows é reflexo básico.
4. **Cut/paste de ficheiros não é Ctrl+X/Ctrl+V** — no Finder é copiar (⌘C) e depois “Move Item Here” (⌥⌘V), pouco descobrível.

O DaisyDisk já cobre bem a navegação visual (sunburst: apontar pré-visualiza na sidebar, clicar perfura, centro volta ao pai), volumes/favoritos com gauges, preview Quick Look e apagar com segurança. **Não documenta**: pesquisa global por nome, barra de endereços/breadcrumb editável sempre visível, `New ▸` com ficheiros/templates, nem cut/copy/paste/move como file manager. É aí que o Disk Jockey pode diferenciar-se sem fugir ao papel de analisador de disco.

---

## 1) Pesquisa em todo o disco (filesystem search)

### Queixa

No Finder, pesquisar “no Mac todo” depende de scope/indexação e nem sempre encontra por nome rapidamente; há threads recorrentes a queixar-se da pesquisa e a sugerir reconstruir o índice Spotlight.

- Reddit r/mac — “Why is finder search so terribly bad???” (2024): respostas apontam para corrigir o índice Spotlight; https://www.reddit.com/r/mac/comments/1bktyq0/why_is_finder_search_so_terribly_bad/
- No conjunto de threads recolhidos (r/MacOS, r/mac) repete-se o padrão: a pesquisa na pasta atual vs “This Mac” não é óbvia para quem vem do Explorer (onde pesquisar dentro de “This PC”/Home é direto). Ex.: https://www.reddit.com/r/MacOS/comments/1riyhoi/ , https://www.reddit.com/r/mac/comments/1k3j4ms/ , https://www.reddit.com/r/mac/comments/sg4alh/finder_search_is_practically_useless/

### Factos técnicos

- O caminho rápido nativo no macOS **não é `find`**: é o índice Spotlight, acessível por `mdfind` (e pela API `NSMetadataQuery`). Nesta máquina: `/usr/bin/mdfind -help` expõe `-name` (só nome), `-onlyin <dir>` (limitar à pasta), `-count`, `-live`, `-0`. Medição local anterior: `mdfind -name "diskspace-app"` ≈ 0,08 s. O `find` existe, mas atravessa o filesystem (lento, sujeito a permissões e a loops) — deve ficar como fallback, não como motor principal.
- Fonte Apple (atalhos/busca): ⌘F arranca pesquisa Spotlight na janela Finder; Spotlight global é ⌘Space. https://support.apple.com/en-us/102650

### DaisyDisk já tem?

Não documenta pesquisa por nome em todo o disco. A navegação documentada é sunburst + lista lateral da pasta atual, com centro = pai e histórico ⌘[/⌘]. Os atalhos oficiais não incluem nenhum “procurar ficheiro no disco”. Fontes: https://daisydiskapp.com/guide/4/en/UnderstandingSunburst/ · https://daisydiskapp.com/guide/4/en/Hotkeys/

### Implementável no Disk Jockey?

**Sim — diferenciador principal.**

- Campo de pesquisa com **scope explícito**: `This Mac` · `Current folder` · `Current volume`.
- Backend no processo principal: `mdfind -name <termo>` (e `-onlyin` para folder/volume); resultados trafegam como paths.
- Cruzar com a árvore já scanned para mostrar **size on disk / kind / modified** e ordenar por tamanho; Enter/reveal move a seleção no sunburst/tabela e abre o inspector.
- Fallback honesto: se o índice Spotlight não encontrar (pasta não indexada), mostrar “sem resultados no índice” + ação opcional de pesquisa profunda na árvore scanned.

---

## 2) Navegação por pastinhas: breadcrumb, pai, raiz, escrever o caminho

### Queixa

Quem vem do Explorer espera a barra de endereços com migalhas clicáveis, botão **Up** (um nível) e endereço editável (Ctrl+L/Alt+D) para saltar para a raiz ou colar um caminho. No Finder, por omissão, isso não está visível: a path bar é opt-in e o “pai” está escondido em atalhos.

- Reddit r/MacOS — transição Windows→Mac e estranheza com navegação/path: https://www.reddit.com/r/MacOS/comments/1dnbpk8/people_coming_from_windows_to_mac_what_were_the/ · https://www.reddit.com/r/macapps/comments/1vpzset/
- Reddit r/MacOS — copiar/colar caminho é um reflexo do Windows (Ctrl+L) que no Mac não existe igual: https://www.reddit.com/r/MacOS/comments/qognid/can_you_copy_and_paste_path_on_finder/ ; workaround citado: Shift+⌘G (Go to Folder) e colar o path: https://www.reddit.com/r/MacOS/comments/1iw8iee/any_way_to_add_the_thing_i_find_macos_lacking/

### Factos (Apple/Microsoft)

- Finder: mostrar/esconder path bar é **Option+⌘P**; ir à pasta que contém a atual é **⌘↑**; ⌘-click no título mostra as pastas ancestrais; Go to Folder é **Shift+⌘G** e aceita pathname (barra inicial = topo, `~` = home). Ou seja: a funcionalidade existe, mas está atrás de atalhos/menus, não é uma barra de endereços sempre visível. Fontes: https://support.apple.com/en-us/102650 · https://support.apple.com/en-gb/guide/mac-help/mchlp1236/mac
- Explorer (Microsoft): o botão **Up** fica “à esquerda da address bar”; há Cut/Paste na ribbon e no menu de contexto; Quick access/Nav pane à esquerda. Fonte: https://support.microsoft.com/en-us/windows/experience/fileexplorer/file-explorer-in-windows

### DaisyDisk já tem?

Parcialmente, por outra via: clicar no **centro** do sunburst volta à pasta pai; ⌘↑ também; histórico ⌘[ / ⌘]; ⌘-click mostra em Finder. Está documentado em UnderstandingSunburst/Hotkeys (links acima). **Não** documenta breadcrumb clicável com todos os ancestrais nem campo de endereço editável.

### Implementável no Disk Jockey?

**Sim — barato e de alto valor percebido.**

- Breadcrumb **sempre visível** acima do sunburst/tabela: volume/raiz → cada pasta; cada migalha clicável; botão **Up** à esquerda; último elemento em campo editável (⌘L foca; Enter navega para path colado, com `~` resolvido).
- Manter também: centro do sunburst = pai (paridade DaisyDisk), ⌘↑ = pai, ⌘[/⌘] = histórico.
- Botão/ação **Copy Path** (⌥⌘C estilo Finder) no inspector e no contexto.

---

## 3) Criar ficheiro novo (não só pasta) — o detalhe do Windows

### Queixa

“Right-click → New → Text Document” é reflexo de quem vem do Windows. No Finder **não há comando nativo para criar um ficheiro vazio** na pasta atual: só **New Folder**. Quem precisa recorre a abrir a app (TextEdit) e gravar, a `touch` no Terminal, a Automator/Quick Actions ou a apps de terceiros (“New File Menu”).

- Reddit r/MacOS (2024): “Why can I still not right-click within a folder and have a contextual menu to create the best way to ‘new file’ like in Windows” + queixa de não conseguir cortar ficheiros: https://www.reddit.com/r/MacOS/comments/198lz1g/why_can_i_still_not_rightclick_within_a_folder/
- Reddit r/MacOS (2022): “Can I really not simply create a text file in a folder without a workaround?” — respostas: `touch` no terminal ou pastas em vez de ficheiros: https://www.reddit.com/r/MacOS/comments/tvrcr8/can_i_really_not_simply_create_a_text_file_in_a/
- Ask Different: “How to create a text file in a folder” (workaround TextEdit + Option-drag): https://apple.stackexchange.com/questions/84309/how-to-create-a-text-file-in-a-folder · “How do I create files in Finder without Terminal?”: https://apple.stackexchange.com/questions/12188/how-do-i-create-files-in-finder-without-terminal · “Right-click, create a new text file. How?” (Automator/Finder bug 10.7/10.8): https://apple.stackexchange.com/questions/94755/right-click-create-a-new-text-file-how · “What is a quick way to create a new blank file in Lion?”: https://apple.stackexchange.com/questions/41250/what-is-an-quick-way-to-create-a-new-blank-file-in-lion
- Fórum MPU (2024): pedido de opção nativa no menu Finder para criar texto, com recurso a “New File Menu”: https://talk.macpowerusers.com/t/native-mac-way-to-create-text-files-via-finder-menu/36474

### Factos (Apple/Microsoft)

- Apple: o Finder cria **pasta** com File > New Folder / **Shift+⌘N** (“Create a new empty folder”). Não há equivalente “new empty file” na lista oficial de atalhos. Fonte: https://support.apple.com/en-us/102650 · https://support.apple.com/en-gb/guide/mac-help/mh26885/mac
- Microsoft (Explorer/Shell): o submenu **New** traz por omissão Folder/Shortcut e é **extensível por tipo de ficheiro** via subchave `ShellNew`, com quatro métodos: `Command` (executa uma app/wizard), `Data` (cria ficheiro com bytes), `FileName` (copia um template) e `NullFile` (cria ficheiro vazio). Fonte primária: https://learn.microsoft.com/en-us/windows/win32/shell/context (“Extending the New Submenu”)

### DaisyDisk já tem?

Não documenta nenhum comando de criação (pasta/ficheiro) — o fluxo documentado é analisar, pré-visualizar e apagar/mover para a Collector/Trash. Fontes: guia v4 (Hotkeys/TipsAndTricks) acima; Tips: https://daisydiskapp.com/guide/4/en/TipsAndTricks/

### Implementável no Disk Jockey?

**Sim — e é literalmente portátil do modelo ShellNew.**

Menu **New ▸** na pasta atual (toolbar + menu de contexto da pasta), com criação inline e seleção do item novo:

- **New Folder** (Shift+⌘N) — paridade Finder.
- **New Text File** (`.txt` vazio; o `NullFile` do Windows).
- **New from Template…** — pasta de templates da app (`~/Library/Application Support/Disk Jockey/Templates/`); copiar o template escolhido (o `FileName` do Windows). Sem templates: só texto/pasta.
- Fora de scope inicial: `Command` estilo ShellNew (wizard de outra app) — demasiado Explorer; templates simples chegam.

Nota de âmbito: isto faz do Disk Jockey também um mini file-manager na pasta em análise. Faz sentido porque o utilizador já está naquela pasta a triar espaço; manter as criações atrás do menu New/contexto, sem poluir o fluxo principal.

---

## 4) Cut / Copy / Paste / Move — muscle memory do Windows

### Queixa

No Windows é Ctrl+X (cortar) → navegar → Ctrl+V (colar/move). No Finder, ⌘X corta texto mas **não ficheiros**: copia-se com ⌘C e move-se com **Option+⌘V** (“Move Item Here”), que quase ninguém descobre por si.

- Reddit r/MacOS (2026): “If mac allows to cut (command+x) and paste text, why doesn’t it work for files?” — respostas: é ⌘⇧V/⌥⌘V: https://www.reddit.com/r/MacOS/comments/1s27gay/if_mac_allows_to_cut_command_x_and_paste_text_why/
- Reddit r/MacOS: “Tricks and tips to MOVE files in Finder” — mito/atalho ⌘⌥V: https://www.reddit.com/r/MacOS/comments/1t1ved0/tricks_and_tips_to_move_files_in_finder_app/
- Reddit r/MacOS: pedido de Cmd+X para mover como no Windows (script Hammerspoon): https://www.reddit.com/r/MacOS/comments/1wkqkm8/anyone_interested_in_a_cut_function_using_cmdx/
- Reddit r/macbookair (2026): “On Windows it’s Ctrl+X and Ctrl+V. On Mac there’s no normal Cut command for files in Finder”: https://www.reddit.com/r/macbookair/comments/1xdxh24/switched_from_windows_to_mac_and_honestly_what/
- Apple confirma o modelo real: **Option+⌘V** = “Move the files in the Clipboard from their original location to the current location”; ⌘C/⌘V também funcionam para ficheiros no Finder. Fonte: https://support.apple.com/en-us/102650

### DaisyDisk já tem?

Não como file manager: tem Collector (juntar para apagar) e apagar/mover para a Trash, com stoppers de segurança. Não documenta copiar/mover ficheiros entre pastas. Fontes: https://daisydiskapp.com/guide/4/en/DeletingFiles/ · Hotkeys acima.

### Implementável no Disk Jockey?

**Sim, com cuidados** (é escrita no disco, não só leitura):

- ⌘X/⌘C copiam paths para clipboard interno; ⌘V cola (copy) e **⌥⌘V move**; ⌘X seguido de ⌘V também move (muscle memory Windows) — sinalizar no menu com o atalho.
- Colisões: diálogo com **Keep Both / Replace / Skip** (Replace só com confirmação); mover entre volumes = copy+delete com progresso.
- Undo (⌘Z) para a última operação enquanto for reversível; nunca apagar origens se a cópia falhar a meio.
- Manter Trash/delete definitivo como já existe (confirmação nativa para delete definitivo).

Prioridade abaixo de pesquisa/breadcrumb/New: é a feature com mais risco (perda de dados), portanto só depois do núcleo sunburst/search estar sólido, e com testes de colisão/move entre volumes.

---

## 5) Detalhes pequenos do Explorer que o Mac complica (ou esconde)

| Detalhe Windows | Evidência | Estado no Mac/DaisyDisk | Disk Jockey |
|---|---|---|---|
| Address bar sempre visível, com **Up** à esquerda | Microsoft Support (File Explorer): “Select the Up arrow from the navigation buttons available to the left of the address bar.” https://support.microsoft.com/en-us/windows/experience/fileexplorer/file-explorer-in-windows | Finder: path bar opt-in (⌥⌘P); DaisyDisk: clicar no centro ou ⌘↑ = pai, sem breadcrumb. | **Fazer**: breadcrumb + Up sempre visível (ver §2). |
| Endereço editável (Ctrl+L) / colar caminho | Reddit: expectativa Ctrl+L e colar path; workaround Shift+⌘G. https://www.reddit.com/r/MacOS/comments/qognid/can_you_copy_and_paste_path_on_finder/ | Finder: Go to Folder (Shift+⌘G) aceita pathname/`~`. | **Fazer**: campo editável com ⌘L, `~` resolvido, Enter navega. |
| New ▸ (pasta, atalho, texto, zip…) extensível | Microsoft Learn `ShellNew` (NullFile/FileName/Data/Command). https://learn.microsoft.com/en-us/windows/win32/shell/context | Finder: só New Folder (Shift+⌘N). DaisyDisk: sem criação documentada. | **Fazer**: New ▸ Folder/Text/Template (ver §3). |
| Cut/Paste/Move na ribbon/contexto | Microsoft Support: Cut → navegar → Paste move a localização. | Finder: ⌥⌘V escondido; DaisyDisk: Collector/delete, não move entre pastas. | **Fazer com cuidado** (ver §4). |
| Mostrar extensões de ficheiro | Microsoft Support: View > Show > File name extensions. | Finder esconde por omissão (preferência global); DaisyDisk mostra nomes no mapa/sidebar. | **Fazer barato**: tabela/inspector mostram sempre a extensão real; sem toggle global novo. |
| Mostrar hidden items | Microsoft Support: View > Show > Hidden items. | Finder: ⌘⇧. escondido; DaisyDisk: itens restritos a roxo + “hidden space” virtual. | **Fazer barato**: toggle “Show hidden” na tabela (o scan já os vê); manter aviso de restrito. |
| Checkboxes de seleção de itens | Microsoft Support: View > Show > Item check boxes. | Disk Jockey (design atual v5) já usa checkbox = selecionar, clique = inspecionar. | **Já está** no desenho atual; manter. |
| Pesquisa no PC/cloud a partir do Home | Microsoft Support: “search from File Explorer Home”. | Finder: scope ambíguo (§1); DaisyDisk: sem pesquisa global documentada. | **Fazer**: scope explícito This Mac/Folder/Volume sobre `mdfind` (§1). |
| Preview com Space (Quick Look) | — | **DaisyDisk já tem** (Space/right-click Preview, plugins Quick Look). https://daisydiskapp.com/guide/4/en/Previewing/ | Manter paridade; não reinventar. |
| Volumes com gauge de espaço, favoritos com estrela | — | **DaisyDisk já tem**: overview com gauges, scan por volume/pasta, drag-drop, star folders. https://daisydiskapp.com/guide/4/en/DisksOverview/ | Copiar no desenho DaisyDisk; não é diferenciador. |

---

## 6) O que o DaisyDisk já resolve (não reinventar)

Do guia oficial v4:

- **Sunburst**: pétalas proporcionais ao tamanho físico (não lógico), ordenadas por tamanho; apontar mostra conteúdo na sidebar; clicar perfura; **centro volta ao pai**; objetos demasiado finos são consolidados (“smaller objects”). https://daisydiskapp.com/guide/4/en/UnderstandingSunburst/
- **Overview**: todos os volumes com gauges (verde ≥ metade livre, vermelho = ação), espaço restante, scan de disco/pasta, drag-drop a partir do Finder, pastas favoritas com estrela. https://daisydiskapp.com/guide/4/en/DisksOverview/
- **Precisão**: calcula tamanho físico; bundles/pacotes como objetos sólidos expansíveis; atualiza o mapa ao apagar na app (mas não segue mudanças externas no Finder). https://daisydiskapp.com/guide/4/en/TipsAndTricks/
- **Preview**: Quick Look embutido (Space ou botão direito), com plugins do sistema. https://daisydiskapp.com/guide/4/en/Previewing/
- **Segurança/espaço escondido** (homepage/guia): APFS snapshots, purgeable/hidden space, outros volumes, cloud storage, scan como administrador, itens restritos visíveis. https://daisydiskapp.com/

Conclusão: copiar o **modelo de interação** (sunburst + sidebar + volumes/favoritos + centro=pai + preview), não a marca/assets; e acrescentar por cima as quatro alavancas acima (pesquisa `mdfind` com scope, breadcrumb/Up/endereço editável, New ▸ texto/templates, cut/copy/paste/move seguro).

## Prioridade recomendada para o Disk Jockey

1. **Breadcrumb + Up + endereço editável** (§2) — barato, resolve “ir à raiz/pai” de imediato.
2. **Pesquisa global por nome via `mdfind`** com scope e resultados ordenáveis por tamanho (§1) — o diferenciador com mais peso vs Finder e DaisyDisk.
3. **New ▸ Folder / Text File / Template** (§3) — o “impossível” do Finder, trivial com o modelo `ShellNew`.
4. **Cut/Copy/Paste/Move seguro** (§4) — mais valiosa para switchers, mas a mais arriscada; fazer depois de 1–3, com undo/colisões tratados.
5. Baratos: extensões sempre visíveis, toggle hidden, copy-path/reveal (reveal ⌘‑click já é paridade DaisyDisk).

## Fontes consultadas

- Apple — Mac keyboard shortcuts (New Folder, Move Item Here, path bar, Go to Folder, ⌘↑): https://support.apple.com/en-us/102650
- Apple — Go directly to a specific folder (pathname, `/` topo, `~` home): https://support.apple.com/en-gb/guide/mac-help/mchlp1236/mac
- Apple — Organise files with folders (File > New Folder): https://support.apple.com/en-gb/guide/mac-help/mh26885/mac
- Microsoft — File Explorer in Windows (Up arrow, Cut/Paste, search, extensions/hidden/checkboxes): https://support.microsoft.com/en-us/windows/experience/fileexplorer/file-explorer-in-windows
- Microsoft Learn — Extending Shortcut Menus / New submenu (`ShellNew`: NullFile/FileName/Data/Command): https://learn.microsoft.com/en-us/windows/win32/shell/context
- DaisyDisk User Guide v4 — DisksOverview, UnderstandingSunburst, Previewing, TipsAndTricks, Hotkeys, DeletingFiles: https://daisydiskapp.com/guide/
- Reddit: r/mac 1bktyq0 (Finder search), r/MacOS 198lz1g (New file + cut), r/MacOS tvrcr8 (create text file), r/MacOS 1s27gay/1t1ved0/1wkqkm8 (move files), r/macbookair 1xdxh24 (Ctrl+X expectation), r/MacOS qognid/1iw8iee (path Ctrl+L / Shift+⌘G)
- Ask Different (Stack Exchange): 84309, 12188, 94755, 41250 (criar ficheiro de texto/vazio no Finder)
- Local: `/usr/bin/mdfind -help` (`-name`, `-onlyin`, `-count`, `-live`, `-0`); `mdfind -name "diskspace-app"` ≈ 0,08 s nesta máquina.
