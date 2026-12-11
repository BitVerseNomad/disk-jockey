# Brief — diskspace (2026-12-10)

## Nas palavras do dono

- "make me a simple tool to see where i am ocupying disk space" (2026-12-10)
- "i want to be able to send files to trash or permanently delete them" (2026-12-10)
- "pera pera, quero uma ui, nativa, pode ser electron" (2026-12-10)

## Sistema de design escolhido

House style pessoal (skill `personal-design-system`), escolhido pelo dono
em 2026-12-10 na pergunta sobre sistema de design. Knobs por omissão:
`data-brand=cobalt`, `data-neutral=cool`, `data-radius=soft`,
densidade comfortable, fonte de sistema. Tokens copiados de
`references/tokens-template.css` para `renderer/tokens.css` sem alterações.

## Tarefas principais

1. Quando abro a app, quero ver o que está a ocupar o disco, da maior
   pasta para a mais pequena, e poder entrar nas pastas.
   Passos: abrir → ver lista ordenada → clicar numa pasta para entrar. (3 ações)
2. Quando encontro tralha, quero mandá-la para a Lixeira ou apagá-la de
   vez sem sair da app.
   Passos: selecionar itens → botão na barra de seleção → confirmar (só no apagar).

## Onde e como usa

Janela de desktop no macOS, aberta quando o disco aperta ("quick look"),
não está aberta todo o dia.

## Stack

Electron com HTML/CSS/JS puro (sem React/shadcn): ferramenta pessoal
pequena e descartável, exceção 3 do skill (não-React: tokens + CSS puro).
A analisar blocos alocados (`st.blocks × 512`, como o `du`), não tamanhos
lógicos — ficheiros sparse (ex.: `Docker.raw`, 1 TB lógico / 30 GB reais)
não contam a dobrar.
