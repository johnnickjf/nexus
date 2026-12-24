window.GameScene = class GameScene {
  constructor() {
    this.world = null;
    this.speedMultiplier = 1;
    this.paused = false;
    this.floatingTexts = [];
    this.fx = new ClassicFx();
    this.hudSystem = null;
    this.exitRequested = false;
  }

  // Atalhos de leitura: o estado da partida mora em World.
  get mapData() { return this.world && this.world.map; }
  get mode() { return this.world ? this.world.mode : 'normal'; }
  get gameTime() { return this.world ? this.world.time : 0; }

  enter() {

  }

  startMap(mapData, mode) {
    this.world = new World({ mapId: mapData.id, mode, tree: SAVE.get().tree });
    this.speedMultiplier = 1;
    this.paused = false;
    this.hudSystem = new HudSystem();
    this.floatingTexts = [];
    this.fx = new ClassicFx();
    this.exitRequested = false;
  }

  text(str, x, y, color) { this.floatingTexts.push(new FloatingText(str, x, y, color)); }

  update(dt) {
    if (this.exitRequested || this.world.result || this.paused) return;
    const effDt = dt * this.speedMultiplier;
    this.world.advance(effDt);
    this.fx.tick(effDt);
    this.world.drain().forEach(e => this.onEvent(e));
    for (let i = this.floatingTexts.length - 1; i >= 0; i--) {
      this.floatingTexts[i].tick(effDt);
      if (this.floatingTexts[i].dead) this.floatingTexts.splice(i, 1);
    }
  }

  onEvent(e) {
    const C = DATA.COLORS, sfx = AUDIO.sfx;
    const midX = DATA.VIRTUAL_WIDTH / 2, midY = DATA.VIRTUAL_HEIGHT / 2;
    switch (e.type) {
      case 'shot': sfx[e.tower.type + 'Shot'](); break;
      case 'explosion':
        if (e.source === 'nova') sfx.explosion();
        this.fx.explosion(e.x, e.y, e.radius, C[e.source], e.source === 'ice' ? 0.35 : 0.45);
        break;
      case 'hit':
        if (e.crit) this.text('CRIT', e.enemy.x, e.enemy.y - e.enemy.size - 14, '#ffff88');
        break;
      case 'kill':
        sfx.enemyDeath();
        this.fx.death(e.enemy);
        this.text(`+${e.reward} ◈`, e.enemy.x, e.enemy.y - 6, C.gold);
        break;
      case 'coreHit':
        sfx.coreHit();
        this.text(`-${e.damage} CORE`, midX, 90, C.danger);
        break;
      case 'waveStart': sfx.waveStart(); break;
      case 'waveClear':
        SAVE.addStars(e.stars);
        sfx.waveClear();
        this.text(`+${e.stars} ✦`, midX, midY - 60, C.gold);
        this.text(`+${e.coins} ◈ wave clear`, midX, midY - 30, C.rail);
        break;
      case 'victory':
        SAVE.markMapComplete(this.mapData.id);
        SAVE.addStars(e.stars);
        sfx.victory();
        break;
      case 'defeat': sfx.defeat(); break;
      case 'build': case 'move': sfx.place(); break;
      case 'upgrade': sfx.upgrade(); break;
      case 'sell': sfx.sell(); break;
    }
  }

  render(ctx) {

    RENDER.clear(ctx, DATA.COLORS.bg);

    this.renderGameArea(ctx);

    if (!this.mapData) return null;

    const w = this.world;
    const state = {
      mapName: w.map.name, mapData: w.map, wave: w.wave, totalWaves: w.totalWaves,
      waveState: w.waveState, waveBreakLeft: w.breakLeft,
      coreHp: w.coreHp, coreMaxHp: w.coreMaxHp, coins: w.coins, stars: SAVE.get().stars,
      speed: this.speedMultiplier, paused: this.paused,
      isFree: slot => w.isFree(w.map.slots.indexOf(slot)),
      repositionsLeft: w.repositionsLeft, undo: w.undo, time: w.time
    };

    this.hudSystem.render(ctx, state);

    const action = this.hudSystem.consumeAction();
    if (action) this.processHudAction(action);

    this.handleClicks();
    this.handleRightClick();

    if (this.exitRequested) return { action: 'exit' };
    if (this.world.result === 'victory') return { action: 'victory' };
    if (this.world.result === 'defeat') return { action: 'gameOver' };
    return null;
  }

  renderGameArea(ctx) {
    if (!this.mapData) return;

    ctx.save();
    ctx.beginPath();
    ctx.rect(0, 56, DATA.VIRTUAL_WIDTH, DATA.VIRTUAL_HEIGHT - 56 - 100);
    ctx.clip();

    RENDER.gridBackground(ctx, this.gameTime);

    this.renderPath(ctx);

    this.renderSlots(ctx);

    this.renderCore(ctx);

    const w = this.world;
    w.towers.forEach(t => t.render(ctx));
    w.enemies.forEach(e => e.render(ctx));
    this.fx.renderDeaths(ctx);
    w.projectiles.forEach(p => p.render(ctx));
    this.fx.renderExplosions(ctx);
    this.floatingTexts.forEach(t => t.render(ctx));

    ctx.restore();
  }

  renderPath(ctx) {
    const path = this.mapData.path;

    ctx.save();
    ctx.strokeStyle = DATA.COLORS.pathFill;
    ctx.lineWidth = 38;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(path[0].x, path[0].y);
    for (let i = 1; i < path.length; i++) ctx.lineTo(path[i].x, path[i].y);
    ctx.stroke();

    ctx.strokeStyle = DATA.COLORS.pathEdge;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(path[0].x, path[0].y);
    for (let i = 1; i < path.length; i++) ctx.lineTo(path[i].x, path[i].y);
    ctx.stroke();

    ctx.strokeStyle = DATA.COLORS.rail;
    ctx.globalAlpha = 0.25;
    ctx.lineWidth = 0.6;
    ctx.setLineDash([8, 12]);
    ctx.lineDashOffset = -this.gameTime * 30;
    ctx.beginPath();
    ctx.moveTo(path[0].x, path[0].y);
    for (let i = 1; i < path.length; i++) ctx.lineTo(path[i].x, path[i].y);
    ctx.stroke();
    ctx.restore();
  }

  renderSlots(ctx) {
    const mouse = INPUT.getMouse();
    const inMoveMode = this.hudSystem.moveMode;
    const pulse = 0.5 + 0.5 * Math.sin(this.gameTime * 5);
    const touchMode = INPUT.isTouch();
    // Hover detection radius: larger on touch so the finger doesn't need to be precise
    const hoverR = touchMode ? 30 : 20;

    this.mapData.slots.forEach((slot, i) => {
      if (!this.world.isFree(i)) return;

      const hovered = MATH_UTILS.pointInCircle(mouse.x, mouse.y, slot.x, slot.y, hoverR);
      const canPlace = this.hudSystem.selectedTowerType !== null;

      let strokeColor, fillColor, dotColor, radius = 14;
      if (inMoveMode) {
        strokeColor = hovered ? DATA.COLORS.sniper : DATA.COLORS.gold;
        fillColor   = hovered ? '#201a06' : 'transparent';
        dotColor    = hovered ? DATA.COLORS.sniper : DATA.COLORS.gold;
      } else if (canPlace && touchMode) {
        // On touch: highlight ALL available slots so the player knows where to tap
        strokeColor = hovered ? DATA.COLORS.rail : DATA.COLORS.borderHover;
        fillColor   = hovered ? '#0d1a18' : '#0a0f1c';
        dotColor    = DATA.COLORS.rail;
      } else {
        strokeColor = (hovered && canPlace) ? DATA.COLORS.rail : DATA.COLORS.borderStrong;
        fillColor   = (hovered && canPlace) ? '#0d1a18' : 'transparent';
        dotColor    = (hovered && canPlace) ? DATA.COLORS.rail : DATA.COLORS.textDim;
      }

      ctx.save();
      if (inMoveMode) {
        ctx.globalAlpha = hovered ? 1 : 0.5 + 0.3 * pulse;
        if (hovered) { ctx.shadowColor = DATA.COLORS.sniper; ctx.shadowBlur = 12; }
      } else if (canPlace && touchMode && !hovered) {
        // Gentle pulse on all available slots to draw attention
        ctx.globalAlpha = 0.55 + 0.35 * pulse;
      }
      ctx.strokeStyle = strokeColor;
      ctx.fillStyle   = fillColor;
      ctx.lineWidth   = (inMoveMode || (canPlace && touchMode)) ? 1.4 : 0.8;
      ctx.setLineDash(inMoveMode ? [4, 2] : [3, 3]);
      ctx.beginPath();
      ctx.arc(slot.x, slot.y, radius, 0, Math.PI * 2);
      if (fillColor !== 'transparent') ctx.fill();
      ctx.stroke();
      ctx.restore();

      ctx.save();
      if (inMoveMode) ctx.globalAlpha = hovered ? 1 : 0.5 + 0.3 * pulse;
      ctx.fillStyle = dotColor;
      ctx.beginPath();
      ctx.arc(slot.x, slot.y, 1.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    });
  }

  renderCore(ctx) {
    const path = this.mapData.path;
    const last = path[path.length - 1];

    ctx.save();
    const pulse = 0.6 + 0.4 * Math.sin(this.gameTime * 2);
    ctx.fillStyle = DATA.COLORS.rail;
    ctx.globalAlpha = 0.1 + 0.15 * pulse;
    ctx.beginPath();
    ctx.arc(last.x, last.y, 30, 0, Math.PI * 2);
    ctx.fill();

    ctx.globalAlpha = 1;
    ctx.strokeStyle = DATA.COLORS.rail;
    ctx.lineWidth = 1.5;
    RENDER.diamond(ctx, last.x, last.y, 14);
    ctx.stroke();

    ctx.fillStyle = DATA.COLORS.rail;
    ctx.globalAlpha = 0.8;
    RENDER.diamond(ctx, last.x, last.y, 7);
    ctx.fill();
    ctx.restore();
  }

  handleClicks() {
    if (!INPUT.wasClicked()) return;
    const cp = INPUT.clickPos();
    if (!cp || cp.y < 60 || cp.y > DATA.VIRTUAL_HEIGHT - 100) return;
    const w = this.world, hud = this.hudSystem;
    // O painel e o aviso seguram o próprio clique, mesmo fora dos botões.
    if (hud.covers(cp.x, cp.y)) return;

    // Slot hit radius: larger on touch so imprecise fingers still land correctly
    const slotR = INPUT.isTouch() ? 32 : 22;
    const slot = w.map.slots.findIndex((s, i) =>
      w.isFree(i) && MATH_UTILS.pointInCircle(cp.x, cp.y, s.x, s.y, slotR));

    if (hud.moveMode && hud.movingTower) {
      if (slot >= 0) this.processHudAction({ type: 'moveTower', slot });
      hud.moveMode = false;
      hud.movingTower = null;
      INPUT.consumeClick();
      return;
    }

    if (hud.selectedTowerType && slot >= 0) {
      if (w.build(hud.selectedTowerType, slot)) {
        hud.deselectAll(w.towers);
      } else {
        AUDIO.sfx.error();
        this.text('COINS INSUFICIENTES', cp.x, cp.y, DATA.COLORS.danger);
      }
      return;
    }

    const t = w.towerAt(cp.x, cp.y, slotR);
    hud.deselectAll(w.towers);
    if (t) hud.selectPlacedTower(t);
  }

  handleRightClick() {
    if (!INPUT.wasRightClicked()) return;
    const cp = INPUT.rightClickPos();
    if (!cp || cp.y < 60 || cp.y > DATA.VIRTUAL_HEIGHT - 100) return;
    // Botão direito vende; o aviso no topo permite desfazer.
    const t = this.world.towerAt(cp.x, cp.y, 22);
    if (t) this.processHudAction({ type: 'sellTower', tower: t });
  }

  processHudAction(action) {
    const w = this.world, hud = this.hudSystem;
    if (action.type === 'speed') {
      this.speedMultiplier = action.value;
      this.paused = false;
    } else if (action.type === 'togglePause') {
      this.paused = !this.paused;
    } else if (action.type === 'exit') {
      this.exitRequested = true;
    } else if (action.type === 'skipBreak') {
      w.skipBreak();
    } else if (action.type === 'undoSell') {
      if (!w.undoSell()) AUDIO.sfx.error();
    } else if (action.type === 'selectTowerType') {
      const same = hud.selectedTowerType === action.value;
      hud.deselectAll(w.towers);
      if (!same) hud.setSelectedTowerType(action.value);
    } else if (action.type === 'upgradeAbility') {
      if (hud.selectedPlacedTower && !w.upgrade(hud.selectedPlacedTower, action.path)) AUDIO.sfx.error();
    } else if (action.type === 'sellTower') {
      const t = action.tower || hud.selectedPlacedTower;
      if (!t) return;
      hud.deselectAll(w.towers);
      w.sell(t);
    } else if (action.type === 'startMove') {
      if (!hud.selectedPlacedTower || w.repositionsLeft <= 0) return;
      hud.moveMode = true;
      hud.movingTower = hud.selectedPlacedTower;
    } else if (action.type === 'cancelMove') {
      hud.moveMode = false;
      hud.movingTower = null;
    } else if (action.type === 'moveTower') {
      w.move(hud.movingTower, action.slot);
    }
    // Ações podem ocorrer com o jogo pausado: o som não espera o próximo passo.
    w.drain().forEach(e => this.onEvent(e));
  }

  handleAction(action, game) {
    if (!action) return;
    if (action.action === 'exit') { game.changeScene('mapSelect'); return; }
    const w = this.world;
    game.endGameResult = {
      won: action.action === 'victory', mapId: w.map.id, mode: w.mode,
      wave: w.wave, kills: w.kills, starsEarned: w.starsEarned
    };
    game.changeScene('gameOver');
  }
};
