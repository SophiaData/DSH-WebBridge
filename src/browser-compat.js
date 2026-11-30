import { realpathSync } from 'node:fs'
import { homedir } from 'node:os'
import { posix, win32 } from 'node:path'
import { BridgeError } from './envelope.js'

function resolveProfileAlias(directory, paths, realpath) {
  const missing = []
  let current = directory
  while (true) {
    try { return paths.join(realpath(current), ...missing) } catch (error) {
      if (error.code !== 'ENOENT') return directory
    }
    const parent = paths.dirname(current)
    if (parent === current) return directory
    missing.unshift(paths.basename(current))
    current = parent
  }
}

/** Validate before creating or opening browser data. Return the absolute path to use. */
export function validateBrowserProfileDir(profileDir, {
  platform = process.platform,
  homeDir = homedir(),
  env = process.env,
  realpath = platform === process.platform ? realpathSync.native : undefined,
} = {}) {
  if (!profileDir) return profileDir
  const paths = platform === 'win32' ? win32 : posix
  const directory = paths.resolve(profileDir)
  const defaults = new Set()
  if (platform === 'win32') {
    const homeLocal = paths.join(homeDir, 'AppData', 'Local')
    for (const base of [homeLocal, env.LOCALAPPDATA || homeLocal]) {
      defaults.add(paths.resolve(base, 'Google', 'Chrome', 'User Data'))
    }
  } else if (platform === 'darwin') {
    defaults.add(paths.resolve(homeDir, 'Library', 'Application Support', 'Google', 'Chrome'))
  } else if (platform === 'linux') {
    const homeConfig = paths.join(homeDir, '.config')
    for (const base of [homeConfig, env.CHROME_CONFIG_HOME || env.XDG_CONFIG_HOME || homeConfig]) {
      defaults.add(paths.resolve(base, 'google-chrome'))
    }
    defaults.add(paths.resolve(env.XDG_CONFIG_HOME || homeConfig, 'chromium'))
    defaults.add(paths.resolve(homeConfig, 'chromium'))
  }

  function matchesDefault(target, roots) {
    const compare = path => platform === 'win32' ? win32.toNamespacedPath(path).toLowerCase() : path
    const candidate = compare(target)
    return roots.some(root => {
      const parent = compare(root)
      return candidate === parent || candidate.startsWith(parent + paths.sep)
    })
  }

  const roots = [...defaults]
  if (matchesDefault(directory, roots) || (realpath && roots.length && matchesDefault(
    resolveProfileAlias(directory, paths, realpath), roots.map(root => resolveProfileAlias(root, paths, realpath)),
  ))) {
    throw new BridgeError('unsafe-browser-profile', '不能使用 Chrome 的日常用户数据目录。请将 browserProfileDir 设置为独立目录。')
  }
  return directory
}

export function signedInChatgptProfile(url, document, visible) {
  if (!/^https:\/\/chatgpt\.com(?:\/|$)/i.test(url) || /\/(?:auth|login|signin)(?:\/|\?|$)/i.test(url)) return false
  return Array.from(document.querySelectorAll('button[aria-label="打开个人资料菜单"],button[aria-label="Open profile menu"]'))
    .some(button => visible(button) && Boolean((button.innerText || '').trim()))
}

/** Correct a text-only login false positive without disabling real auth guards. */
export function patchChatgptLoginDetection(source) {
  if (source.includes('WebBridge: signed-in ChatGPT profile')) return source
  const marker = /const loggedIn =\r?\n\s*\/退出登录/
  if (!marker.test(source)) return source
  return source.replace(marker, `// WebBridge: signed-in ChatGPT profile is stronger evidence than words in a reply.
      const chatgptProfile = (${signedInChatgptProfile.toString()})(url, document, visible);
      const loggedIn = chatgptProfile ||
        /退出登录`)
}
