import assert from 'node:assert/strict'
import test from 'node:test'
import {
  GITHUB_OWNER,
  GITHUB_REPO,
  checkForGitHubRelease,
  compareVersions,
  getCachedUpdateCheckResult,
  parseVersionTuple,
  scheduleStartupUpdateCheck
} from '../src/main/updateChecker'

const CURRENT = '1.2.0'

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json' }
  })
}

interface FetchCall {
  url: string
  init?: RequestInit
}

function mockFetch(
  impl: (url: string, init?: RequestInit) => Promise<Response>,
  calls: FetchCall[] = []
): typeof fetch {
  return (async (url: unknown, init?: RequestInit) => {
    calls.push({ url: String(url), init })
    return impl(String(url), init)
  }) as unknown as typeof fetch
}

const RELEASE = {
  tag_name: 'v1.3.0',
  name: 'Spring Update',
  body: '## 更新内容\n- 修复若干问题\n- 新增更新检查',
  html_url: 'https://github.com/acme/tutor-buddy/releases/tag/v1.3.0',
  published_at: '2026-05-01T08:00:00Z'
}

test('repository constants point at the public WFYZ-M/Tutoring-Buddy release channel', () => {
  assert.equal(GITHUB_OWNER, 'WFYZ-M')
  assert.equal(GITHUB_REPO, 'Tutoring-Buddy')
  assert.ok(!GITHUB_OWNER.includes('PLACEHOLDER') && !GITHUB_REPO.includes('PLACEHOLDER'))
})

test('the default (unparameterised) check queries the public repository and treats v1.2.0.1 as current', async () => {
  const calls: FetchCall[] = []
  const fetchImpl = mockFetch(
    async () =>
      jsonResponse({
        tag_name: 'v1.2.0.1',
        name: 'Tutoring Buddy v1.2.0.1',
        html_url: 'https://github.com/WFYZ-M/Tutoring-Buddy/releases/tag/v1.2.0.1'
      }),
    calls
  )

  const same = await checkForGitHubRelease({ currentVersion: '1.2.0.1', manual: true, fetchImpl })
  assert.equal(calls.length, 1)
  assert.equal(calls[0].url, 'https://api.github.com/repos/WFYZ-M/Tutoring-Buddy/releases/latest')
  assert.equal(same.status, 'up-to-date', 'the shipped build must not flag itself as outdated')
  assert.equal(same.latestVersion, '1.2.0.1')

  const older = await checkForGitHubRelease({ currentVersion: '1.2.0', manual: true, fetchImpl })
  assert.equal(older.status, 'update-available', 'a 3-segment 1.2.0 build sees v1.2.0.1 as newer')
  assert.equal(older.releaseUrl, 'https://github.com/WFYZ-M/Tutoring-Buddy/releases/tag/v1.2.0.1')
})

test('parseVersionTuple handles 3-segment, 4-segment, prefixes and suffixes', () => {
  assert.deepEqual(parseVersionTuple('v1.2.0'), [1, 2, 0])
  assert.deepEqual(parseVersionTuple('1.2.0.1'), [1, 2, 0, 1])
  assert.deepEqual(parseVersionTuple('V2.10.3'), [2, 10, 3])
  assert.deepEqual(parseVersionTuple('  v1.2.0  '), [1, 2, 0])
  assert.deepEqual(parseVersionTuple('v1.2.0-beta.1'), [1, 2, 0])
  assert.deepEqual(parseVersionTuple('1.2.0.1-rc.2'), [1, 2, 0, 1])
  assert.deepEqual(parseVersionTuple('1.2.0+build.5'), [1, 2, 0])
  assert.deepEqual(parseVersionTuple('7'), [7])
  assert.deepEqual(parseVersionTuple('latest'), [])
  assert.deepEqual(parseVersionTuple(''), [])
})

test('compareVersions treats a 4-segment tag as newer than its 3-segment base', () => {
  assert.equal(compareVersions('v1.2.0.1', '1.2.0'), 1)
  assert.equal(compareVersions('v1.2.0', '1.2.0'), 0)
  assert.equal(compareVersions('v1.1.0', 'v1.2.0.1'), -1)
  assert.equal(compareVersions('1.2.0.1', 'v1.2.0.1'), 0)
})

test('compareVersions ignores pre-release suffixes and compares numeric segments', () => {
  assert.equal(compareVersions('v1.2.0-beta.1', '1.2.0'), 0)
  assert.equal(compareVersions('v1.2.0-beta.1', 'v1.2.1-beta.2'), -1)
  assert.equal(compareVersions('v2', '1.2.0'), 1)
  assert.equal(compareVersions('0.9.9', '1.0.0'), -1)
  assert.equal(compareVersions('1.10.0', '1.9.9'), 1)
  assert.equal(compareVersions('1.9', '1.9.0.0'), 0)
})

