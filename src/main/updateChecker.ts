import type { AppLocale, UpdateCheckResult } from '@shared/types'

/**
 * Release channel placeholders.
 * Step 4 replaces both values with the public repository when shipping.
 * Keeping them as exported constants lets the release pipeline rewrite them without touching logic.
 */
export const GITHUB_OWNER = 'GITHUB_OWNER_PLACEHOLDER'
export const GITHUB_REPO = 'GITHUB_REPO_PLACEHOLDER'

const REQUEST_TIMEOUT_MS = 5000
const USER_AGENT = 'Tutoring-Buddy'
const ACCEPT_HEADER = 'application/vnd.github+json'

/* ------------------------------------------------------------------ */
/* Version parsing & comparison                                        */
/* ------------------------------------------------------------------ */

/**
 * Extracts the leading numeric tuple of a tag such as `v1.2.0.1-beta.2` → [1, 2, 0, 1].
 * Pre-release and build suffixes are ignored. Returns an empty tuple when no number is present.
 */
export function parseVersionTuple(tagOrVersion: string): number[] {
  if (typeof tagOrVersion !== 'string') return []
  const trimmed = tagOrVersion.trim().replace(/^v/i, '')
  const main = trimmed.split(/[-+]/, 1)[0] ?? ''
  const match = /^\d+(?:\.\d+)*/.exec(main)
  if (!match) return []
  return match[0].split('.').map((part) => Number.parseInt(part, 10))
}

/** Compares two tags/versions, padding missing segments with zeros so 1.2.0.1 > 1.2.0. */
export function compareVersions(a: string, b: string): -1 | 0 | 1 {
  const left = parseVersionTuple(a)
  const right = parseVersionTuple(b)
  const length = Math.max(left.length, right.length)
  for (let i = 0; i < length; i += 1) {
    const l = left[i] ?? 0
    const r = right[i] ?? 0
    if (l > r) return 1
    if (l < r) return -1
  }
  return 0
}

/* ------------------------------------------------------------------ */
/* GitHub Releases check                                               */
/* ------------------------------------------------------------------ */

interface GitHubReleasePayload {
  tag_name?: unknown
  name?: unknown
  body?: unknown
  html_url?: unknown
  published_at?: unknown
}

export interface CheckForReleaseOptions {
  currentVersion: string
  /** Overrides the module constants; tests and self-hosted builds may supply a repository. */
  owner?: string
  repo?: string
  manual?: boolean
  locale?: AppLocale
  fetchImpl?: typeof fetch
  timeoutMs?: number
}

export interface ScheduleStartupUpdateCheckOptions extends CheckForReleaseOptions {
  autoCheckUpdates: boolean
  isSmokeTest?: boolean
  isAudit?: boolean
  delayMs?: number
  onResult?: (result: UpdateCheckResult) => void
}

type Messages = {
  notConfigured: string
  network: string
  timeout: string
  notFound: string
  rateLimited: string
  invalidPayload: string
  http: (status: number) => string
}

const MESSAGES: Record<AppLocale, Messages> = {
  zh: {
    notConfigured: '更新通道尚未配置，正式版本发布后将自动生效。',
    network: '暂时无法连接更新服务器，请检查网络后重试。',
    timeout: '检查更新超时，请稍后重试。',
    notFound: '未找到可用的发布版本，请稍后重试。',
    rateLimited: '请求过于频繁，已被更新服务器限流，请稍后重试。',
    invalidPayload: '更新服务器返回了无法识别的数据，请稍后重试。',
    http: (status) => `更新服务器返回异常（HTTP ${status}），请稍后重试。`
  },
  en: {
    notConfigured: 'The update channel is not configured yet; it will activate once a public release is published.',
    network: 'Unable to reach the update server. Check your connection and try again.',
    timeout: 'The update check timed out. Please try again later.',
    notFound: 'No published release was found. Please try again later.',
    rateLimited: 'The update server is rate limiting requests. Please try again later.',
    invalidPayload: 'The update server returned an unrecognised response. Please try again later.',
    http: (status) => `The update server responded with HTTP ${status}. Please try again later.`
  }
}

let cachedResult: UpdateCheckResult | null = null
const inFlightChecks = new Map<string, Promise<UpdateCheckResult>>()

/** Last result produced by a real check, shared with the main process and diagnostics. */
export function getCachedUpdateCheckResult(): UpdateCheckResult | null {
  return cachedResult
}

function isConfigured(owner: string, repo: string): boolean {
  if (!owner || !repo) return false
  return !owner.includes('PLACEHOLDER') && !repo.includes('PLACEHOLDER')
}

function checkedAtNow(): string {
  return new Date().toISOString()
}

function errorResult(
  currentVersion: string,
  message: string,
  checkedAt: string
): UpdateCheckResult {
  return { status: 'error', currentVersion, checkedAt, error: message }
}

function detectTimeout(error: unknown): boolean {
  if (typeof error !== 'object' || error === null) return false
  const name = (error as { name?: unknown }).name
  return name === 'AbortError' || name === 'TimeoutError'
}

