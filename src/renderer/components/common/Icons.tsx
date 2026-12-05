import React from 'react'

export interface IconProps { size?: number; className?: string }
type IconName = 'Chevron' | 'SidebarToggle' | 'Overview' | 'Students' | 'Schedule' | 'Mistakes' | 'Library' | 'Editor' | 'Resume' | 'Settings' | 'Sparkles' | 'Palette' | 'Buddy' | 'Cloud' | 'Database' | 'Info' | 'Search' | 'Plus' | 'Edit' | 'Trash' | 'Check' | 'Close' | 'Pin' | 'Folder' | 'File' | 'Upload' | 'ExternalLink' | 'Calendar' | 'Chart' | 'Wallet' | 'Bell' | 'User' | 'Users' | 'Book' | 'Target' | 'Note' | 'Eye' | 'EyeOff' | 'Refresh' | 'Download' | 'ZoomIn' | 'ZoomOut' | 'Globe' | 'Sun' | 'Moon' | 'Grip' | 'Maximize' | 'Minimize' | 'ArrowRight' | 'Alert' | 'Clock' | 'Send' | 'Key' | 'Shield' | 'Sliders' | 'Heart' | 'Home' | 'Laptop' | 'MapPin' | 'Phone' | 'Tag' | 'List' | 'Grid' | 'Layers' | 'Zap' | 'Message' | 'Award' | 'TrendingUp' | 'Copy' | 'RotateCcw'

