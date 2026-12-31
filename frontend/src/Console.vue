<!-- 知华科技（上海如静知华信息科技有限公司） · https://www.zhuatech.cn/ · 商业授权微信 zhuatech / zhuatech2 -->
<script setup>
import { ref, computed, onMounted } from "vue";
const me = ref(),
  site = ref(),
  dir = ref({}),
  rows = ref([]),
  page = ref(""),
  msg = ref(""),
  err = ref(""),
  pending = ref(false),
  draft = ref({}),
  dialog = ref(null),
  keyword = ref(""),
  order = ref(""),
  desc = ref(false),
  index = ref(1);
const today = new Intl.DateTimeFormat("sv-SE", {
  timeZone: "Asia/Shanghai",
}).format(new Date());
const from = ref(today),
  to = ref(today),
  limit = 10;
const labels = {
  desk: "接待审批",
  gate: "门岗登记",
  stats: "运营概览",
  audit: "审计日志",
  export: "导出报表",
  site: "园区设置",
  accounts: "员工账号",
  menus: "菜单管理",
  roles: "角色权限",
  orgs: "部门管理",
};
const operations = {
  apply: "在线申请",
  counter: "前台代登记",
  cancel: "取消预约",
  reschedule: "改期",
  approve: "审批通过",
  reject: "驳回",
  revoke: "撤销通行",
  verify: "核验通行码",
  enter: "登记入场",
  leave: "登记离场",
  block: "限制预约",
  unblock: "解除限制",
  automatic: "预约过期",
  login: "登录",
  logout: "退出",
  export: "导出报表",
  denied: "拒绝访问",
};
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
const hours = [
  "00–08",
  "08–10",
  "10–12",
  "12–14",
  "14–16",
  "16–18",
  "18–21",
  "21–24",
];
const cols = {
  accounts: {
    login: "账号",
    title: "姓名",
    department: "部门",
    job: "角色",
    desk: "所属接待组",
    enabled: "状态",
  },
  orgs: { id: "编号", title: "部门名称" },
  roles: { id: "编号", title: "角色名称", grants_csv: "可用权限" },
  menus: {
    code: "标识",
    title: "菜单名称",
    ordinal: "顺序",
    visible: "员工可见",
  },
  audit: {
    event_ms: "操作时间",
    actor: "操作人",
    action_name: "操作",
    subject: "对象",
    result: "结果",
  },
};
const caption = computed(
  () => me.value?.menus.find((m) => m.code === page.value)?.title || "运营管理",
);
const dates = computed(() => "?from=" + from.value + "&to=" + to.value);
const amounts = {
  people: "申请人数",
  arrivals: "到访人数",
  present: "在场人数",
  departures: "离场人数",
  minutes_avg: "平均停留（分钟）",
};
const sum = (k) => rows.value.reduce((a, r) => a + Number(r[k]), 0);
const metrics = computed(() => ({
  预约单: sum("qty"),
  申请人数: sum("people"),
  已到访: sum("arrivals"),
  在场: sum("present"),
  已离场: sum("departures"),
}));
const sorted = computed(() => {
  const x = page.value === "audit" ? rows.value : dir.value[page.value] || [];
  return x
    .filter((r) =>
      Object.keys(cols[page.value] || {}).some((k) =>
        String(display(r, k))
          .toLowerCase()
          .includes(keyword.value.toLowerCase().trim()),
      ),
    )
    .sort((a, b) =>
      order.value
        ? (desc.value ? -1 : 1) *
          String(display(a, order.value)).localeCompare(
            String(display(b, order.value)),
            "zh-CN",
            { numeric: true },
          )
        : 0,
    );
});
const yes = (v) => v === true || Number(v) === 1;
function display(row, key) {
  const v = row[key];
  if (key === "event_ms")
    return new Date(v).toLocaleString("zh-CN", { hour12: false });
  if (key === "enabled") return yes(v) ? "启用" : "停用";
  if (key === "visible") return yes(v) ? "显示" : "隐藏";
  if (key === "grants_csv")
    return v
      .split(",")
      .map((k) => labels[k] || k)
      .join("、");
  if (key === "action_name") {
    const [op, k] = v.split(".");
    return (
      operations[v] ||
      (labels[k] ? (op === "save" ? "保存" : "删除") + labels[k] : v)
    );
  }
  return v;
}
function sortBy(k) {
  desc.value = order.value === k && !desc.value;
  order.value = k;
  index.value = 1;
}
async function api(path, data) {
  const res = await fetch(
    "/api/" + path,
    data
      ? {
          method: "POST",
          headers: { "X-Queue": "1", "Content-Type": "application/json" },
          body: JSON.stringify(data),
        }
      : {},
  );
  const value = await res.json().catch(() => ({}));
  if (res.status === 403) {
    me.value = null;
    dir.value = {};
    rows.value = [];
    dialog.value?.close();
    location.assign("/#desk");
  }
  if (!res.ok) throw Error(value.error || "服务暂时不可用");
  return value;
}
async function run(fn) {
  if (pending.value) return;
  pending.value = true;
  err.value = "";
  msg.value = "";
  try {
    await fn();
  } catch (e) {
    err.value = e.message;
  } finally {
    pending.value = false;
  }
}
async function load(target) {
  const user = await api("me");
  if (user.login === "guest") {
    location.replace("/#desk");
    return;
  }
  me.value = user;
  page.value = user.menus.some((x) => x.code === target)
    ? target
    : user.menus[0]?.code || "";
  order.value = "";
  index.value = 1;
  keyword.value = "";
  rows.value = [];
  dir.value = {};
  if (["stats", "site"].includes(page.value))
    site.value = (await api("state")).site;
  if (page.value === "stats") rows.value = await api("stats" + dates.value);
  else if (page.value === "audit") rows.value = await api("audit");
  else if (page.value && page.value !== "site")
    dir.value = await api("directory");
}
const go = (k) => run(() => load(k));
onMounted(() => go("stats"));
function edit(r = {}, remove = false) {
  err.value = "";
  msg.value = "";
  const key = String(r.login || r.code || r.id || "");
  draft.value = {
    existing: !!key,
    kind: page.value,
    key,
    title: r.title || "",
    password: "",
    role: r.role || 2,
    org: r.org || 1,
    desk: r.desk || "A",
    enabled: r.enabled == null || yes(r.enabled),
    visible: yes(r.visible),
    ordinal: r.ordinal || 0,
    grants: r.grants_csv?.split(",") || ["desk"],
    remove,
  };
  dialog.value.showModal();
}
function save() {
  return run(async () => {
    const d = draft.value;
    if (d.kind === "roles" && !d.remove) {
      if (d.grants.includes("export") && !d.grants.includes("stats"))
        throw new Error("请同时选择运营概览权限");
    }
    await api("directory", d);
    dialog.value.close();
    draft.value = {};
    await load(page.value);
    msg.value = d.remove ? "已删除" : "已保存";
  });
}
function saveSite() {
  return run(async () => {
    await api("site", site.value);
    await load("site");
    msg.value = "已保存";
  });
}
function logout() {
  return run(async () => {
    await api("logout", {});
    location.replace("/#desk");
  });
}
</script>
<template>
  <header>
    <a href="/#desk" class="brand"
      ><img :src="'/brand/logo.jpg'" alt="" />知华科技</a
    ><b>访客预约</b><span></span><a href="/#desk">访客工作台</a
    ><small>{{ me?.login }}</small
    ><button class="link" @click="logout">退出</button>
  </header>
  <div class="layout">
    <nav>
      <h2>运营管理</h2>
      <button
        v-for="m in me?.menus"
        :key="m.code"
        :class="{ active: m.code === page }"
        :data-menu="m.code"
        @click="go(m.code)"
      >
        {{ m.title }}</button
      ><a href="/#apply">来访预约</a>
    </nav>
    <main>
      <div class="heading">
        <h1>{{ caption }}</h1>
        <button
          v-if="['accounts', 'roles', 'orgs'].includes(page)"
          class="primary"
          @click="edit()"
        >
          新增{{ { accounts: "员工", roles: "角色", orgs: "部门" }[page] }}
        </button>
        <button v-else @click="go(page)">刷新</button>
      </div>
      <p v-if="msg" role="status">{{ msg }}</p>
      <p v-if="err" role="alert">{{ err }}</p>
      <template v-if="page === 'stats' && site">
        <form class="bar" @submit.prevent="go('stats')">
          <input
            v-model="from"
            aria-label="起始日期"
            type="date"
            required
          /><span>至</span
          ><input
            v-model="to"
            aria-label="结束日期"
            type="date"
            required
          /><button class="primary">查询</button
          ><a
            v-if="me.admin || me.permissions.includes('export')"
            :href="'/api/export' + dates"
            class="button"
            >导出 CSV</a
          >
        </form>
        <section class="metrics">
          <div v-for="(v, k) in metrics" :key="k">
            <span>{{ k }}</span
            ><strong>{{ v }}</strong>
          </div>
        </section>
        <h2>按预约到访日汇总</h2>
        <div class="scroll">
          <table class="num">
            <thead>
              <tr>
                <th>日期</th>
                <th>接待组</th>
                <th>状态</th>
                <th>单数</th>
                <th v-for="a in amounts" :key="a">{{ a }}</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="r in rows" :key="r.day_key + r.phase + r.service_key">
                <td>{{ String(r.day_key).slice(0, 10) }}</td>
                <td>{{ site.services[r.service_key] }}</td>
                <td>{{ phases[r.phase] }}</td>
                <td>{{ r.qty }}</td>
                <td v-for="(a, k) in amounts" :key="k">{{ r[k] ?? "—" }}</td>
              </tr>
              <tr v-if="!rows.length">
                <td colspan="9">该时段暂无预约</td>
              </tr>
            </tbody>
          </table>
        </div>
      </template>
      <form
        v-else-if="page === 'site' && site"
        class="settings"
        @submit.prevent="saveSite"
      >
        <h2>园区资料</h2>
        <div class="grid">
          <label
            v-for="(title, k) in {
              name: '园区名称',
              address: '入口地址',
              phone: '前台电话',
              notice: '到访提示',
            }"
            :key="k"
            >{{ title
            }}<input
              v-model.trim="site[k]"
              maxlength="100"
              :required="['name', 'address'].includes(k)"
          /></label>
        </div>
        <h2>预约规则</h2>
        <div class="grid">
          <label
            >审批方式<select v-model="site.mode">
              <option value="team">接待组审批</option>
              <option value="admin">管理员统一审批</option>
              <option value="auto">自动通过</option>
            </select></label
          >
          <label
            >开放天数（含今天）<input
              v-model.number="site.days"
              type="number"
              min="1"
              max="30"
              required
          /></label>
          <label
            >每时段人数上限<input
              v-model.number="site.capacity"
              type="number"
              min="1"
              max="999"
              required
          /></label>
          <label
            >每个手机号每日限次<input
              v-model.number="site.limit"
              type="number"
              min="1"
              max="30"
              required
          /></label>
        </div>
        <div class="bar">
          <label
            v-for="(v, k) in {
              companyRequired: '单位必填',
              plateEnabled: '允许登记车牌',
              partyEnabled: '允许同行',
            }"
            :key="k"
            ><input v-model="site[k]" type="checkbox" /> {{ v }}</label
          >
        </div>
        <h2>开放时段（北京时间）</h2>
        <div class="bar">
          <label v-for="(h, i) in hours" :key="h"
            ><input v-model="site.slots" type="checkbox" :value="i" />
            {{ h }} 时</label
          >
        </div>
        <h2>接待组与联系人</h2>
        <div class="grid">
          <template v-for="(v, k) in site.services" :key="k"
            ><label
              >{{ k }} · 组名<input
                v-model.trim="site.services[k]"
                maxlength="20"
                required /></label
            ><label
              >接待人<input
                v-model.trim="site.hosts[k]"
                maxlength="20"
                required /></label
          ></template>
        </div>
        <button class="primary" :disabled="pending">保存设置</button>
      </form>
      <template v-else-if="cols[page]">
        <div class="bar">
          <input
            v-model="keyword"
            type="search"
            placeholder="搜索当前列表"
            @input="index = 1"
          /><button
            @click="
              keyword = '';
              index = 1;
            "
          >
            重置
          </button>
        </div>
        <div class="scroll">
          <table>
            <thead>
              <tr>
                <th v-for="(v, k) in cols[page]" :key="k">
                  <button class="link" @click="sortBy(k)">
                    {{ v }} {{ order === k ? (desc ? "↓" : "↑") : "" }}
                  </button>
                </th>
                <th v-if="page !== 'audit'">操作</th>
              </tr>
            </thead>
            <tbody>
              <tr
                v-for="r in sorted.slice((index - 1) * limit, index * limit)"
                :key="r.id || r.code || r.login"
              >
                <td v-for="(_, k) in cols[page]" :key="k">
                  {{ display(r, k) }}
                </td>
                <td v-if="page !== 'audit'">
                  <template v-if="r.id !== 1"
                    ><button class="link" @click="edit(r)">编辑</button
                    ><button
                      v-if="!r.code && r.login !== 'admin'"
                      class="link"
                      @click="edit(r, true)"
                    >
                      删除
                    </button></template
                  ><span v-else>内置</span>
                </td>
              </tr>
            </tbody>
          </table>
        </div>
        <p v-if="!sorted.length">暂无记录</p>
        <div class="bar pager">
          共 {{ sorted.length }} 条<button
            :disabled="index <= 1"
            @click="index--"
          >
            上一页</button
          >{{ index
          }}<button :disabled="index * limit >= sorted.length" @click="index++">
            下一页
          </button>
        </div>
      </template>
      <p v-else-if="me && !page">
        该账号没有管理菜单，请返回<a href="/#desk">访客工作台</a>。
      </p>
      <footer>
        知华科技 · 公开源码学习版 1.0.0　<a
          href="https://www.zhuatech.cn/"
          target="_blank"
          rel="noopener"
          >商业授权与定制</a
        >
      </footer>
    </main>
  </div>
  <dialog
    ref="dialog"
    @close="
      draft = {};
      err = '';
    "
  >
    <form @submit.prevent="save">
      <h2>
        {{ draft.remove ? "确认删除" : draft.existing ? "编辑" : "新增" }} ·
        {{ caption }}
      </h2>
      <p v-if="draft.remove">删除「{{ draft.title }}」？</p>
      <template v-else>
        <label v-if="page === 'accounts'"
          >员工账号<input
            v-model.trim="draft.key"
            :readonly="
              dir.accounts?.some((a) => a.login === draft.key) && draft.existing
            "
            required
            placeholder="小写字母开头，3–40 位"
            pattern="[a-z][a-z0-9._\-]{2,39}"
            autocomplete="off"
        /></label>
        <label
          >名称<input v-model.trim="draft.title" required maxlength="32"
        /></label>
        <template v-if="page === 'accounts'">
          <label
            >部门<select v-model="draft.org">
              <option v-for="o in dir.orgs" :key="o.id" :value="o.id">
                {{ o.title }}
              </option>
            </select></label
          >
          <label
            >角色<select v-model="draft.role" :disabled="draft.key === 'admin'">
              <option
                v-for="o in dir.roles?.filter(
                  (v) => v.id !== 1 || draft.key === 'admin',
                )"
                :key="o.id"
                :value="o.id"
              >
                {{ o.title }}
              </option>
            </select></label
          >
          <label
            >所属接待组<select v-model="draft.desk">
              <option v-for="d in ['A', 'B', 'C', 'D']" :key="d">
                {{ d }}
              </option>
            </select></label
          >
          <label
            >密码<input
              v-model="draft.password"
              type="password"
              minlength="12"
              autocomplete="new-password"
              :placeholder="draft.existing ? '留空保留原密码' : '至少 12 位'"
              :required="!draft.existing"
          /></label>
          <label
            ><input
              v-model="draft.enabled"
              type="checkbox"
              :disabled="draft.key === 'admin'"
            />启用</label
          ></template
        >
        <fieldset v-if="page === 'roles'">
          <legend>业务权限</legend>
          <label
            v-for="k in ['desk', 'gate', 'stats', 'export', 'audit', 'site']"
            :key="k"
            ><input v-model="draft.grants" type="checkbox" :value="k" />{{
              labels[k]
            }}</label
          >
        </fieldset>
        <template v-if="page === 'menus'"
          ><label
            >菜单顺序<input
              v-model.number="draft.ordinal"
              type="number"
              required
              min="0"
              max="999" /></label
          ><label
            ><input v-model="draft.visible" type="checkbox" />员工可见</label
          ></template
        >
      </template>
      <p v-if="err" role="alert">{{ err }}</p>
      <div class="bar">
        <button type="button" @click="dialog.close()">取消</button
        ><button :disabled="pending" class="primary">
          {{ draft.remove ? "确认删除" : "保存" }}
        </button>
      </div>
    </form>
  </dialog>
</template>
