<!-- 知华科技（上海如静知华信息科技有限公司） · https://www.zhuatech.cn/ · 商业授权微信 zhuatech / zhuatech2 -->
<script setup>
import { ref, computed, onMounted, onUnmounted, nextTick } from "vue";
import QrcodeVue from "qrcode.vue";
import jsQR from "jsqr";
import SceneArt from "./SceneArt.vue";
const s = ref(),
  me = ref(),
  busy = ref(false),
  error = ref(""),
  msg = ref(""),
  query = ref(""),
  dayFilter = ref(""),
  filter = ref(""),
  pass = ref(""),
  login = ref(""),
  password = ref(""),
  dialog = ref(),
  op = ref(""),
  f = ref({}),
  current = ref(),
  route = ref("apply");

const phases = {
  pending: "待审核",
  approved: "待到访",
  inside: "在场",
  departed: "已离场",
  rejected: "已驳回",
  revoked: "已撤销",
  cancelled: "已取消",
  expired: "已过期",
};
const actions = {
  apply: "提交预约",
  counter: "代登记",
  cancel: "取消预约",
  reschedule: "改期",
  approve: "通过",
  reject: "驳回",
  revoke: "撤销通行",
  enter: "确认入场",
  leave: "登记离场",
  block: "限制预约",
  unblock: "解除限制",
};

const when = (n) =>
  new Date(n + 28800000).toISOString().slice(0, 16).replace("T", " ");
const hour = (n) => when(n).slice(-5);
const range = (t) =>
  hour(t.start) + " – " + (hour(t.end) === "00:00" ? "24:00" : hour(t.end));
const dow = (d, i) =>
  i === 0
    ? "今天"
    : i === 1
      ? "明天"
      : "周" + "日一二三四五六"[new Date(d).getUTCDay()];
const draft = ref({}),
  staff = computed(() => ["desk", "blocks", "counter"].includes(route.value));
const day = computed(() => s.value.days.find((x) => x.day === draft.value.day));
const people = computed(() => [draft.value.name, ...(draft.value.party || [])]);
const selected = computed(() =>
  day.value?.slots.find((v) => v.index === draft.value.slot),
);
const useDate = (d) => {
  draft.value.day = d.day;
  draft.value.slot = d.slots.find((v) => v.left >= people.value.length)?.index;
};
function reset() {
  draft.value = {
    name: "",
    company: "",
    purpose: "",
    phone: "",
    service: "A",
    party: [],
    plate: "",
    agree: false,
    request: Array.from(crypto.getRandomValues(new Uint8Array(16)), (x) =>
      x.toString(16).padStart(2, "0"),
    ).join(""),
  };
  if (s.value)
    useDate(
      s.value.days.find((d) => d.slots.some((v) => v.left)) || s.value.days[0],
    );
}
const all = computed(() =>
  s.value.visits.filter((t) => (staff.value ? t.managed : t.mine)),
);
const rows = computed(() =>
  all.value.filter(
    (t) =>
      (!dayFilter.value || t.day === dayFilter.value) &&
      [t.name, t.company, t.host, t.code, t.phone, t.plate, ...t.party]
        .join(" ")
        .toLowerCase()
        .includes(query.value.trim().toLowerCase()),
  ),
);
const list = computed(() =>
  rows.value.filter((t) => !filter.value || filter.value === t.status),
);
const present = computed(() =>
  all.value
    .filter((t) => t.status === "inside")
    .reduce((a, t) => a + t.size, 0),
);
const mask = (v) => v.slice(0, 3) + "****" + v.slice(-4);
function nav() {
  dialog.value?.close();
  const k = location.hash.slice(1);
  route.value = ["desk", "mine", "blocks", "counter"].includes(k) ? k : "apply";
  query.value =
    filter.value =
    dayFilter.value =
    pass.value =
    error.value =
    msg.value =
      "";
  current.value = null;
  f.value = {};
  reset();
  window.scrollTo(0, 0);
}
let seq = 0,
  timer;
