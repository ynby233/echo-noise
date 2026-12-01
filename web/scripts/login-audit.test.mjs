import assert from 'node:assert/strict'
import { readFile, readdir } from 'node:fs/promises'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { readAdminPanelSource } from './admin-panel-source.mjs'

const webRoot = dirname(dirname(fileURLToPath(import.meta.url)))
const repoRoot = dirname(webRoot)

const component = await readAdminPanelSource()
const securityController = await readFile(join(repoRoot, 'internal/controllers/security.go'), 'utf8')
const loginControllerFiles = (await readdir(join(repoRoot, 'internal/controllers')))
  .filter((name) => name.endsWith('.go'))
  .map((name) => readFile(join(repoRoot, 'internal/controllers', name), 'utf8'))
const loginController = (await Promise.all(loginControllerFiles)).join('\n')
const loginSession = await readFile(join(repoRoot, 'internal/controllers/mobile_setup_controller.go'), 'utf8')
const sessionPackage = await readFile(join(repoRoot, 'pkg/session.go'), 'utf8')
const routes = await readFile(join(repoRoot, 'internal/routers/routers.go'), 'utf8')
const securityModel = await readFile(join(repoRoot, 'internal/models/security.go'), 'utf8')
const migrate = await readFile(join(repoRoot, 'internal/models/migrate.go'), 'utf8')
const userStore = await readFile(join(webRoot, 'store/user.ts'), 'utf8')
const useUser = await readFile(join(webRoot, 'composables/useUser.ts'), 'utf8')

assert.match(
  securityModel,
  /type\s+SecurityLoginAudit\s+struct\s*\{[\s\S]*?UserID\s+uint[\s\S]*?Username\s+string[\s\S]*?IsAdmin\s+bool[\s\S]*?IsPrimary\s+bool[\s\S]*?Action\s+string[\s\S]*?IP\s+string[\s\S]*?UserAgent\s+string[\s\S]*?\}/,
  'login audit model must store user identity, administrator role, action, IP, and user agent'
)

assert.match(
  migrate,
  /AutoMigrate\([\s\S]*?&SecurityLoginAudit\{\}[\s\S]*?\)/,
  'login audit table must be included in database migration'
)

