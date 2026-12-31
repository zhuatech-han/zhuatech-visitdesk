/* 知华科技（上海如静知华信息科技有限公司） · https://www.zhuatech.cn/ · 商业授权微信 zhuatech / zhuatech2 */
import test from 'node:test'
import assert from 'node:assert/strict'
import { randomBytes } from 'node:crypto'
import { initial, change, advance, snapshot } from '../visits.js'
import { loadSite, validateSite } from '../config.js'
const now = Date.parse('2026-12-31T09:00:00+08:00'),
  next = '2027-01-01'
const phone = '13800000000'
function fixture(options = {}) {
  const q = initial(),
    site = { ...loadSite(), ...options }
  const act = (b = {}, role = 'guest', owner = 'g', at = now) =>
    change(
      q,
      {
        op: 'apply',
        name: '林一',
        phone,
        service: 'A',
        purpose: '洽谈',
        day: '2026-12-31',
        slot: 1,
        siteVersion: 1,
        agree: true,
        request: randomBytes(16).toString('hex'),
        ...b,
      },
      owner,
      site,
      role,
      at,
      role,
    )
  const view = (role = 'guest', owner = 'g') => snapshot(q, owner, role, site, now)
  const step = (op, role, more = {}, at = now) => {
    const { id, version } = q.visits[0]
    return act({ id, version, op, ...more }, role, 'g', at)
  }
  return { q, act, step, site, view }
}
for (const [name, b] of Object.entries({
  手机: { phone: '110' },
  空姓名: { name: ' ' },
  未授权: { agree: false },
  越界部门: { service: 'E' },
  伪造时段: { slot: '1' },
  跨月越界: { day: '2027-01-07' },
  过期时段: { slot: 0 },
  车牌: { plate: '!' },
  重复同行: { party: ['林一'] },
  超额: { party: Array.from({ length: 10 }, (_, i) => '人' + i) },
  过期配置: { siteVersion: 2 },
}))
  test('拒绝' + name, () => {
    const { act, q } = fixture()
    assert.throws(() => act(b))
    assert.equal(q.visits.length, 0)
  })
