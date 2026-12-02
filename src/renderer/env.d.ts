/// <reference types="vite/client" />

import type { TutorBuddyApi } from '@shared/types'

declare global {
  interface Window {
    tutorApi: TutorBuddyApi
  }
}

export {}
