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
- `src/game/`: jogo novo (PixiJS para a batalha, HTML e CSS para a interface).
- `src/classic/`: versão anterior, com os 10 setores, usando as mesmas regras e o mesmo save. Abre em `/classico.html`.
- `tools/art/`: modelos em 3D que geram as imagens de `public/art` (`npm run art`, precisa do Playwright).
- `tools/audio/`: composição da trilha. Origem dos efeitos em `public/audio/CREDITOS.md`.

O site publicado precisa da pasta `dist/`. Os arquivos da raiz sozinhos não rodam.