test('an unconfigured repository is silent for background checks and explicit for manual checks', async () => {
  const calls: FetchCall[] = []
  const fetchImpl = mockFetch(async () => jsonResponse(RELEASE), calls)
  // Forks/self-hosted builds that have not filled in their repository yet.
  const unconfigured = { owner: 'GITHUB_OWNER_PLACEHOLDER', repo: 'GITHUB_REPO_PLACEHOLDER' }

  const background = await checkForGitHubRelease({ ...unconfigured, currentVersion: CURRENT, fetchImpl })
  assert.equal(background.status, 'up-to-date')
  assert.equal(background.currentVersion, CURRENT)
  assert.ok(background.checkedAt)
  assert.equal(calls.length, 0, 'background checks must not hit the network while unconfigured')

  const manual = await checkForGitHubRelease({ ...unconfigured, currentVersion: CURRENT, manual: true, fetchImpl })
  assert.equal(manual.status, 'error')
  assert.ok(manual.error && manual.error.length > 0)
  assert.match(manual.error!, /更新通道/)
  assert.equal(calls.length, 0)

  const manualEn = await checkForGitHubRelease({ ...unconfigured, currentVersion: CURRENT, manual: true, locale: 'en', fetchImpl })
  assert.equal(manualEn.status, 'error')
  assert.match(manualEn.error!, /not configured/i)

  const empty = await checkForGitHubRelease({ owner: '', repo: '', currentVersion: CURRENT, manual: true, fetchImpl })
  assert.equal(empty.status, 'error')
  assert.equal(calls.length, 0, 'blank owner/repo must not hit the network either')
})

test('checkForGitHubRelease reports a newer 4-segment release with metadata and caches it', async () => {
  const calls: FetchCall[] = []
  const fetchImpl = mockFetch(
    async () => jsonResponse({ ...RELEASE, tag_name: 'v1.2.0.1' }),
    calls
  )

  const result = await checkForGitHubRelease({
    owner: 'acme',
    repo: 'tutor-buddy',
    currentVersion: CURRENT,
    fetchImpl
  })

  assert.equal(calls.length, 1)
  assert.equal(calls[0].url, 'https://api.github.com/repos/acme/tutor-buddy/releases/latest')
  const headers = calls[0].init?.headers as Record<string, string>
  assert.equal(headers.Accept, 'application/vnd.github+json')
  assert.equal(headers['User-Agent'], 'Tutoring-Buddy')
  assert.ok(calls[0].init?.signal instanceof AbortSignal, 'request must carry an abort signal')

  assert.equal(result.status, 'update-available')
  assert.equal(result.currentVersion, CURRENT)
  assert.equal(result.latestVersion, '1.2.0.1')
  assert.equal(result.releaseTag, 'v1.2.0.1')
  assert.equal(result.releaseName, RELEASE.name)
  assert.equal(result.releaseNotes, RELEASE.body)
  assert.equal(result.releaseUrl, RELEASE.html_url)
  assert.equal(result.publishedAt, RELEASE.published_at)
  assert.ok(!Number.isNaN(Date.parse(result.checkedAt)))

  const cached = getCachedUpdateCheckResult()
  assert.ok(cached)
  assert.equal(cached!.releaseTag, 'v1.2.0.1')
  assert.equal(cached!.status, 'update-available')
})

test('checkForGitHubRelease stays quiet when the latest tag is not newer', async () => {
  for (const tag of ['v1.2.0', 'v1.1.9', 'v1.2.0-beta.3']) {
    const fetchImpl = mockFetch(async () => jsonResponse({ ...RELEASE, tag_name: tag }))
    const result = await checkForGitHubRelease({
      owner: 'acme',
      repo: 'tutor-buddy',
      currentVersion: CURRENT,
      fetchImpl
    })
    assert.equal(result.status, 'up-to-date', `expected up-to-date for ${tag}`)
    assert.equal(result.latestVersion, tag.replace(/^v/i, ''))
  }
})

test('network failures, 404 and rate limiting resolve to friendly errors without console noise', async () => {
  const originalError = console.error
  const logged: unknown[][] = []
  console.error = (...args: unknown[]) => {
    logged.push(args)
  }
  try {
    const offline = await checkForGitHubRelease({
      owner: 'acme',
      repo: 'tutor-buddy',
      currentVersion: CURRENT,
      fetchImpl: mockFetch(async () => {
        throw new TypeError('fetch failed')
      })
    })
    assert.equal(offline.status, 'error')
    assert.match(offline.error!, /网络|network/i)
    assert.ok(offline.checkedAt)

    const timeout = await checkForGitHubRelease({
      owner: 'acme',
      repo: 'tutor-buddy',
      currentVersion: CURRENT,
      fetchImpl: mockFetch(async () => {
        const error = new Error('The operation was aborted due to timeout')
        error.name = 'TimeoutError'
        throw error
      })
    })
    assert.equal(timeout.status, 'error')
    assert.match(timeout.error!, /超时|timed out/i)

    const missing = await checkForGitHubRelease({
      owner: 'acme',
      repo: 'tutor-buddy',
      currentVersion: CURRENT,
      fetchImpl: mockFetch(async () => jsonResponse({ message: 'Not Found' }, 404))
    })
    assert.equal(missing.status, 'error')
    assert.match(missing.error!, /发布|release|404/i)

    const limited = await checkForGitHubRelease({
      owner: 'acme',
      repo: 'tutor-buddy',
      currentVersion: CURRENT,
      fetchImpl: mockFetch(async () => jsonResponse({ message: 'rate limited' }, 403))
    })
    assert.equal(limited.status, 'error')
    assert.match(limited.error!, /频繁|rate/i)
  } finally {
    console.error = originalError
  }
  assert.equal(logged.length, 0, 'background checks must never log failures')
})

