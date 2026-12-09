// The manifesto page's only script. Its Apply buttons carry the last known Luma page, as the home
// page's do; this asks the app for this Sunday's own and points them there (src/next.ts, which
// leaves alone whatever of the home page isn't here: the hero's date line, the ticket).
import { initNextSunday } from './next'

void initNextSunday()
