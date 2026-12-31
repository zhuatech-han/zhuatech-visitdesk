/* 知华科技（上海如静知华信息科技有限公司） · https://www.zhuatech.cn/ · 商业授权微信 zhuatech / zhuatech2 */
import { randomUUID, randomBytes } from 'node:crypto'
const H = 3600000,
  D = 24 * H
const edges = [0, 8, 10, 12, 14, 16, 18, 21, 24]
const date = (n) => new Date(n + 8 * H).toISOString().slice(0, 10)
const valid = (v, m = '请检查填写内容') => {
  if (!v) throw Error(m)
}
const clean = (v, max, min = 1) => {
  valid(
    typeof v === 'string' &&
      v.trim().length >= min &&
      v.trim().length <= max &&
      !/[\x00-\x1f]/.test(v),
  )
  return v.trim()
}
function mobile(v) {
  valid(typeof v === 'string' && /^1[3-9]\d{9}$/.test(v), '请填写正确的手机号')
  return v
}
const waiting = (t) => ['pending', 'approved'].includes(t.status)
const occupies = (t) => waiting(t) || ['inside', 'departed'].includes(t.status)
const canGate = (r) => r === 'admin' || r === 'gate' || r.endsWith('+gate')
const team = (role, t) => role === 'admin' || role.split('+')[0] === t.service
const review = (role, t) => role === 'admin' || (t.mode === 'team' && team(role, t))
const badge = () => randomBytes(6).toString('hex').toUpperCase()
export const initial = () => ({ seq: 0, visits: [], blocks: [] })
// Shanghai time. The end instant is excluded. A visit already inside never expires.
export function advance(q, now) {
  let changed = false
  for (const t of q.visits)
    if (waiting(t) && now >= t.end) {
      t.status = 'expired'
      delete t.pass
      t.version++
      changed = true
    }
  return changed
}
function calendar(q, site, now, except) {
  const midnight = Math.floor((now + 8 * H) / D) * D - 8 * H
  const totals = new Map()
  for (const t of q.visits)
    if (t !== except && occupies(t)) totals.set(t.start, (totals.get(t.start) || 0) + t.size)
  return Array.from({ length: site.days }, (_, i) => {
    const d = midnight + i * D
    const slots = site.slots
      .slice()
      .sort((a, b) => a - b)
      .map((index) => {
        const start = d + edges[index] * H,
          end = d + edges[index + 1] * H
        return { index, start, end, left: Math.max(0, site.capacity - (totals.get(start) || 0)) }
      })
      .filter((v) => v.end > now)
    return { day: date(d), slots }
  })
}
function schedule(q, b, t, site, now, except) {
  valid(b.siteVersion === site.version, '预约设置已更新，请刷新')
  valid(!q.blocks.some((x) => x.phone === t.phone), '当前无法预约，请联系前台')
  const slot = calendar(q, site, now, except)
    .find((x) => x.day === b.day)
    ?.slots.find((v) => v.index === b.slot)
  valid(slot, '当前时段已关闭')
  valid(t.size <= slot.left, '剩余名额不足')
  const same = q.visits.filter(
    (x) => x !== except && x.phone === t.phone && x.day === b.day && occupies(x),
  )
  valid(!same.some((x) => x.start === slot.start), '该手机号已预约此时段')
  valid(same.length < site.limit, '已达当日预约上限')
  Object.assign(t, {
    day: b.day,
    slot: b.slot,
    start: slot.start,
    end: slot.end,
    mode: site.mode,
    status: site.mode === 'auto' ? 'approved' : 'pending',
  })
  delete t.pass
  delete t.reason
  delete t.approver
  delete t.reviewed
  if (t.status === 'approved') {
    t.pass = badge()
    t.approver = '系统'
    t.reviewed = now
  }
}
function identity(b, site) {
  const name = clean(b.name, 20),
    phone = mobile(b.phone)
  const company = clean(b.company ?? '', 50, site.companyRequired ? 1 : 0)
  const plate = clean(b.plate ?? '', 10, 0).toUpperCase()
  valid(
    !plate || (site.plateEnabled && /^[\u4e00-\u9fa5A-Z0-9·-]{5,10}$/.test(plate)),
    '请核对车牌',
  )
  const party = b.party ?? []
  valid(
    Array.isArray(party) && party.length < 10 && (site.partyEnabled || party.length === 0),
    '同行人员最多 9 人',
  )
  const names = party.map((v) => clean(v, 20))
  valid(new Set([name, ...names]).size === names.length + 1, '同行人姓名不可重复')
  return {
    name,
    phone,
    company,
    plate,
    party: names,
    size: names.length + 1,
    purpose: clean(b.purpose, 80),
  }
}
function lookup(q, b, now) {
  const pass = clean(b.pass, 12, 12).toUpperCase()
  const t = q.visits.find((v) => v.pass === pass && v.status === 'approved')
  valid(t && now < t.end, '通行码无效或已使用')
  valid(now >= t.start, '尚未到预约时段')
  valid(!q.blocks.some((x) => x.phone === t.phone), '已限制入场')
  return t
}
// All writes run against an isolated snapshot under the Spring transaction's store lock.
export function change(q, b, owner, site, role, now, operator) {
  const { op } = b
  if (op === 'block' || op === 'unblock') {
    valid(role === 'admin')
    if (op === 'unblock') {
      const index = q.blocks.findIndex((v) => v.id === b.id)
      valid(index >= 0, '记录已更新')
      return q.blocks.splice(index, 1)[0].id
    }
    const phone = mobile(b.phone)
    valid(!q.blocks.some((x) => x.phone === phone), '已在限制名单中')
    const block = { id: randomUUID(), phone, reason: clean(b.reason, 80), at: now, operator }
    q.blocks.unshift(block)
    for (const t of q.visits)
      if (t.phone === phone && waiting(t)) {
        t.status = 'revoked'
        t.reason = '预约已撤销，请联系前台'
        t.version++
        t.reviewed = now
        t.approver = operator
        delete t.pass
      }
    return block.id
  }
  if (op === 'apply' || op === 'counter') {
    const offline = op === 'counter'
    valid(offline ? canGate(role) : owner && b.agree === true, '请先确认登记授权')
    valid(Object.hasOwn(site.services, b.service) && typeof b.service === 'string')
    valid(
      typeof b.request === 'string' &&
        /^[a-f0-9]{32}$/.test(b.request) &&
        !q.visits.some((t) => t.request === b.request),
      '请勿重复提交',
    )
    const t = {
      ...identity(b, site),
      id: randomUUID(),
      code: 'V' + String(q.seq + 1).padStart(6, '0'),
      at: now,
      request: b.request,
      owner: offline ? null : owner,
      version: 1,
      source: offline ? '前台' : '线上',
      service: b.service,
      department: site.services[b.service],
      host: site.hosts[b.service],
      createdBy: operator,
    }
    schedule(q, b, t, site, now)
    q.seq++
    q.visits.unshift(t)
    return t.code
  }
  if (op === 'verify') {
    valid(canGate(role))
    return lookup(q, b, now).code
  }
  const t = q.visits.find((v) => v.id === b.id)
  if (op === 'cancel' || op === 'reschedule') valid(t && owner && t.owner === owner, '未找到预约')
  else if (op === 'enter' || op === 'leave') valid(t && canGate(role), '无门岗权限')
  else valid(t && review(role, t), '无审批权限')
  valid(t.version === b.version, '记录已变化，请刷新')
  if (op === 'cancel') {
    valid(waiting(t))
    t.status = 'cancelled'
    delete t.pass
  } else if (op === 'reschedule') {
    valid(waiting(t) && !(b.day === t.day && b.slot === t.slot), '请选择其他开放时段')
    schedule(q, b, t, site, now, t)
    t.rescheduled = now
  } else if (['approve', 'reject', 'revoke'].includes(op)) {
    valid(t.status === (op === 'revoke' ? 'approved' : 'pending'), '当前状态不可审批')
    if (op === 'approve') {
      t.pass = badge()
      t.status = 'approved'
    } else {
      delete t.pass
      t.reason = clean(b.reason, 80)
      t.status = op === 'reject' ? 'rejected' : 'revoked'
    }
    t.approver = operator
    t.reviewed = now
  } else if (op === 'enter') {
    valid(t.status === 'approved' && t.start <= now && now < t.end, '不在可入场时段')
    valid(t.source === '前台' ? b.checked === true : lookup(q, b, now) === t, '请核对预约凭证')
    valid(
      !q.visits.some((x) => x.status === 'inside' && x.phone === t.phone),
      '该手机号尚未登记离场',
    )
    t.status = 'inside'
    t.arrived = now
    t.entryBy = operator
    delete t.pass
  } else if (op === 'leave') {
    valid(t.status === 'inside', '该访客未入场')
    t.status = 'departed'
    t.departed = now
    t.exitBy = operator
  } else throw Error('无效操作')
  t.version++
  return t.code
}
export function snapshot(q, owner, role, site, now) {
  const visits = []
  for (const t of q.visits) {
    const mine = !!owner && t.owner === owner
    const managed =
      team(role, t) ||
      (canGate(role) &&
        (['approved', 'inside', 'departed'].includes(t.status) || t.source === '前台'))
    if (!mine && !managed) continue
    const { owner: cookie, request, pass, createdBy, approver, entryBy, exitBy, ...v } = t
    visits.push({
      ...v,
      mine,
      managed,
      reviewable: review(role, t),
      ...(mine && t.status === 'approved' ? { pass } : {}),
      ...(managed ? { createdBy, approver, entryBy, exitBy } : {}),
    })
  }
  return {
    site,
    now,
    visits,
    days: calendar(q, site, now),
    blocks: role === 'admin' ? q.blocks : [],
    scope: role,
  }
}
