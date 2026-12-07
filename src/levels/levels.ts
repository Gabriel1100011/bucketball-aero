import { LevelDefinition } from '../types';

export const LEVELS: LevelDefinition[] = [
  {
    id: 1,
    name: 'Primeiro Impulso',
    subtitle: 'Puxe em qualquer área da tela para lançar a bola no balde Aqua.',
    par: [1, 2, 3],
    balls: [
      { id: 'l1-ball-aqua', x: 150, y: 391, color: 'aqua' },
    ],
    buckets: [
      { id: 'l1-bucket-aqua', x: 745, y: 420, color: 'aqua', width: 80, height: 66 },
    ],
    obstacles: [
      { id: 'l1-plat-left', x: 170, y: 420, width: 220, height: 24, type: 'solid' },
      { id: 'l1-ramp-mid', x: 455, y: 435, width: 190, height: 20, angle: 0.14, type: 'solid' },
      { id: 'l1-plat-right', x: 755, y: 465, width: 250, height: 24, type: 'solid' },
      { id: 'l1-wall-back', x: 868, y: 383, width: 22, height: 140, type: 'solid' },
    ],
  },
  {
    id: 2,
    name: 'Duas Cores, Dois Caminhos',
    subtitle: 'Toque na bola para alternar. Cada cor pertence ao seu próprio balde.',
    par: [2, 4, 6],
    balls: [
      { id: 'l2-ball-aqua', x: 115, y: 411, color: 'aqua' },
      { id: 'l2-ball-coral', x: 195, y: 411, color: 'coral' },
    ],
    buckets: [
      { id: 'l2-bucket-coral', x: 565, y: 281, color: 'coral', width: 78, height: 66 },
      { id: 'l2-bucket-aqua', x: 800, y: 420, color: 'aqua', width: 80, height: 66 },
    ],
    obstacles: [
      { id: 'l2-deck-left', x: 165, y: 440, width: 250, height: 24, type: 'solid' },
      { id: 'l2-wall-mid', x: 415, y: 395, width: 22, height: 150, type: 'solid' },
      { id: 'l2-shelf-coral', x: 565, y: 325, width: 185, height: 22, type: 'solid' },
      { id: 'l2-deflector', x: 650, y: 248, width: 20, height: 130, angle: -0.15, type: 'solid' },
      { id: 'l2-deck-right', x: 800, y: 465, width: 210, height: 24, type: 'solid' },
      { id: 'l2-wall-back', x: 895, y: 388, width: 20, height: 130, type: 'solid' },
    ],
  },
  {
    id: 3,
    name: 'Sinuca de Vidro',
    subtitle: 'Use o impacto entre as bolas para empurrar ou redirecionar o trajeto.',
    par: [2, 3, 5],
    balls: [
      { id: 'l3-ball-aqua', x: 150, y: 347, color: 'aqua' },
      { id: 'l3-ball-coral', x: 465, y: 347, color: 'coral' },
    ],
    buckets: [
      { id: 'l3-bucket-coral', x: 685, y: 441, color: 'coral', width: 78, height: 66 },
      { id: 'l3-bucket-aqua', x: 842, y: 316, color: 'aqua', width: 78, height: 66 },
    ],
    obstacles: [
      { id: 'l3-runway', x: 325, y: 375, width: 460, height: 22, type: 'solid', friction: 0.06 },
      { id: 'l3-ramp', x: 605, y: 420, width: 110, height: 20, angle: 0.34, type: 'solid' },
      { id: 'l3-shelf-coral', x: 685, y: 485, width: 145, height: 22, type: 'solid' },
      { id: 'l3-shelf-aqua', x: 845, y: 360, width: 155, height: 22, type: 'solid' },
      { id: 'l3-wall-back', x: 912, y: 289, width: 20, height: 120, type: 'solid' },
    ],
  },
  {
    id: 4,
    name: 'Quique Aero',
    subtitle: 'Superfícies de gel esmeralda quicam com força para superar a barreira.',
    par: [2, 4, 6],
    balls: [
      { id: 'l4-ball-aqua', x: 115, y: 416, color: 'aqua' },
      { id: 'l4-ball-emerald', x: 195, y: 416, color: 'emerald' },
    ],
    buckets: [
      { id: 'l4-bucket-emerald', x: 595, y: 425, color: 'emerald', width: 78, height: 66 },
      { id: 'l4-bucket-aqua', x: 795, y: 425, color: 'aqua', width: 78, height: 66 },
    ],
    obstacles: [
      { id: 'l4-deck-left', x: 165, y: 445, width: 240, height: 24, type: 'solid' },
      { id: 'l4-barrier', x: 415, y: 335, width: 26, height: 270, type: 'solid' },
      { id: 'l4-bumper-top', x: 445, y: 92, width: 210, height: 24, angle: 0.22, type: 'bumper' },
      { id: 'l4-bumper-right', x: 865, y: 245, width: 24, height: 165, angle: -0.22, type: 'bumper' },
      { id: 'l4-floor-right', x: 700, y: 470, width: 380, height: 24, type: 'solid' },
      { id: 'l4-divider', x: 695, y: 432, width: 18, height: 52, type: 'solid' },
    ],
  },
  {
    id: 5,
    name: 'Ângulo Perfeito',
    subtitle: 'Combine tabelas nos bumpers e acerte até o balde inclinado.',
    par: [3, 5, 7],
    balls: [
      { id: 'l5-ball-aqua', x: 195, y: 426, color: 'aqua' },
      { id: 'l5-ball-coral', x: 105, y: 426, color: 'coral' },
      { id: 'l5-ball-emerald', x: 130, y: 217, color: 'emerald' },
    ],
    buckets: [
      { id: 'l5-bucket-emerald', x: 560, y: 421, color: 'emerald', width: 78, height: 66 },
      { id: 'l5-bucket-coral', x: 760, y: 216, color: 'coral', width: 80, height: 66, angle: -0.35 },
      { id: 'l5-bucket-aqua', x: 830, y: 421, color: 'aqua', width: 78, height: 66 },
    ],
    obstacles: [
      { id: 'l5-deck-low', x: 155, y: 455, width: 220, height: 24, type: 'solid' },
      { id: 'l5-deck-high', x: 130, y: 245, width: 120, height: 22, type: 'solid' },
      { id: 'l5-bumper-mid', x: 455, y: 315, width: 115, height: 22, angle: -0.32, type: 'bumper' },
      { id: 'l5-bumper-top', x: 560, y: 92, width: 185, height: 22, angle: 0.18, type: 'bumper' },
      { id: 'l5-shelf-emerald', x: 560, y: 465, width: 170, height: 22, type: 'solid' },
      { id: 'l5-shelf-tilted', x: 773, y: 260, width: 150, height: 22, angle: -0.35, type: 'solid' },
      { id: 'l5-shelf-aqua', x: 830, y: 465, width: 180, height: 22, type: 'solid' },
      { id: 'l5-wall-back', x: 910, y: 394, width: 20, height: 120, type: 'solid' },
    ],
  },
];
