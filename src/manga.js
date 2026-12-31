import steelBallRunCover from '../assets/art/steel-ball-run-22.jpg'
import steelBallRunPage from '../assets/art/steel-ball-run-ch39.jpg'
import slamDunkCover from '../assets/art/slam-dunk-21.jpg'
import slamDunkPage from '../assets/art/slam-dunk-page.png'
import lustrousCover from '../assets/art/lustrous-12.jpg'
import lustrousPage from '../assets/art/lustrous-page.png'
import realCover from '../assets/art/real-14.jpg'
import realPage from '../assets/art/real-page.png'
import berserkCover from '../assets/art/berserk-28.jpg'
import berserkPage from '../assets/art/berserk-page.png'

// Shelf order is the ranking. Fill in each blank note to replace its journal prompt.
export const collection = [
  {
    title: 'Steel Ball Run', author: 'Hirohiko Araki',
    cover: steelBallRunCover,
    scene: 'trail', caption: 'Steel Ball Run', interaction: 'Enlarge manga page',
    page: {
      image: steelBallRunPage,
      alt: 'Steel Ball Run Chapter 39 cover. Johnny crouches beside Gyro in the pouring rain.'
    },
    tones: ['#232045', '#514b87', '#dab956', '#fff1cf'], height: 23,
    reflection: '',
    character: 'Gyro Zeppeli',
    moment: 'Break My Heart, Break Your Heart',
    takeaway: 'Sometimes, the longest detours lead us back to ourselves.',
    note: ''
  },
  {
    title: 'Slam Dunk', author: 'Takehiko Inoue',
    cover: slamDunkCover,
    scene: 'gym', caption: 'Slam Dunk', interaction: 'Enlarge manga page',
    page: {
      image: slamDunkPage,
      alt: 'Sakuragi and Rukawa high-five in their red Shohoku jerseys.'
    },
    tones: ['#552133', '#bb3035', '#f85a38', '#fff1dc'], height: 25,
    reflection: '',
    character: 'Sakuragi Hanamichi',
    moment: 'Shohoku vs. Sannoh',
    takeaway: 'A lifetime of meaning can be found in a single moment of wholehearted devotion.',
    note: ''
  },
  {
    title: 'Land of the Lustrous', author: 'Haruko Ichikawa',
    cover: lustrousCover,
    scene: 'crystal', caption: 'Land of the Lustrous', interaction: 'Enlarge manga page',
    page: {
      image: lustrousPage,
      alt: 'A figure watches a streak of light cross the night sky. “I hope they help someone feel brighter.”'
    },
    tones: ['#285461', '#59b7a5', '#b1f1d3', '#fffad4'], height: 22,
    reflection: '',
    character: 'Phosphophyllite',
    moment: 'Invasion',
    takeaway: 'How much of ourselves must we surrender before we are finally at peace?',
    note: ''
  },
  {
    title: 'REAL', author: 'Takehiko Inoue',
    cover: realCover,
    scene: 'city', caption: 'REAL', interaction: 'Enlarge manga page',
    page: {
      image: realPage,
      alt: 'A tearful spectator looks on as the crowd cheers around a wrestling ring.'
    },
    tones: ['#262634', '#494852', '#d95442', '#f6e1b6'], height: 24,
    reflection: '',
    character: 'Hisanobu Takahashi',
    moment: 'Wrestling Arc',
    takeaway: 'To begin again is to make peace with the life we thought we would live.',
    note: ''
  },
  {
    title: 'Berserk', author: 'Kentaro Miura',
    cover: berserkCover,
    scene: 'fire', caption: 'Berserk', interaction: 'Enlarge manga page',
    page: {
      image: berserkPage,
      alt: 'Guts, wrapped in bandages, sits in an open window beneath a crescent moon.'
    },
    tones: ['#191624', '#382339', '#b72836', '#e2bd87'], height: 26,
    reflection: '',
    character: 'Guts',
    moment: 'The Eclipse',
    takeaway: 'In a world that has taken everything from you, the courage to love again is the ultimate act of defiance.',
    note: ''
  }
]
