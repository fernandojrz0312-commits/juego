const GRID_SIZE = 21; // Coordenadas válidas de -10 a +10

const POWERUP_TYPES = {
  SLOW: {
    id: "SLOW",
    label: "CRONO LENTO",
    color: 0x00f0ff,
    duration: 7.5
  },
  SHIELD: {
    id: "SHIELD",
    label: "ESCUDO FASE",
    color: 0xffd166,
    duration: 7.0
  },
  MAGNET: {
    id: "MAGNET",
    label: "IMÁN NÚCLEOS",
    color: 0xff2a85,
    duration: 8.0
  }
};

const LEVELS = [
  {
    id: 1,
    name: "Sector Inicial",
    targetOrbs: 5,
    speed: 145,
    theme: {
      snakeHead: 0x00f0ff,
      snakeBody: 0x0088cc,
      food: 0x38ef7d,
      wall: 0x00f0ff,
      obstacle: 0x1b2a4a,
      fog: 0x060913
    },
    obstacles: []
  },
  {
    id: 2,
    name: "Cuatro Monolitos",
    targetOrbs: 7,
    speed: 135,
    theme: {
      snakeHead: 0x38ef7d,
      snakeBody: 0x11998e,
      food: 0xffd200,
      wall: 0x38ef7d,
      obstacle: 0x163832,
      fog: 0x05110e
    },
    obstacles: [
      { x: -4, z: -4, h: 2.2 }, { x: 4, z: -4, h: 2.2 },
      { x: -4, z: 3, h: 2.2 },  { x: 4, z: 3, h: 2.2 }
    ]
  },
  {
    id: 3,
    name: "Corredor Solar",
    targetOrbs: 8,
    speed: 128,
    theme: {
      snakeHead: 0xffb703,
      snakeBody: 0xfb8500,
      food: 0x00f0ff,
      wall: 0xffb703,
      obstacle: 0x3d2408,
      fog: 0x120b04
    },
    obstacles: [
      { x: -5, z: -3, h: 1.6 }, { x: -4, z: -3, h: 1.6 }, { x: -3, z: -3, h: 1.6 },
      { x: 3, z: -3, h: 1.6 },  { x: 4, z: -3, h: 1.6 },  { x: 5, z: -3, h: 1.6 },
      { x: -5, z: 3, h: 1.6 },  { x: -4, z: 3, h: 1.6 },  { x: -3, z: 3, h: 1.6 },
      { x: 3, z: 3, h: 1.6 },   { x: 4, z: 3, h: 1.6 },   { x: 5, z: 3, h: 1.6 }
    ]
  },
  {
    id: 4,
    name: "Cruz de Obsidiana",
    targetOrbs: 10,
    speed: 120,
    theme: {
      snakeHead: 0xc77dff,
      snakeBody: 0x7b2cbf,
      food: 0x00f5d4,
      wall: 0xc77dff,
      obstacle: 0x2b124c,
      fog: 0x0b0514
    },
    obstacles: [
      { x: 0, z: -6, h: 2.5 }, { x: 0, z: -5, h: 2.5 }, { x: 0, z: -4, h: 2.5 },
      { x: 0, z: 2, h: 2.5 },  { x: 0, z: 3, h: 2.5 },  { x: 0, z: 4, h: 2.5 },
      { x: -6, z: -1, h: 1.8 }, { x: -5, z: -1, h: 1.8 }, { x: -4, z: -1, h: 1.8 },
      { x: 4, z: -1, h: 1.8 },  { x: 5, z: -1, h: 1.8 },  { x: 6, z: -1, h: 1.8 }
    ]
  },
  {
    id: 5,
    name: "Búnker Carmesí",
    targetOrbs: 12,
    speed: 114,
    theme: {
      snakeHead: 0xff2a85,
      snakeBody: 0xb5179e,
      food: 0xffbe0b,
      wall: 0xff2a85,
      obstacle: 0x3f0d24,
      fog: 0x13040b
    },
    obstacles: [
      { x: -7, z: -7, h: 2.0 }, { x: -6, z: -7, h: 2.0 }, { x: -7, z: -6, h: 2.0 },
      { x: 7, z: -7, h: 2.0 },  { x: 6, z: -7, h: 2.0 },  { x: 7, z: -6, h: 2.0 },
      { x: -7, z: 4, h: 2.0 },  { x: -6, z: 4, h: 2.0 },  { x: -7, z: 3, h: 2.0 },
      { x: 7, z: 4, h: 2.0 },   { x: 6, z: 4, h: 2.0 },   { x: 7, z: 3, h: 2.0 },
      { x: -2, z: -1, h: 2.8 }, { x: 2, z: -1, h: 2.8 }
    ]
  },
  {
    id: 6,
    name: "Anillo Fragmentado",
    targetOrbs: 13,
    speed: 108,
    theme: {
      snakeHead: 0x4cc9f0,
      snakeBody: 0x4361ee,
      food: 0xf72585,
      wall: 0x4cc9f0,
      obstacle: 0x14213d,
      fog: 0x050814
    },
    obstacles: [
      { x: -5, z: -6, h: 1.7 }, { x: -4, z: -6, h: 1.7 }, { x: -3, z: -6, h: 1.7 },
      { x: 3, z: -6, h: 1.7 },  { x: 4, z: -6, h: 1.7 },  { x: 5, z: -6, h: 1.7 },
      { x: -6, z: -4, h: 1.7 }, { x: -6, z: -3, h: 1.7 }, { x: -6, z: 1, h: 1.7 }, { x: -6, z: 2, h: 1.7 },
      { x: 6, z: -4, h: 1.7 },  { x: 6, z: -3, h: 1.7 },  { x: 6, z: 1, h: 1.7 },  { x: 6, z: 2, h: 1.7 },
      { x: -4, z: 4, h: 1.7 },  { x: -3, z: 4, h: 1.7 },  { x: 3, z: 4, h: 1.7 },   { x: 4, z: 4, h: 1.7 }
    ]
  },
  {
    id: 7,
    name: "Matriz de Torres",
    targetOrbs: 15,
    speed: 102,
    theme: {
      snakeHead: 0x00f5d4,
      snakeBody: 0x00bbf9,
      food: 0xff5400,
      wall: 0x00f5d4,
      obstacle: 0x0d2b36,
      fog: 0x040e12
    },
    obstacles: [
      { x: -6, z: -7, h: 2.6 }, { x: 0, z: -7, h: 2.6 }, { x: 6, z: -7, h: 2.6 },
      { x: -3, z: -4, h: 2.2 }, { x: 3, z: -4, h: 2.2 },
      { x: -6, z: -1, h: 2.6 }, { x: 0, z: -1, h: 3.2 }, { x: 6, z: -1, h: 2.6 },
      { x: -3, z: 2, h: 2.2 },  { x: 3, z: 2, h: 2.2 },
      { x: -6, z: 4, h: 2.6 },  { x: 0, z: 4, h: 2.6 },  { x: 6, z: 4, h: 2.6 }
    ]
  },
  {
    id: 8,
    name: "Fortaleza Central",
    targetOrbs: 16,
    speed: 96,
    theme: {
      snakeHead: 0xffd166,
      snakeBody: 0xef476f,
      food: 0x06d6a0,
      wall: 0xffd166,
      obstacle: 0x331e36,
      fog: 0x0f0812
    },
    obstacles: [
      { x: -4, z: -5, h: 2.0 }, { x: -3, z: -5, h: 2.0 }, { x: -2, z: -5, h: 2.0 },
      { x: 2, z: -5, h: 2.0 },  { x: 3, z: -5, h: 2.0 },  { x: 4, z: -5, h: 2.0 },
      { x: -4, z: 3, h: 2.0 },  { x: -3, z: 3, h: 2.0 },  { x: -2, z: 3, h: 2.0 },
      { x: 2, z: 3, h: 2.0 },   { x: 3, z: 3, h: 2.0 },   { x: 4, z: 3, h: 2.0 },
      { x: -4, z: -4, h: 2.0 }, { x: -4, z: 2, h: 2.0 },
      { x: 4, z: -4, h: 2.0 },  { x: 4, z: 2, h: 2.0 }
    ]
  },
  {
    id: 9,
    name: "Zigzag Cuántico",
    targetOrbs: 18,
    speed: 90,
    theme: {
      snakeHead: 0xff006e,
      snakeBody: 0x8338ec,
      food: 0x3a86ff,
      wall: 0xff006e,
      obstacle: 0x240b36,
      fog: 0x0a0312
    },
    obstacles: [
      { x: -8, z: -6, h: 1.8 }, { x: -7, z: -6, h: 1.8 }, { x: -6, z: -6, h: 1.8 }, { x: -5, z: -6, h: 1.8 }, { x: -4, z: -6, h: 1.8 },
      { x: 4, z: -3, h: 1.8 },  { x: 5, z: -3, h: 1.8 },  { x: 6, z: -3, h: 1.8 },  { x: 7, z: -3, h: 1.8 },  { x: 8, z: -3, h: 1.8 },
      { x: -8, z: 0, h: 1.8 },  { x: -7, z: 0, h: 1.8 },  { x: -6, z: 0, h: 1.8 },  { x: -5, z: 0, h: 1.8 },  { x: -4, z: 0, h: 1.8 },
      { x: 2, z: 3, h: 1.8 },   { x: 3, z: 3, h: 1.8 },   { x: 4, z: 3, h: 1.8 },   { x: 5, z: 3, h: 1.8 },   { x: 6, z: 3, h: 1.8 }
    ]
  },
  {
    id: 10,
    name: "Núcleo Omega",
    targetOrbs: 20,
    speed: 84,
    theme: {
      snakeHead: 0xffffff,
      snakeBody: 0xff1e56,
      food: 0x00f0ff,
      wall: 0xff1e56,
      obstacle: 0x2b0918,
      fog: 0x0d0208
    },
    obstacles: [
      { x: -7, z: -7, h: 3.0 }, { x: -3, z: -7, h: 2.2 }, { x: 3, z: -7, h: 2.2 }, { x: 7, z: -7, h: 3.0 },
      { x: -5, z: -4, h: 2.4 }, { x: 0, z: -4, h: 3.2 },  { x: 5, z: -4, h: 2.4 },
      { x: -7, z: -1, h: 2.2 }, { x: -2, z: -1, h: 2.8 }, { x: 2, z: -1, h: 2.8 }, { x: 7, z: -1, h: 2.2 },
      { x: -5, z: 2, h: 2.4 },  { x: 0, z: 2, h: 3.2 },   { x: 5, z: 2, h: 2.4 },
      { x: -7, z: 4, h: 2.6 },  { x: 7, z: 4, h: 2.6 }
    ]
  }
];
