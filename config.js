/* 知华科技（上海如静知华信息科技有限公司） · https://www.zhuatech.cn/ · 商业授权微信 zhuatech / zhuatech2 */
import { readFileSync } from 'node:fs'
const defaults = JSON.parse(readFileSync(new URL('./site.json', import.meta.url), 'utf8'))
export const loadSite = () => validateSite(structuredClone(defaults))
const number = (v, max) => Number.isSafeInteger(v) && v > 0 && v <= max
const directory = (obj) =>
  obj &&
  Object.keys(obj).sort().join('') === 'ABCD' &&
  Object.values(obj).every((x) => typeof x === 'string' && x.trim() && x.length <= 20)
export function validateSite(s) {
  if (
    Object.keys(s).sort().join('|') !== Object.keys(defaults).sort().join('|') ||
    !['name', 'address', 'phone', 'notice'].every(
      (k) => typeof s[k] === 'string' && s[k].length <= 100,
    ) ||
    !s.name.trim() ||
    !s.address.trim() ||
    !directory(s.services) ||
    new Set(Object.values(s.services).map((v) => v.trim())).size !== 4 ||
    !directory(s.hosts) ||
    !number(s.version, 2147483647) ||
    !number(s.days, 30) ||
    !number(s.capacity, 999) ||
    !number(s.limit, 30) ||
    !['auto', 'team', 'admin'].includes(s.mode) ||
    !['companyRequired', 'plateEnabled', 'partyEnabled'].every((k) => typeof s[k] === 'boolean') ||
    !Array.isArray(s.slots) ||
    !s.slots.length ||
    s.slots.length !== new Set(s.slots).size ||
    s.slots.some((v) => !Number.isInteger(v) || v < 0 || v > 7)
  )
    throw Error('请核对园区、接待组、预约限制和开放时段')
  return s
}
