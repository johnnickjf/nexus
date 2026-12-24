// A versão clássica usa nomes globais. Aqui eles passam a apontar para as
// mesmas regras e o mesmo save do jogo novo.
import { DATA } from '../sim/data.js';
import { MATH_UTILS } from '../sim/math.js';
import { MAPS } from '../sim/maps.js';
import { World } from '../sim/world.js';
import { bestPanelSpot } from '../sim/layout.js';
import { createSave, safeStorage } from '../save.js';

Object.assign(window, { DATA, MATH_UTILS, MAPS, World, bestPanelSpot, SAVE: createSave(safeStorage()) });
