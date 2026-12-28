import { initNavigation } from './src/navigation.js'
import { initDetails } from './src/details.js'
import { initPhotos } from './src/photos.js'
import { initTerminal } from './src/terminal.js'
import { initLandscape } from './src/landscape.js'

initNavigation()
initDetails()
initTerminal(initPhotos())
initLandscape()
