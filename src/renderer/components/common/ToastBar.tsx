import React from 'react'
import { useTutor } from '@renderer/state/TutorContext'

export function ToastBar(): React.ReactElement {
  const { toastMessage } = useTutor()
  return <div className={`toast ${toastMessage ? 'show' : ''}`}>{toastMessage || ''}</div>
}
