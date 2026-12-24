# Nexus Land

Tower defense sci-fi no navegador.

```bash
npm install      # uma vez
npm run dev      # joga em http://localhost:5566
npm test         # regras, save e mapas
npm run balance  # taxa de vitória do jogador automático em cada setor
npm run build    # versão final em dist/
```

- `src/sim/`: regras da partida, sem desenho nem som. Balanceamento em `data.js`, mapas em `maps.js`, efeitos em `effects.js`.
- `src/game/`: o jogo (PixiJS para a batalha, HTML e CSS para a interface). Partida em `battlefield.js` e `ui.js`; início, mapa, árvore, ajuda e fim em `screens.js` e `tree.js`.
- `src/save.js`: progresso salvo no navegador, com conversão dos saves antigos.
- `tools/art/`: modelos em 3D que geram as imagens de `public/art` (`npm run art`, usa o Chrome ou o Edge instalado). `npm run art setor-3` refaz só uma imagem.
- `tools/fotos.mjs`: abre o jogo num navegador escondido, para testar e fotografar telas.
- `tools/audio/`: composição da trilha. Origem dos efeitos em `public/audio/CREDITOS.md`.

## Publicação

Tudo que entra na `main` vai para o ar sozinho: o GitHub testa, compila e publica (`.github/workflows/publicar.yml`). Se um teste falhar, o site antigo continua no ar.

Em Settings > Pages, a opção Source precisa estar em **GitHub Actions** e o domínio em `nexus.landlabs.com.br`.