assert.match(
  securityController,
  /func\s+recordUserLoginAudit\(c \*gin\.Context, user \*models\.User, action string\) error \{[\s\S]*?user\s*==\s*nil\s*\|\|\s*user\.ID\s*==\s*0[\s\S]*?isPrimaryAdmin\s*:=\s*user\.IsAdmin\s*&&\s*user\.ID\s*==\s*models\.PrimaryAdminUserID[\s\S]*?RecordPrimaryAdmin[\s\S]*?IsAdmin:\s*user\.IsAdmin[\s\S]*?IsPrimary:\s*isPrimaryAdmin[\s\S]*?Action:\s*normalizeLoginAuditAction\(action\)[\s\S]*?c\.ClientIP\(\)[\s\S]*?db\.Create\(&audit\)/,
  'login audit recording must include ordinary users and delegated administrators while applying the site-owner policy and using gin ClientIP()'
)

assert.match(
  loginSession,
  /func\s+establishLoginSession[\s\S]*?session\.Set\("user_id",\s*user\.ID\)[\s\S]*?return\s+session\.Save\(\)/,
  'the shared login-session helper must persist the authenticated session'
)

assert.match(
  loginController,
  /safeUser\s*:=\s*\*user[\s\S]*?safeUser\.Password\s*=\s*""[\s\S]*?establishLoginSession\(c,\s*user\)[\s\S]*?_\s*=\s*recordUserLoginAudit\(c,\s*user,\s*loginAuditActionLogin\)[\s\S]*?c\.JSON\(http\.StatusOK,\s*dto\.OK\(selfUserResponse\(safeUser\),\s*"登录成功"\)\)/,
  'successful password login should redact a response copy, save the session, record the login audit, and only then respond'
)

const auditRecordCalls = loginController.match(/recordUserLoginAudit\(c,\s*\*?user,\s*loginAuditActionLogin\)/g) || []
assert.ok(
  auditRecordCalls.length >= 1,
  'successful password login should record account login audits'
)

assert.match(
  loginController,
  /func\s+Logout\(c \*gin\.Context\)[\s\S]*?recordSessionLogoutAudit\(c,\s*session\)[\s\S]*?pkg\.ClearUserSession\(c\)/,
  'logout should record the audit before clearing the session'
)

assert.match(
  loginController,
  /if err := pkg\.ClearUserSession\(c\); err != nil \{[\s\S]*?http\.StatusInternalServerError[\s\S]*?return\s*\}/,
  'logout must report a session persistence failure instead of claiming success'
)

assert.match(
  sessionPackage,
  /func ClearUserSession\(c \*gin\.Context\) error \{[\s\S]*?session\.Clear\(\)[\s\S]*?session\.Options\(sessionCookieOptions\(-1,[\s\S]*?return session\.Save\(\)/,
  'logout and expired-session cleanup must delete the browser cookie instead of saving a long-lived empty cookie'
)

assert.match(
  userStore,
  /const logout = async \(\) => \{[\s\S]*?postRequest\("user\/logout"[\s\S]*?if \(!response \|\| response\.code !== 1\) return false[\s\S]*?clearUserStatus[\s\S]*?return true/,
  'the user store must call the registered logout route and clear local identity only after server success'
)

assert.match(
  useUser,
  /const logout = async \(\) => \{[\s\S]*?const ok = await userStore\.logout\(\)[\s\S]*?if \(!ok\) \{[\s\S]*?color: 'error'[\s\S]*?return false[\s\S]*?router\.push\('\/'\)[\s\S]*?return true/,
  'logout UI must surface failure without navigating away or pretending that the session ended'
)

assert.match(
  component,
  /const handleLogout = async \(\) => \{\s*await logout\(\)\s*\}/,
  'all status-panel logout buttons must use the shared verified logout flow'
)

assert.match(
  loginController,
  /recordUserLoginAudit\(c,\s*&user,\s*loginAuditActionLogout\)/,
  'logout should record account logout audits with the logout action'
)

assert.match(
  securityController,
  /func\s+GetLoginAudits\(c \*gin\.Context\)[\s\S]*?Limit\(limit\)[\s\S]*?Query\("username"\)[\s\S]*?Query\("ip"\)[\s\S]*?Query\("action"\)[\s\S]*?Find\(&audits\)/,
  'admin login audit API should list recent audits and support username/IP/action filters'
)

assert.match(
  routes,
  /security\.GET\("\/login-audits",\s*middleware\.(?:AdminAuthMiddleware\(\)|RequireCapability\(authorization\.CapabilityLoginAuditsView\)),\s*controllers\.GetLoginAudits\)/,
  'login audit API must live under the existing capability-protected security route group'
)

assert.match(
  component,
  /type\s+AdminSectionKey\s*=\s*[\s\S]*?'login-audits'/,
  'admin status panel must include login-audits as an admin section key'
)

assert.match(
  component,
  /\{ key: 'admin-users', label: '用户管理'[\s\S]*?\{ key: 'login-audits', label: '登录审计'[\s\S]*?\{ key: 'security', label: '安全防护'/,
  'login audit navigation must sit between user management and security protection'
)

assert.match(
  component,
  /'login-audits': \(\) => import\('\.\/LoginAuditsSection\.vue'\)/,
  'login audit page must render only for an administrator granted login-audit view capability'
)

assert.match(
  component,
  /getRequest<any>\('security\/login-audits',\s*params,\s*\{ credentials: 'include', silent: true \}\)/,
  'login audit page should call the admin security audit endpoint with credentials'
)

assert.match(
  component,
  /onMounted\(\(\) => Promise\.all\(\[loadPolicy\(\), loadPrimaryPolicy\(\), loadAudits\(\)\]\)\)/,
  'login audit list should refresh when the admin opens the audit section'
)

console.log('login audit tests passed')