test('跨年展示和截止时间', () => {
  const { view } = fixture()
  assert.equal(view().days[1].day, next)
  assert.equal(view().days[0].slots[0].index, 1)
})
test('同行占位，撤销释放', () => {
  const { act, view, step } = fixture({ capacity: 2 })
  act({ party: ['周一'] })
  assert.equal(view().days[0].slots[0].left, 0)
  assert.throws(() => act({ phone: '13800000001' }))
  step('cancel', 'guest')
  assert.equal(view().days[0].slots[0].left, 2)
})
test('限次与跨部门去重', () => {
  const { act } = fixture({ limit: 2 })
  act()
  assert.throws(() => act({ service: 'B' }))
  act({ slot: 2 })
  assert.throws(() => act({ slot: 3 }))
})
test('请求重放', () => {
  const { q, act } = fixture()
  act()
  assert.throws(() => act({ slot: 3, request: q.visits[0].request }))
})
test('访客和审批范围隔离', () => {
  const { act, view, q, step } = fixture()
  act()
  const { id } = q.visits[0]
  assert(!JSON.stringify(view('guest', 'other')).includes(phone))
  assert.equal(view('B', 'other').visits.length, 0)
  assert.throws(() => act({ op: 'cancel', id, version: 1 }, 'guest', 'other'))
  assert.throws(() => step('approve', 'B'))
  step('approve', 'A')
  assert(!view('gate', 'guard').visits[0].pass)
  assert(!view().visits[0].owner)
})
test('管理员统一审批', () => {
  const { act, step } = fixture({ mode: 'admin' })
  act()
  assert.throws(() => step('approve', 'A'))
  step('approve', 'admin')
})
test('拒绝需原因', () => {
  const { act, step, q } = fixture()
  act()
  assert.throws(() => step('reject', 'A'))
  step('reject', 'A', { reason: '请改约' })
  assert.equal(q.visits[0].status, 'rejected')
})
test('自动通过，改期更换通行码', () => {
  const { act, step, q } = fixture({ mode: 'auto' })
  act()
  const { pass } = q.visits[0]
  step('reschedule', 'guest', { day: next })
  assert.notEqual(q.visits[0].pass, pass)
  assert.throws(() => act({ op: 'verify', pass }, 'gate'))
  assert.throws(() => step('enter', 'gate', { pass: q.visits[0].pass }))
})
test('撤销后旧码不能使用', () => {
  const { act, step, q } = fixture()
  act()
  step('approve', 'A')
  const { pass } = q.visits[0]
  step('revoke', 'A', { reason: '访客改约' })
  assert.throws(() => step('verify', 'gate', { pass }))
})
test('到时自动失效', () => {
  const { act, q } = fixture({ mode: 'auto' })
  act()
  const t = q.visits[0]
  assert(!advance(q, t.end - 1))
  assert(advance(q, t.end))
  assert(!t.pass)
  assert.equal(t.status, 'expired')
})
test('凭证与预约绑定，防重复入场', () => {
  const { act, step, q } = fixture({ mode: 'auto' })
  act()
  const { pass } = q.visits[0]
  act({ phone: '13800000001' })
  assert.throws(() => step('enter', 'gate', { pass }))
  const code = q.visits[0].pass
  step('enter', 'gate', { pass: code })
  assert.throws(() => step('verify', 'gate', { pass: code }))
  assert.throws(() => step('enter', 'gate', { pass: code }))
})
test('跨日离场，禁重复离场', () => {
  const { act, step, q } = fixture({ mode: 'auto' })
  act()
  step('enter', 'gate', { pass: q.visits[0].pass })
  const later = now + 86400000
  assert(!advance(q, later))
  step('leave', 'gate', {}, later)
  assert.equal(q.visits[0].departed, later)
  assert.throws(() => step('leave', 'gate', {}, later))
})
test('限制名单撤销预约，解禁不恢复', () => {
  const { act, q, view } = fixture({ mode: 'auto' })
  act()
  act({ op: 'block', reason: '内部说明' }, 'admin')
  assert.throws(() => act())
  assert(!JSON.stringify(view()).includes('内部说明'))
  act({ op: 'unblock', id: q.blocks[0].id }, 'admin')
  assert.equal(q.visits[0].status, 'revoked')
  act()
})
test('已入场仍可离场', () => {
  const { act, q, step } = fixture({ mode: 'auto' })
  act()
  step('enter', 'gate', { pass: q.visits[0].pass })
  act({ op: 'block', reason: '人工核实' }, 'admin')
  step('leave', 'gate')
})
test('前台代登记须核对', () => {
  const { act, step } = fixture({ mode: 'auto' })
  act({ op: 'counter' }, 'gate')
  assert.throws(() => step('enter', 'gate'))
  step('enter', 'gate', { checked: true })
})
test('停用车牌和同行，单位必填', () => {
  const { act } = fixture({ companyRequired: true, plateEnabled: false, partyEnabled: false })
  assert.throws(() => act())
  assert.throws(() => act({ company: '甲', party: ['周一'] }))
  assert.throws(() => act({ company: '甲', plate: '沪A12345' }))
})
test('版本冲突', () => {
  const { act, q, step } = fixture()
  act()
  step('approve', 'A')
  assert.throws(() => act({ op: 'cancel', id: q.visits[0].id, version: 1 }))
})
test('配置校验', () => {
  const site = loadSite()
  for (const v of [
    { mode: 'open' },
    { slots: [] },
    { capacity: 0 },
    { limit: 31 },
    { slots: [0, 0] },
    { extra: 2 },
  ])
    assert.throws(() => validateSite({ ...site, ...v }))
})