const paths: Record<IconName, React.ReactNode> = {
  Chevron: <path d="m7 4 6 6-6 6" />, SidebarToggle: <><path d="M3 4h14v12H3z"/><path d="M8 4v12"/></>, Overview: <><path d="M3 3h6v6H3zM11 3h6v6h-6zM3 11h6v6H3zM11 11h6v6h-6z"/></>,
  Students: <><circle cx="8" cy="6" r="3"/><path d="M2.5 17c0-3 2.2-5 5.5-5s5.5 2 5.5 5z"/><path d="M13 4a3 3 0 0 1 0 5.8M15 12c1.6.6 2.5 2.2 2.5 5"/></>, Schedule: <><rect x="3" y="4" width="14" height="13" rx="2"/><path d="M6 2v4m8-4v4M3 8h14m-10 3h2m2 0h2m-6 3h2"/></>, Mistakes: <><path d="M10 2 2.5 16h15z"/><path d="M10 7v4m0 2.5v.1"/></>, Library: <><path d="M3 3h5v14H3zM9 3h5v14H9zM15 4l2-.5v13l-2 .5z"/></>, Editor: <><path d="M3 14.5 13.5 4 16 6.5 5.5 17H3zM11.5 6l2.5 2.5"/></>, Resume: <><path d="M4 3h9l4 4v10H4zM13 3v4h4M7 11h7m-7 3h7"/></>, Settings: <><circle cx="10" cy="10" r="3"/><path d="m8 2-.6 2.1-1.7 1L3.6 4l-1.5 2.6 1.6 1.5v2l-1.6 1.5L3.6 14l2.1-1.1 1.7 1L8 16h4l.6-2.1 1.7-1 2.1 1.1 1.5-2.6-1.6-1.5v-2l1.6-1.5L16.4 4l-2.1 1.1-1.7-1L12 2z"/></>, Sparkles: <><path d="m10 2 1.5 5.5L17 9l-5.5 1.5L10 16l-1.5-5.5L3 9l5.5-1.5zM16 13l.8 2.2L19 16l-2.2.8L16 19l-.8-2.2L13 16l2.2-.8z"/></>, Palette: <><path d="M10 2a8 8 0 1 0 0 16h1.2a1.8 1.8 0 0 0 1.2-3.1 1.5 1.5 0 0 1 1.1-2.6H16A2 2 0 0 0 18 10a8 8 0 0 0-8-8Z"/><path d="M6 9h.1M9 5h.1m4 1h.1m2 4h.1"/></>, Buddy: <><circle cx="10" cy="10" r="7"/><path d="M6 7 4 4m10 3 2-3M7 11h.1m6 0h.1m-6 3q3 2 6 0"/></>, Cloud: <path d="M5 15a4 4 0 0 1-.4-8A5.5 5.5 0 0 1 15 6.2 3.5 3.5 0 1 1 15 15z"/>, Database: <><ellipse cx="10" cy="4" rx="7" ry="2.5"/><path d="M3 4v12c0 1.4 3.1 2.5 7 2.5s7-1.1 7-2.5V4M3 10c0 1.4 3.1 2.5 7 2.5s7-1.1 7-2.5"/></>, Info: <><circle cx="10" cy="10" r="7"/><path d="M10 9v5m0-8h.1"/></>, Search: <><circle cx="8.5" cy="8.5" r="5.5"/><path d="m13 13 4 4"/></>, Plus: <path d="M10 3v14M3 10h14"/>, Edit: <><path d="m3 14.5 10-10 3 3-10 10H3zM11 6l3 3"/><path d="M3 17h14"/></>, Trash: <><path d="M3 5h14M8 5V3h4v2m3 0-1 12H6L5 5"/><path d="M8 8v6m4-6v6"/></>, Check: <path d="m3 10 4.5 4.5L17 5"/>, Close: <path d="m4 4 12 12M16 4 4 16"/>, Pin: <><path d="m7 3 6 1-1 4 3 3-4 1-2 5-2-5-4-1 3-3z"/><path d="m9 12-5 5"/></>, Folder: <path d="M2.5 5h6l2 2h7v9h-15z"/>, File: <path d="M4 2.5h8l4 4V17H4zM12 3v4h4M7 11h6m-6 3h6"/>, Upload: <><path d="M10 13V3m-4 4 4-4 4 4"/><path d="M3 13v4h14v-4"/></>, ExternalLink: <><path d="M11 3h6v6m0-6-8 8"/><path d="M14 11v5H3V5h5"/></>, Calendar: <><rect x="3" y="4" width="14" height="13" rx="2"/><path d="M6 2v4m8-4v4M3 8h14"/></>, Chart: <><path d="M3 17V9h4v8zm5 0V4h4v13zm5 0v-6h4v6z"/><path d="M2 18h16"/></>, Wallet: <><rect x="2.5" y="4" width="15" height="12" rx="2"/><path d="M3 7h13m-2 4h2"/></>, Bell: <><path d="M5 8a5 5 0 0 1 10 0c0 6 2 6 2 7H3c0-1 2-1 2-7m3 9h4"/></>, User: <><circle cx="10" cy="6" r="3"/><path d="M3 17c0-3.2 2.8-5 7-5s7 1.8 7 5z"/></>, Users: <><circle cx="7" cy="6" r="2.5"/><circle cx="14" cy="7" r="2"/><path d="M2 17c0-3 2-5 5-5s5 2 5 5m1-4c3-.3 5 1.1 5 4"/></>, Book: <><path d="M3 3h7a3 3 0 0 1 3 3v11a3 3 0 0 0-3-2H3zM17 3h-4v14a3 3 0 0 1 3-2h1z"/></>, Target: <><circle cx="10" cy="10" r="7"/><circle cx="10" cy="10" r="4"/><circle cx="10" cy="10" r="1"/></>, Note: <><path d="M4 2.5h12V17H4zM7 6h6m-6 3h6m-6 3h4"/><path d="m12 17 4-4"/></>, Eye: <><path d="M2 10s3-5 8-5 8 5 8 5-3 5-8 5-8-5-8-5Z"/><circle cx="10" cy="10" r="2"/></>, EyeOff: <><path d="m3 3 14 14M8 5.3A8 8 0 0 1 10 5c5 0 8 5 8 5a12 12 0 0 1-3 3.5M6 6.5C3.5 8 2 10 2 10s3 5 8 5c.8 0 1.5-.1 2.2-.4"/></>, Refresh: <><path d="M16 7V3l-3 3a7 7 0 1 0 2 9"/><path d="M16 3h-4"/></>, Download: <><path d="M10 3v10m-4-4 4 4 4-4"/><path d="M3 14v3h14v-3"/></>, ZoomIn: <><circle cx="8.5" cy="8.5" r="5.5"/><path d="m13 13 4 4M8.5 6v5m-2.5-2.5h5"/></>, ZoomOut: <><circle cx="8.5" cy="8.5" r="5.5"/><path d="m13 13 4 4M6 8.5h5"/></>, Globe: <><circle cx="10" cy="10" r="8"/><path d="M2 10h16M10 2a13 13 0 0 1 0 16 13 13 0 0 1 0-16"/></>, Sun: <><circle cx="10" cy="10" r="3.5"/><path d="M10 1v2m0 14v2M1 10h2m14 0h2M3.6 3.6 5 5m10 10 1.4 1.4m0-12.8L15 5M5 15l-1.4 1.4"/></>, Moon: <path d="M16 13A7 7 0 0 1 7 4a7 7 0 1 0 9 9Z"/>, Grip: <><path d="M7 4h.1M13 4h.1M7 8h.1M13 8h.1M7 12h.1M13 12h.1M7 16h.1M13 16h.1"/></>, Maximize: <path d="M3 8V3h5m4 0h5v5m0 4v5h-5m-4 0H3v-5"/>, Minimize: <path d="M3 8h5V3m4 0v5h5m0 4h-5v5m-4 0v-5H3"/>, ArrowRight: <path d="M3 10h13m-5-5 5 5-5 5"/>, Alert: <><path d="M10 2 2 17h16z"/><path d="M10 7v4m0 2h.1"/></>, Clock: <><circle cx="10" cy="10" r="7"/><path d="M10 6v4l3 2"/></>, Send: <><path d="m2 3 16 7-16 7 3-7zM5 10h8"/></>, Key: <><circle cx="7" cy="10" r="4"/><path d="m11 10 6 0m-2 0v2m-2-2v2"/></>, Shield: <><path d="M10 2 17 5v5c0 4-3 6.5-7 8-4-1.5-7-4-7-8V5z"/><path d="m7 10 2 2 4-4"/></>, Sliders: <><path d="M3 5h14M3 10h14M3 15h14"/><circle cx="7" cy="5" r="1.5"/><circle cx="13" cy="10" r="1.5"/><circle cx="8" cy="15" r="1.5"/></>, Heart: <path d="M10 17s-7-4-7-9a4 4 0 0 1 7-2 4 4 0 0 1 7 2c0 5-7 9-7 9Z"/>, Home: <><path d="m2 9 8-7 8 7v8h-6v-5H8v5H2z"/></>, Laptop: <><rect x="4" y="3" width="12" height="10" rx="1"/><path d="M2 16h16l-1 2H3z"/></>, MapPin: <><path d="M16 8c0 5-6 9-6 9S4 13 4 8a6 6 0 1 1 12 0Z"/><circle cx="10" cy="8" r="2"/></>, Phone: <><rect x="5" y="2" width="10" height="16" rx="2"/><path d="M9 15h2"/></>, Tag: <><path d="M3 3h7l7 7-7 7-7-7z"/><circle cx="7" cy="7" r="1"/></>, List: <><path d="M7 5h10M7 10h10M7 15h10M3 5h.1M3 10h.1M3 15h.1"/></>, Grid: <><path d="M3 3h6v6H3zM11 3h6v6h-6zM3 11h6v6H3zM11 11h6v6h-6z"/></>, Layers: <><path d="m10 2 8 4-8 4-8-4zM2 10l8 4 8-4M2 14l8 4 8-4"/></>, Zap: <path d="m11 2-7 10h5l-1 6 8-10h-5z"/>, Message: <path d="M3 3h14v11H9l-5 3v-3H3z"/>, Award: <><circle cx="10" cy="7" r="5"/><path d="m7 11-2 7 5-2 5 2-2-7"/></>, TrendingUp: <path d="m3 14 5-5 3 3 6-7m-5 0h5v5"/>, Copy: <><rect x="7" y="6" width="10" height="11" rx="1"/><path d="M13 6V3H3v11h4"/></>, RotateCcw: <><path d="M3 8V3l4 4a7 7 0 1 1-2 7"/><path d="M3 3v5h5"/></>
}

