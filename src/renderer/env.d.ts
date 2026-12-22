/// <reference types="vite/client" />

import type { TutorBuddyApi } from '@shared/types'

declare global {
  const __TB_BUILD_VERSION__: string
  interface Window {
    tutorApi: TutorBuddyApi
  }
}

export {}