async function performCheck(options: CheckForReleaseOptions): Promise<UpdateCheckResult> {
  const currentVersion = String(options.currentVersion ?? '').trim()
  const checkedAt = checkedAtNow()
  const owner = (options.owner ?? GITHUB_OWNER).trim()
  const repo = (options.repo ?? GITHUB_REPO).trim()
  const messages = MESSAGES[options.locale === 'en' ? 'en' : 'zh']
  const overridden = Boolean(options.owner && options.repo)

  if (!overridden && !isConfigured(owner, repo)) {
    // Background checks stay silent; a manual click explains why nothing was fetched.
    return options.manual
      ? errorResult(currentVersion, messages.notConfigured, checkedAt)
      : { status: 'up-to-date', currentVersion, checkedAt }
  }

  const timeoutMs =
    Number.isFinite(options.timeoutMs) && (options.timeoutMs as number) > 0
      ? (options.timeoutMs as number)
      : REQUEST_TIMEOUT_MS
  const fetcher = options.fetchImpl ?? fetch
  const signal =
    typeof AbortSignal !== 'undefined' && typeof AbortSignal.timeout === 'function'
      ? AbortSignal.timeout(timeoutMs)
      : undefined

  try {
    const response = await fetcher(
      `https://api.github.com/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/releases/latest`,
      {
        method: 'GET',
        headers: { Accept: ACCEPT_HEADER, 'User-Agent': USER_AGENT },
        signal
      }
    )

    if (response.status === 404) return errorResult(currentVersion, messages.notFound, checkedAt)
    if (response.status === 403 || response.status === 429) {
      return errorResult(currentVersion, messages.rateLimited, checkedAt)
    }
    if (!response.ok) return errorResult(currentVersion, messages.http(response.status), checkedAt)

    let payload: GitHubReleasePayload
    try {
      payload = (await response.json()) as GitHubReleasePayload
    } catch {
      return errorResult(currentVersion, messages.invalidPayload, checkedAt)
    }

    const tag = typeof payload?.tag_name === 'string' ? payload.tag_name.trim() : ''
    if (!tag) return errorResult(currentVersion, messages.invalidPayload, checkedAt)

    const hasUpdate = compareVersions(tag, currentVersion) > 0
    return {
      status: hasUpdate ? 'update-available' : 'up-to-date',
      currentVersion,
      latestVersion: tag.replace(/^v/i, ''),
      releaseTag: tag,
      releaseName: typeof payload.name === 'string' ? payload.name : undefined,
      releaseNotes: typeof payload.body === 'string' ? payload.body : undefined,
      releaseUrl: typeof payload.html_url === 'string' ? payload.html_url : undefined,
      publishedAt: typeof payload.published_at === 'string' ? payload.published_at : undefined,
      checkedAt
    }
  } catch (error) {
    const message = detectTimeout(error) ? messages.timeout : messages.network
    return errorResult(currentVersion, message, checkedAt)
  }
}

/**
 * Checks the latest GitHub release against the running version.
 * Never throws: offline, DNS failure, timeouts, 404 and rate limits all resolve to `status: 'error'`.
 */
export function checkForGitHubRelease(options: CheckForReleaseOptions): Promise<UpdateCheckResult> {
  const key = [
    options.owner ?? GITHUB_OWNER,
    options.repo ?? GITHUB_REPO,
    String(options.currentVersion ?? ''),
    options.manual ? 'manual' : 'auto',
    options.locale === 'en' ? 'en' : 'zh'
  ].join('|')

  const existing = inFlightChecks.get(key)
  if (existing) return existing

  const promise = performCheck(options)
    .catch((error: unknown) =>
      errorResult(
        String(options.currentVersion ?? ''),
        detectTimeout(error) ? MESSAGES.zh.timeout : MESSAGES.zh.network,
        checkedAtNow()
      )
    )
    .then((result) => {
      cachedResult = result
      inFlightChecks.delete(key)
      return result
    })

  inFlightChecks.set(key, promise)
  return promise
}

/**
 * Schedules one silent check a few seconds after startup.
 * Skipped entirely when the user turned auto checks off or in smoke/audit automation.
 */
export function scheduleStartupUpdateCheck(options: ScheduleStartupUpdateCheckOptions): void {
  if (!options.autoCheckUpdates || options.isSmokeTest || options.isAudit) return

  const delayMs =
    Number.isFinite(options.delayMs) && (options.delayMs as number) >= 0
      ? (options.delayMs as number)
      : 3000

  const timer = setTimeout(() => {
    void checkForGitHubRelease({
      currentVersion: options.currentVersion,
      owner: options.owner,
      repo: options.repo,
      locale: options.locale,
      fetchImpl: options.fetchImpl,
      timeoutMs: options.timeoutMs
    })
      .then((result) => {
        try {
          options.onResult?.(result)
        } catch {
          // A listener must never break the silent check.
        }
      })
      .catch(() => {
        // checkForGitHubRelease already resolves errors; this guards against unexpected failures.
      })
  }, delayMs)

  if (typeof timer === 'object' && timer !== null && 'unref' in timer) {
    ;(timer as { unref: () => void }).unref()
  }
}