async function api(path, data) {
  const r = await fetch(
    "/api/" + path,
    data
      ? {
          method: "POST",
          headers: { "Content-Type": "application/json", "X-Queue": "1" },
          body: JSON.stringify(data),
        }
      : {},
  );
  const v = await r.json().catch(() => ({}));
  if (!r.ok)
    throw Error(
      v.error ||
        (r.status === 429 ? "操作频繁，请稍后重试" : "请求未完成，请刷新重试"),
    );
  return v;
}
async function sync() {
  const token = ++seq;
  const data = await api("state");
  if (token !== seq) return;
  if (!me.value || data.signedIn !== (me.value.login !== "guest")) {
    const user = await api("me");
    if (token !== seq) return;
    me.value = user;
    if (!data.signedIn && staff.value) {
      reset();
      pass.value = "";
      dialog.value?.close();
      current.value = null;
      f.value = {};
    }
  }
  if (
    s.value &&
    s.value.site.version !== data.site.version &&
    ["apply", "counter"].includes(route.value)
  ) {
    draft.value.agree = false;
    if (!data.site.partyEnabled) draft.value.party = [];
    if (!data.site.plateEnabled) draft.value.plate = "";
    msg.value = "园区设置已更新，请核对时间和接待人";
  }
  s.value = data;
  if (!draft.value.day) reset();
}
async function run(fn) {
  if (busy.value) return;
  busy.value = true;
  error.value = msg.value = "";
  seq++;
  try {
    await fn();
  } catch (e) {
    error.value = e.message;
    await sync().catch(() => {});
  } finally {
    busy.value = false;
  }
}
async function sign(out = false) {
  await run(async () => {
    await api(
      out ? "logout" : "login",
      out ? {} : { login: login.value, password: password.value },
    );
    password.value = "";
    me.value = null;
    reset();
    pass.value = "";
    await sync();
  });
}
onMounted(() => {
  nav();
  window.addEventListener("hashchange", nav);
  run(sync);
  timer = setInterval(() => {
    if (!busy.value && !document.hidden)
      sync().catch(() => {
        error.value = "连接中断，请刷新";
      });
  }, 6000);
});
onUnmounted(() => {
  clearInterval(timer);
  window.removeEventListener("hashchange", nav);
});

