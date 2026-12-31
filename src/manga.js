import grandBlueCover from '../assets/art/grand-blue-19.jpg'
import grandBluePage from '../assets/art/grand-blue-page.png'
import slamDunkCover from '../assets/art/slam-dunk-21.jpg'
import slamDunkPage from '../assets/art/slam-dunk-page.png'
import lustrousCover from '../assets/art/lustrous-12.jpg'
import lustrousPage from '../assets/art/lustrous-page.png'

// Shelf order is the ranking. Fill in each blank note to replace its journal prompt.
export const collection = [
  {
    title: 'Grand Blue Dreaming', author: 'Kenji Inoue & Kimitake Yoshioka',
    cover: grandBlueCover,
    scene: 'coast', caption: 'Grand Blue Dreaming', interaction: 'Enlarge manga page',
    page: {
      image: grandBluePage,
      alt: 'You shouldn’t get in the way of something… …that someone’s putting their heart into. He’s fine the way he is.'
    },
    tones: ['#15446a', '#168da1', '#63e2d9', '#fff1cf'], height: 23,
    reflection: '', character: '', moment: '', takeaway: '', note: ''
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
    reflection: '', character: '', moment: '', takeaway: '', note: ''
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
    reflection: '', character: '', moment: '', takeaway: '', note: ''
  },
  {
    title: 'REAL', author: 'Takehiko Inoue',
    scene: 'city', caption: 'Between trains', interaction: 'Call the evening train',
    tones: ['#262634', '#494852', '#d95442', '#f6e1b6'], height: 24,
    reflection: '', character: '', moment: '', takeaway: '', note: ''
  },
  {
    title: 'Berserk', author: 'Kentaro Miura',
    scene: 'fire', caption: 'A little warmth', interaction: 'Stoke the campfire',
    tones: ['#191624', '#382339', '#b72836', '#e2bd87'], height: 26,
    reflection: '', character: '', moment: '', takeaway: '', note: ''
  }
]