function Icon({ name, size = 20, className = '' }: IconProps & { name: IconName }): React.ReactElement {
  return <svg className={className} width={size} height={size} viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{paths[name]}</svg>
}

export function ChevronIcon({ open = false, ...props }: IconProps & { open?: boolean }): React.ReactElement { return <Icon name="Chevron" {...props} className={`${props.className ?? ''} ${open ? 'rotate-90' : ''}`} /> }

export function SidebarToggleIcon(props: IconProps): React.ReactElement { return <Icon name="SidebarToggle" {...props} /> }
export function OverviewIcon(props: IconProps): React.ReactElement { return <Icon name="Overview" {...props} /> }
export function StudentsIcon(props: IconProps): React.ReactElement { return <Icon name="Students" {...props} /> }
export function ScheduleIcon(props: IconProps): React.ReactElement { return <Icon name="Schedule" {...props} /> }
export function MistakesIcon(props: IconProps): React.ReactElement { return <Icon name="Mistakes" {...props} /> }
export function LibraryIcon(props: IconProps): React.ReactElement { return <Icon name="Library" {...props} /> }
export function EditorIcon(props: IconProps): React.ReactElement { return <Icon name="Editor" {...props} /> }
export function ResumeIcon(props: IconProps): React.ReactElement { return <Icon name="Resume" {...props} /> }
export function SettingsIcon(props: IconProps): React.ReactElement { return <Icon name="Settings" {...props} /> }
export function SparklesIcon(props: IconProps): React.ReactElement { return <Icon name="Sparkles" {...props} /> }
export function PaletteIcon(props: IconProps): React.ReactElement { return <Icon name="Palette" {...props} /> }
export function BuddyIcon(props: IconProps): React.ReactElement { return <Icon name="Buddy" {...props} /> }
export function CloudIcon(props: IconProps): React.ReactElement { return <Icon name="Cloud" {...props} /> }
export function DatabaseIcon(props: IconProps): React.ReactElement { return <Icon name="Database" {...props} /> }
export function InfoIcon(props: IconProps): React.ReactElement { return <Icon name="Info" {...props} /> }
export function SearchIcon(props: IconProps): React.ReactElement { return <Icon name="Search" {...props} /> }
export function PlusIcon(props: IconProps): React.ReactElement { return <Icon name="Plus" {...props} /> }
export function EditIcon(props: IconProps): React.ReactElement { return <Icon name="Edit" {...props} /> }
export function TrashIcon(props: IconProps): React.ReactElement { return <Icon name="Trash" {...props} /> }
export function CheckIcon(props: IconProps): React.ReactElement { return <Icon name="Check" {...props} /> }
export function CloseIcon(props: IconProps): React.ReactElement { return <Icon name="Close" {...props} /> }
export function PinIcon(props: IconProps): React.ReactElement { return <Icon name="Pin" {...props} /> }
export function FolderIcon(props: IconProps): React.ReactElement { return <Icon name="Folder" {...props} /> }
export function FileIcon(props: IconProps): React.ReactElement { return <Icon name="File" {...props} /> }
export function UploadIcon(props: IconProps): React.ReactElement { return <Icon name="Upload" {...props} /> }
export function ExternalLinkIcon(props: IconProps): React.ReactElement { return <Icon name="ExternalLink" {...props} /> }
export function CalendarIcon(props: IconProps): React.ReactElement { return <Icon name="Calendar" {...props} /> }
export function ChartIcon(props: IconProps): React.ReactElement { return <Icon name="Chart" {...props} /> }
export function WalletIcon(props: IconProps): React.ReactElement { return <Icon name="Wallet" {...props} /> }
export function BellIcon(props: IconProps): React.ReactElement { return <Icon name="Bell" {...props} /> }
export function UserIcon(props: IconProps): React.ReactElement { return <Icon name="User" {...props} /> }
export function UsersIcon(props: IconProps): React.ReactElement { return <Icon name="Users" {...props} /> }
export function BookIcon(props: IconProps): React.ReactElement { return <Icon name="Book" {...props} /> }
export function TargetIcon(props: IconProps): React.ReactElement { return <Icon name="Target" {...props} /> }
export function NoteIcon(props: IconProps): React.ReactElement { return <Icon name="Note" {...props} /> }
export function EyeIcon(props: IconProps): React.ReactElement { return <Icon name="Eye" {...props} /> }
export function EyeOffIcon(props: IconProps): React.ReactElement { return <Icon name="EyeOff" {...props} /> }
export function RefreshIcon(props: IconProps): React.ReactElement { return <Icon name="Refresh" {...props} /> }
export function DownloadIcon(props: IconProps): React.ReactElement { return <Icon name="Download" {...props} /> }
export function ZoomInIcon(props: IconProps): React.ReactElement { return <Icon name="ZoomIn" {...props} /> }
export function ZoomOutIcon(props: IconProps): React.ReactElement { return <Icon name="ZoomOut" {...props} /> }
export function GlobeIcon(props: IconProps): React.ReactElement { return <Icon name="Globe" {...props} /> }
export function SunIcon(props: IconProps): React.ReactElement { return <Icon name="Sun" {...props} /> }
export function MoonIcon(props: IconProps): React.ReactElement { return <Icon name="Moon" {...props} /> }
export function GripIcon(props: IconProps): React.ReactElement { return <Icon name="Grip" {...props} /> }
export function MaximizeIcon(props: IconProps): React.ReactElement { return <Icon name="Maximize" {...props} /> }
export function MinimizeIcon(props: IconProps): React.ReactElement { return <Icon name="Minimize" {...props} /> }
export function ArrowRightIcon(props: IconProps): React.ReactElement { return <Icon name="ArrowRight" {...props} /> }
export function AlertIcon(props: IconProps): React.ReactElement { return <Icon name="Alert" {...props} /> }
export function ClockIcon(props: IconProps): React.ReactElement { return <Icon name="Clock" {...props} /> }
export function SendIcon(props: IconProps): React.ReactElement { return <Icon name="Send" {...props} /> }
export function KeyIcon(props: IconProps): React.ReactElement { return <Icon name="Key" {...props} /> }
export function ShieldIcon(props: IconProps): React.ReactElement { return <Icon name="Shield" {...props} /> }
export function SlidersIcon(props: IconProps): React.ReactElement { return <Icon name="Sliders" {...props} /> }
export function HeartIcon(props: IconProps): React.ReactElement { return <Icon name="Heart" {...props} /> }
export function HomeIcon(props: IconProps): React.ReactElement { return <Icon name="Home" {...props} /> }
export function LaptopIcon(props: IconProps): React.ReactElement { return <Icon name="Laptop" {...props} /> }
export function MapPinIcon(props: IconProps): React.ReactElement { return <Icon name="MapPin" {...props} /> }
export function PhoneIcon(props: IconProps): React.ReactElement { return <Icon name="Phone" {...props} /> }
export function TagIcon(props: IconProps): React.ReactElement { return <Icon name="Tag" {...props} /> }
export function ListIcon(props: IconProps): React.ReactElement { return <Icon name="List" {...props} /> }
export function GridIcon(props: IconProps): React.ReactElement { return <Icon name="Grid" {...props} /> }
export function LayersIcon(props: IconProps): React.ReactElement { return <Icon name="Layers" {...props} /> }
export function ZapIcon(props: IconProps): React.ReactElement { return <Icon name="Zap" {...props} /> }
export function MessageIcon(props: IconProps): React.ReactElement { return <Icon name="Message" {...props} /> }
export function AwardIcon(props: IconProps): React.ReactElement { return <Icon name="Award" {...props} /> }
export function TrendingUpIcon(props: IconProps): React.ReactElement { return <Icon name="TrendingUp" {...props} /> }
export function CopyIcon(props: IconProps): React.ReactElement { return <Icon name="Copy" {...props} /> }
export function RotateCcwIcon(props: IconProps): React.ReactElement { return <Icon name="RotateCcw" {...props} /> }
