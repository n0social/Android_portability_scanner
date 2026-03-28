export type Game = {
  id: string;
  title: string;
  subtitle?: string;
  platform?: string;
  year?: number;
  image: string;
  description?: string;
};

// Sample dataset used for autocomplete cards. Images use placeholder service.
export const GAMES: Game[] = [
  {
    id: 'cod-mw-2019',
    title: 'Call of Duty: Modern Warfare',
    subtitle: '2019',
    platform: 'PC',
    year: 2019,
    image: 'https://via.placeholder.com/480x270.png?text=Call+of+Duty:+Modern+Warfare',
    description: 'DirectX 12/11, high-fidelity rendering, potential native plugins'
  },
  {
    id: 'cod-bo-cold-war',
    title: 'Call of Duty: Black Ops Cold War',
    subtitle: '2020',
    platform: 'PC',
    year: 2020,
    image: 'https://via.placeholder.com/480x270.png?text=Call+of+Duty:+Black+Ops+Cold+War',
    description: 'High-end rendering, possible middleware and anti-cheat'
  },
  {
    id: 'cod4-mw',
    title: 'Call of Duty 4: Modern Warfare',
    subtitle: '2007',
    platform: 'PC',
    year: 2007,
    image: 'https://via.placeholder.com/480x270.png?text=Call+of+Duty+4:+Modern+Warfare',
    description: 'Older engine, simpler shaders, more portable'
  },
  {
    id: 'csgo',
    title: 'Counter-Strike: Global Offensive',
    subtitle: '2012',
    platform: 'PC',
    year: 2012,
    image: 'https://via.placeholder.com/480x270.png?text=Counter-Strike:+GO',
    description: 'Source engine, OpenGL/DirectX usage'
  },
  {
    id: 'witcher3',
    title: 'The Witcher 3: Wild Hunt',
    subtitle: '2015',
    platform: 'PC',
    year: 2015,
    image: 'https://via.placeholder.com/480x270.png?text=The+Witcher+3',
    description: 'Large assets, high-end rendering, complex shaders'
  },
  {
    id: 'cyberpunk',
    title: 'Cyberpunk 2077',
    subtitle: '2020',
    platform: 'PC',
    year: 2020,
    image: 'https://via.placeholder.com/480x270.png?text=Cyberpunk+2077',
    description: 'Very large asset set, advanced rendering features'
  },
  {
    id: 'rdr2',
    title: 'Red Dead Redemption 2',
    subtitle: '2018',
    platform: 'PC',
    year: 2018,
    image: 'https://via.placeholder.com/480x270.png?text=Red+Dead+Redemption+2',
    description: 'Very high fidelity, large streaming systems'
  },
  {
    id: 'dota2',
    title: 'Dota 2',
    subtitle: '2013',
    platform: 'PC',
    year: 2013,
    image: 'https://via.placeholder.com/480x270.png?text=Dota+2',
    description: 'MOBA with networked backend and custom shaders'
  },
  {
    id: 'overwatch',
    title: 'Overwatch',
    subtitle: '2016',
    platform: 'PC',
    year: 2016,
    image: 'https://via.placeholder.com/480x270.png?text=Overwatch',
    description: 'Custom engine features and networking'
  },
  {
    id: 'halflife-alyx',
    title: 'Half-Life: Alyx',
    subtitle: '2020',
    platform: 'PC',
    year: 2020,
    image: 'https://via.placeholder.com/480x270.png?text=Half-Life:+Alyx',
    description: 'VR-first, not relevant for mobile without rework'
  }
];