test('invalid JSON and missing tag names resolve to an error instead of throwing', async () => {
  const badJson = await checkForGitHubRelease({
    owner: 'acme',
    repo: 'tutor-buddy',
    currentVersion: CURRENT,
    fetchImpl: mockFetch(async () => new Response('not-json', { status: 200 }))
  })
  assert.equal(badJson.status, 'error')

  const noTag = await checkForGitHubRelease({
    owner: 'acme',
    repo: 'tutor-buddy',
    currentVersion: CURRENT,
    fetchImpl: mockFetch(async () => jsonResponse({ name: 'no tag here' }))
  })
  assert.equal(noTag.status, 'error')
})

test('scheduleStartupUpdateCheck honours the switch, smoke mode and audit mode', async () => {
  const calls: FetchCall[] = []
  const fetchImpl = mockFetch(async () => jsonResponse(RELEASE), calls)
  const options = { owner: 'acme', repo: 'tutor-buddy', currentVersion: CURRENT, delayMs: 5, fetchImpl }

  scheduleStartupUpdateCheck({ ...options, autoCheckUpdates: false })
  scheduleStartupUpdateCheck({ ...options, autoCheckUpdates: true, isSmokeTest: true })
  scheduleStartupUpdateCheck({ ...options, autoCheckUpdates: true, isAudit: true })
  await new Promise((resolve) => setTimeout(resolve, 30))
  assert.equal(calls.length, 0)

  let seen: string | null = null
  scheduleStartupUpdateCheck({
    ...options,
    autoCheckUpdates: true,
    onResult: (result) => {
      seen = result.status
    }
  })
  await new Promise((resolve) => setTimeout(resolve, 60))
  assert.equal(calls.length, 1)
  assert.equal(seen, 'update-available')
})

test('a hanging or synchronously throwing fetch still resolves to an error for manual and background checks', async () => {
  const originalError = console.error
  const logged: unknown[][] = []
  console.error = (...args: unknown[]) => {
    logged.push(args)
  }
  try {
    // Never settles unless the checker's own AbortSignal fires.
    const hanging = mockFetch(
      (_url, init) =>
        new Promise<Response>((_resolve, reject) => {
          init?.signal?.addEventListener('abort', () => reject(init.signal?.reason ?? new Error('aborted')))
        })
    )
    const timedOut = await checkForGitHubRelease({ owner: 'acme', repo: 'hang', currentVersion: CURRENT, manual: true, timeoutMs: 25, fetchImpl: hanging })
    assert.equal(timedOut.status, 'error')
    assert.match(timedOut.error!, /超时|timed out/i)

    const throwsSync = (() => {
      throw new TypeError('getaddrinfo ENOTFOUND api.github.com')
    }) as unknown as typeof fetch
    for (const manual of [true, false]) {
      const result = await checkForGitHubRelease({ owner: 'acme', repo: 'offline', currentVersion: CURRENT, manual, locale: 'en', fetchImpl: throwsSync })
      assert.equal(result.status, 'error')
      assert.equal(result.currentVersion, CURRENT)
      assert.ok(result.error && result.error.length > 0)
    }
  } finally {
    console.error = originalError
  }
  assert.equal(logged.length, 0)
})

test('package.json release metadata stays consistent with the update checker constants', async () => {
  const { readFileSync } = await import('node:fs')
  const pkg = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8')) as {
    version: string
    repository?: { url?: string }
    build: { buildVersion?: string; publish?: Array<{ provider: string; owner: string; repo: string }>; win?: { icon?: string }; portable?: { artifactName?: string } }
  }
  assert.equal(pkg.version, '1.2.0')
  assert.equal(pkg.build.buildVersion, '1.2.0.1')
  assert.equal(compareVersions(pkg.build.buildVersion!, pkg.version), 1)
  assert.equal(pkg.repository?.url, `https://github.com/${GITHUB_OWNER}/${GITHUB_REPO}.git`)
  assert.deepEqual(pkg.build.publish, [{ provider: 'github', owner: GITHUB_OWNER, repo: GITHUB_REPO }])
  assert.equal(pkg.build.win?.icon, 'build/icon.ico')
  assert.ok(
    pkg.build.portable?.artifactName?.includes(`v${pkg.build.buildVersion}`),
    'the portable artifact name must carry the 4-segment build version'
  )
})
