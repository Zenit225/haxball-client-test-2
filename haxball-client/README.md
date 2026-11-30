# HaxBall Performance Client — fase 1 (spike)

Launcher Tauri 2 + WebView2 que abre o HaxBall oficial (https://www.haxball.com/play) com um
medidor de desempenho injetado. **Não altera física, rede, regras nem teclas.**

## Estado honesto desta fase
Escrito sem acesso a Windows nem ao HaxBall real: **nada aqui foi compilado ou testado fora de
uma simulação do script de medição.** O objetivo da fase 1 é descobrir, na sua máquina, o que
funciona. Pontos a confirmar no primeiro build:

1. `initialization_script_for_all_frames` compila na versão do Tauri resolvida? (Se não: atualize o
   Tauri 2; se o método não existir, avise — o plano B é abrir direto a URL do iframe do jogo,
   que dá para descobrir com F12.)
2. O medidor aparece dentro da sala? (O jogo roda num iframe; o script só ativa onde há `<canvas>`.)
3. O download do relatório (F10) funciona no WebView2? Se não, o JSON também vai para a área de
   transferência e para o console.
4. Trocar o modo de renderização exige reiniciar o app (o WebView2 reaproveita o ambiente).

## Gerar o .exe
**Opção A — GitHub Actions (não precisa instalar nada):** suba esta pasta num repositório,
rode o workflow *build-windows* e baixe o artefato (instalador NSIS + .exe).

**Opção B — local (Windows):** instale Node 20+, Rust (rustup) e o WebView2 Runtime (já vem no
Windows 11). Depois:
```
npm install
npm run icons      # gera src-tauri/icons a partir de app-icon.png
npm run build      # saída em src-tauri/target/release/bundle/nsis/
```
`npm run dev` roda em modo desenvolvimento.

## Como medir antes/depois
1. Abra o app, escolha **Padrão**, clique em *Jogar HaxBall*, entre numa sala.
2. **F10** inicia a gravação, jogue ~60 s, **F10** encerra e salva `hpc-report-*.json`.
3. Feche o app, abra de novo com **Sem limite de FPS / sem V-Sync**, repita.
4. Compare `summary` (fps médio, 1% low, p99 e desvio do frame time, picos) e `inputSummary`.

Mande os dois JSONs e eu comparo. **F9** oculta o medidor, **F12** abre o DevTools.

### O que a "latência de entrada" mede (e não mede)
Tempo entre o evento de tecla e o próximo quadro desenhado, dentro do navegador. Não inclui o
tempo de resposta do monitor, o pipeline da GPU depois do quadro nem a rede. Para latência
"clique-até-fóton" de verdade é preciso hardware externo (câmera de alta velocidade ou LDAT).

## Segurança
- A janela do jogo (conteúdo remoto) não tem acesso ao IPC do Tauri; só o launcher tem.
- O script injetado é somente leitura e não faz requisições de rede.
- O jogo usa perfil de dados próprio (`game-profile`), então login e configurações do HaxBall
  ficam salvos entre sessões e separados do launcher.

## Estrutura
```
ui/            launcher (HTML/CSS/JS puros, sem build)
inject/        scripts injetados no jogo (diagnostics.js)
src-tauri/     núcleo Rust (janela, argumentos do WebView2)
.github/       workflow que gera o .exe
```