async function submit() {
  await run(async () => {
    const counter = route.value === "counter";
    s.value = await api("change", {
      ...draft.value,
      op: counter ? "counter" : "apply",
      siteVersion: s.value.site.version,
    });
    reset();
    location.hash = counter ? "desk" : "mine";
  });
}
async function show(action, t = {}) {
  error.value = msg.value = "";
  op.value = action;
  current.value = t;
  f.value = {
    op: action,
    id: t.id,
    version: t.version,
    reason: "",
    phone: t.phone || "",
    day: t.day,
    slot: t.slot,
    siteVersion: s.value.site.version,
    checked: t.source === "前台",
  };
  if (action === "enter") f.value.pass = pass.value;
  await nextTick();
  dialog.value.showModal();
}
function verify() {
  return run(async () => {
    const data = await api("change", { op: "verify", pass: pass.value });
    s.value = data;
    await show(
      "enter",
      data.visits.find((v) => v.code === data.match),
    );
  });
}
async function scan(e) {
  const file = e.target.files[0];
  e.target.value = "";
  if (!file) return;
  pass.value = "";
  try {
    const pic = await createImageBitmap(file);
    const canvas = document.createElement("canvas"),
      ratio = Math.min(1, 1600 / Math.max(pic.width, pic.height));
    canvas.width = pic.width * ratio;
    canvas.height = pic.height * ratio;
    const ctx = canvas.getContext("2d");
    ctx.drawImage(pic, 0, 0, canvas.width, canvas.height);
    pic.close();
    const result = jsQR(
      ctx.getImageData(0, 0, canvas.width, canvas.height).data,
      canvas.width,
      canvas.height,
    );
    if (!/^[A-F0-9]{12}$/.test(result?.data)) throw Error();
    pass.value = result.data;
  } catch {
    error.value = "未识别通行码，请重新拍摄或手动输入";
    return;
  }
  await verify();
}
async function save() {
  await run(async () => {
    const data = { ...f.value };
    s.value = await api("change", data);
    dialog.value.close();
    filter.value = query.value = pass.value = "";
    msg.value = {
      approve: "已通过",
      enter: "已登记入场",
      leave: "已登记离场",
      block: "已限制预约",
      unblock: "已解除限制",
      reject: "已驳回",
      revoke: "已撤销通行",
      cancel: "已取消预约",
      reschedule: "已改期",
    }[data.op];
  });
}
const navigationOpen = ref(false);
</script>
<template>
  <header @keydown.esc="navigationOpen = false" @click="navigationOpen = false">
    <div class="wrap row">
      <button
        class="menu-toggle"
        aria-controls="product-menu"
        aria-label="导航菜单"
        :aria-expanded="navigationOpen"
        @click.stop="navigationOpen = !navigationOpen"
      >
        <i class="next-icon next-icon-menu next-medium" aria-hidden="true"></i>
      </button>
      <a href="#apply" class="brand row"
        ><img :src="'/brand/logo.jpg'" alt="" />知华科技</a
      ><b>访客预约</b>
      <nav id="product-menu" class="row" :class="{ open: navigationOpen }">
        <a
          v-for="(label, k) in {
            apply: '来访登记',
            mine: '我的预约',
            desk: '访客工作台',
          }"
          :key="k"
          :href="'#' + k"
          :class="{ chosen: route === k }"
          >{{ label }}</a
        >
        <a
          v-if="s?.admin"
          href="#blocks"
          :class="{ chosen: route === 'blocks' }"
          >限制名单</a
        >
        <a v-if="me?.menus.length" href="/admin.html">运营管理</a
        ><button v-if="s?.signedIn" class="link" @click="sign(true)">
          退出
        </button>
      </nav>
    </div>
    <div v-if="navigationOpen" class="menu-shade"></div>
  </header>
  <main class="wrap">
    <div
      v-if="
        error && !dialog?.open && (!s || !['apply', 'counter'].includes(route))
      "
      role="alert"
    >
      {{ error }} <button class="link" @click="run(sync)">刷新</button>
    </div>
    <p v-if="msg" role="status">{{ msg }}</p>
    <template v-if="s">
      <form
        v-if="staff && !s.signedIn"
        class="sign stack"
        @submit.prevent="sign()"
      >
        <h1>员工登录</h1>
        <label
          >账号<input
            v-model.trim="login"
            autocomplete="username"
            required /></label
        ><label
          >密码<input
            v-model="password"
            type="password"
            autocomplete="current-password"
            required
        /></label>
        <button class="primary" :disabled="busy">登录</button>
      </form>
      <p
        v-else-if="
          staff &&
          ((!s.review && !s.gate) ||
            (route === 'blocks' && !s.admin) ||
            (route === 'counter' && !s.gate))
        "
      >
        暂无此操作权限
        <a v-if="me?.menus.length" href="/admin.html">运营管理</a>
      </p>
      <section v-else-if="['apply', 'counter'].includes(route)" class="booking">
        <aside>
          <div class="park">
            <SceneArt />
            <h1>{{ s.site.name }}</h1>
            <p>{{ s.site.address }}</p>
            <p v-if="s.site.phone">{{ s.site.phone }}</p>
          </div>
          <div class="aside-info">
            <p class="muted">接待人</p>
            <b
              >{{ s.site.hosts[draft.service] }} ·
              {{ s.site.services[draft.service] }}</b
            >
            <p class="muted">到访时间</p>
            <b
              >{{ draft.day }}<br />{{
                selected ? range(selected) : "请选择时段"
              }}</b
            >
            <p>{{ s.site.notice }}</p>
          </div>
        </aside>
        <form class="application stack" @submit.prevent="submit">
          <div class="row between">
            <h1>{{ staff ? "前台代登记" : "来访预约" }}</h1>
            <a :href="staff ? '#desk' : '#mine'">{{
              staff ? "返回工作台" : "查看预约"
            }}</a>
          </div>
          <label
            >接待人<select v-model="draft.service">
              <option v-for="(v, k) in s.site.services" :key="k" :value="k">
                {{ s.site.hosts[k] }} · {{ v }}
              </option>
            </select></label
          >
          <div>
            <div class="row between">
              <b>到访日期</b><span class="muted">北京时间</span>
            </div>
            <div class="days">
              <button
                v-for="(d, i) in s.days"
                :key="d.day"
                type="button"
                :class="{ selected: d.day === draft.day }"
                :disabled="!d.slots.length"
                @click="useDate(d)"
              >
                {{ dow(d.day, i) }}<br /><b>{{
                  d.day.slice(5).replace("-", "/")
                }}</b>
              </button>
            </div>
          </div>
          <div>
            <b>到访时段</b>
            <div class="slots">
              <button
                v-for="v in day?.slots"
                :key="v.index"
                type="button"
                :disabled="v.left < people.length"
                :class="{ selected: draft.slot === v.index }"
                @click="draft.slot = v.index"
              >
                {{ range(v)
                }}<small>{{ v.left ? "余 " + v.left + " 人" : "已满" }}</small>
              </button>
            </div>
            <p v-if="!day?.slots.length" class="muted">
              当日无开放时段，请选择其他日期
            </p>
          </div>
          <h2>访客信息</h2>
          <div class="pair">
            <label
              >姓名<input
                v-model.trim="draft.name"
                required
                maxlength="20"
                autocomplete="name"
                placeholder="访客姓名"
            /></label>
            <label
              >手机号<input
                v-model.trim="draft.phone"
                type="tel"
                required
                pattern="1[3-9][0-9]{9}"
                autocomplete="tel"
                placeholder="11 位手机号"
            /></label>
            <label
              >来访单位<input
                v-model.trim="draft.company"
                :required="s.site.companyRequired"
                maxlength="50"
                :placeholder="s.site.companyRequired ? '请输入单位' : '选填'"
            /></label>
            <label v-if="s.site.plateEnabled"
              >车牌号<input
                v-model.trim="draft.plate"
                maxlength="10"
                placeholder="驾车来访时填写"
            /></label>
          </div>
          <label
            >来访事由<input
              v-model.trim="draft.purpose"
              maxlength="80"
              required
              placeholder="请简述来访事由"
          /></label>
          <div v-if="s.site.partyEnabled">
            <div v-for="(v, i) in draft.party" :key="i" class="row companion">
              <input
                v-model.trim="draft.party[i]"
                :aria-label="'同行人' + (i + 1)"
                :placeholder="'同行人 ' + (i + 1) + ' 姓名'"
                required
                maxlength="20"
              /><button
                type="button"
                class="link"
                @click="draft.party.splice(i, 1)"
              >
                移除
              </button>
            </div>
            <button
              v-if="draft.party.length < 9"
              class="link"
              type="button"
              @click="draft.party.push('')"
            >
              ＋ 添加同行人
            </button>
          </div>
          <label v-if="!staff" class="consent"
            ><input v-model="draft.agree" type="checkbox" required />
            同意将本人及已获授权的同行人信息用于预约及出入登记</label
          >
          <div class="row between">
            <span
              >{{ people.length }} 人到访 ·
              {{ s.site.mode === "auto" ? "自动审批" : "提交后待审批" }}</span
            ><button
              class="primary"
              :disabled="busy || !selected || people.length > selected.left"
            >
              {{ staff ? "提交代登记" : "提交预约" }}
            </button>
          </div>
          <p v-if="selected && people.length > selected.left" role="alert">
            名额不足，请更换时段
          </p>
          <p v-if="error" role="alert">{{ error }}</p>
        </form>
      </section>
      <section v-else-if="route === 'blocks'" class="panel stack">
        <div class="row between">
          <h1>限制名单</h1>
          <button class="primary" @click="show('block')">添加限制</button>
        </div>
        <div v-for="x in s.blocks" :key="x.id" class="row record">
          <b>{{ x.phone }}</b
          ><span>{{ x.reason }}</span
          ><span>{{ when(x.at) }} · {{ x.operator }}</span
          ><button @click="show('unblock', x)">解除限制</button>
        </div>
        <p v-if="!s.blocks.length" class="empty">暂无限制记录</p>
      </section>

      <template v-else>
        <div class="row between heading">
          <h1>{{ staff ? "访客工作台" : "我的预约" }}</h1>
          <div class="row">
            <button class="link" :disabled="busy" @click="run(sync)">
              刷新</button
            ><a v-if="staff && s.gate" class="primary" href="#counter"
              >前台代登记</a
            ><a v-else-if="!staff" href="#apply">新建预约</a>
          </div>
        </div>
        <form v-if="staff && s.gate" class="check row" @submit.prevent="verify">
          <div>
            <b>通行核验</b><small>在场 {{ present }} 人</small>
          </div>
          <input
            v-model.trim="pass"
            aria-label="通行码"
            autocomplete="off"
            placeholder="扫描或输入 12 位通行码"
            required
            maxlength="12"
          />
          <button class="primary" :disabled="busy">核验</button>
          <label class="file"
            >拍照识码<input
              type="file"
              accept="image/*"
              capture="environment"
              @change="scan"
          /></label>
        </form>
        <div v-if="staff" class="tools row">
          <input
            v-model="query"
            type="search"
            aria-label="搜索访客"
            placeholder="姓名、手机、车牌、预约号"
          /><input
            v-model="dayFilter"
            type="date"
            aria-label="到访日期"
          /><button class="link" @click="query = dayFilter = filter = ''">
            重置
          </button>
        </div>
        <div v-if="staff" class="tabs row">
          <button
            v-for="(v, k) in { '': '全部', ...phases }"
            :key="k"
            :class="{ chosen: k === filter }"
            @click="filter = k"
          >
            {{ v }} {{ rows.filter((t) => !k || t.status === k).length }}
          </button>
        </div>
        <div :class="staff ? 'records' : 'passes'">
          <article
            v-for="t in list"
            :key="t.id"
            :data-code="t.code"
            :class="staff ? 'record' : 'ticket'"
          >
            <div class="top row">
              <b>{{ t.code }}</b
              ><span :class="['state', t.status]">{{ phases[t.status] }}</span
              ><span v-if="staff" class="muted">{{ t.source }}</span>
            </div>
            <div v-if="!staff && t.pass" class="qr">
              <QrcodeVue :value="t.pass" :size="172" level="M" :margin="4" />
              <strong>{{ t.pass }}</strong>
              <p>{{ s.site.address }}</p>
              <small>{{ s.site.notice }}</small>
            </div>
            <div class="details">
              <div>
                <h2>
                  {{ t.name }} <span>{{ t.size }} 人</span>
                </h2>
                <p>
                  {{ staff ? t.phone : mask(t.phone) }}
                  <span>{{ t.plate }}</span>
                </p>
                <p v-if="t.party.length">同行　{{ t.party.join("、") }}</p>
              </div>
              <div>
                <b>{{ t.day }}　{{ range(t) }}</b>
                <p>{{ t.department }} · {{ t.host }}</p>
                <p>{{ t.company }}　{{ t.purpose }}</p>
              </div>
              <div v-if="t.reviewed || t.arrived || t.reason" class="times">
                <p v-if="t.reviewed">
                  审核 {{ when(t.reviewed).slice(5) }} {{ t.approver }}
                </p>
                <p v-if="t.arrived">
                  入场 {{ when(t.arrived).slice(5) }} {{ t.entryBy }}
                </p>
                <p v-if="t.departed">
                  离场 {{ when(t.departed).slice(5) }} {{ t.exitBy }}
                </p>
                <p v-if="t.reason" class="warn">{{ t.reason }}</p>
                <p v-if="t.status === 'inside' && s.now >= t.end" class="warn">
                  超时在场
                </p>
              </div>
              <div v-if="staff" class="row controls">
                <template v-if="t.reviewable && t.status === 'pending'"
                  ><button class="primary" @click="show('approve', t)">
                    通过</button
                  ><button @click="show('reject', t)">驳回</button></template
                >
                <button
                  v-if="t.reviewable && t.status === 'approved'"
                  @click="show('revoke', t)"
                >
                  撤销通行
                </button>
                <button
                  v-if="
                    s.gate && t.status === 'approved' && t.source === '前台'
                  "
                  class="primary"
                  :disabled="t.start > s.now"
                  @click="show('enter', t)"
                >
                  核对入场
                </button>
                <button
                  v-if="s.gate && t.status === 'inside'"
                  class="primary"
                  @click="show('leave', t)"
                >
                  登记离场
                </button>
              </div>
            </div>
            <div
              v-if="!staff && ['pending', 'approved'].includes(t.status)"
              class="row bottom"
            >
              <button class="link" @click="show('reschedule', t)">改期</button
              ><button class="link" @click="show('cancel', t)">取消预约</button>
            </div>
          </article>
        </div>
        <p v-if="!list.length" class="empty">
          {{ staff ? "暂无符合条件的访客" : "暂无预约" }}
          <a v-if="!staff" href="#apply">来访登记</a>
        </p></template
      >
    </template>
  </main>
  <dialog
    ref="dialog"
    aria-labelledby="action-title"
    @close="
      error = '';
      current = null;
      f = {};
      pass = '';
    "
  >
    <form v-if="current && s" class="stack" @submit.prevent="save">
      <div class="row between">
        <h2 id="action-title">
          {{
            op === "enter"
              ? current.source === "前台"
                ? "核对来访人"
                : "通行码有效"
              : actions[op]
          }}
        </h2>
        <button type="button" class="link" @click="dialog.close()">关闭</button>
      </div>
      <div v-if="current.code" class="summary">
        <h2>{{ current.name }} · {{ current.size }} 人</h2>
        <p>
          {{ current.code }}　{{ staff ? current.phone : mask(current.phone) }}
        </p>
        <p>{{ current.day }}　{{ range(current) }}</p>
        <p>{{ current.department }} · {{ current.host }}</p>
        <p>{{ current.company }}　{{ current.purpose }}</p>
        <p v-if="current.party.length">同行　{{ current.party.join("、") }}</p>
        <p v-if="current.plate">车牌　{{ current.plate }}</p>
      </div>
      <template v-if="op === 'reschedule'">
        <label
          >新日期<select v-model="f.day" @change="f.slot = null">
            <option v-for="d in s.days" :key="d.day" :value="d.day">
              {{ d.day }}
            </option>
          </select></label
        >
        <label
          >新时段<select v-model="f.slot" required>
            <option
              v-for="v in s.days.find((d) => d.day === f.day)?.slots"
              :key="v.index"
              :value="v.index"
              :disabled="v.left < current.size || v.start === current.start"
            >
              {{ range(v) }} · 余 {{ v.left }} 人
            </option>
          </select></label
        >
        <p>原通行码将失效，按当前规则重新审批</p></template
      >
      <template v-if="op === 'block'"
        ><label
          >限制手机号<input
            v-model.trim="f.phone"
            required
            pattern="1[3-9][0-9]{9}"
        /></label>
        <p class="warn">该手机号待审、待到访的预约将被撤销</p></template
      >
      <p v-if="op === 'unblock'">{{ current.phone }}　{{ current.reason }}</p>
      <label v-if="['reject', 'revoke', 'block'].includes(op)"
        >{{ op === "block" ? "内部原因" : "告知访客的原因"
        }}<input v-model.trim="f.reason" maxlength="80" required
      /></label>
      <p v-if="error" role="alert">{{ error }}</p>
      <button class="primary" :disabled="busy">
        {{ op === "enter" ? "确认入场" : "确认" + actions[op] }}
      </button>
    </form>
  </dialog>
</template>
