[中文](README.md) | [English](README.en.md)

# VisitDesk · 知华访客预约登记系统

[知华科技（上海如静知华信息科技有限公司）](https://www.zhuatech.cn/) · v1.1.0 · Spring Boot 4、Vue 3、MySQL 8.4

面向办公园区、企业前台和面试接待。访客选择接待人与时段，接待组审批后生成通行码。门岗核对来访信息、登记出入，在场人数按实际登记的整组人数计算。

**源码公开，仅限非商业学习交流。商业授权或深度定制开发请联系知华科技**，微信 zhuatech / zhuatech2，邮箱 [han@zhuatech.cn](mailto:han@zhuatech.cn)。[使用手册](docs/operations.md) · [授权与联系](#授权与联系)

#### 选择接待人和时段

![选择接待人和时段](docs/images/apply.png)

## 访客登记

选择接待人、日期和时段，填写姓名、电话、单位、事由和车牌。最多添加 9 名同行人，待审即占名额。未入场的有效预约可取消或改期，改期后旧码失效。

<img src="docs/images/mobile.png" width="230" alt="手机预约"> <img src="docs/images/form.png" width="230" alt="同行登记"> <img src="docs/images/pending.png" width="230" alt="等待审批">

### 通行码与进出记录

二维码内只有一次性随机码。门岗支持扫码枪、手动输入或本机照片识码。先核验，再确认入场。截图来自模拟访客，图中测试码已失效。

<img src="docs/images/pass.png" width="230" alt="个人通行码"> <img src="docs/images/inside.png" width="230" alt="入场记录"> <img src="docs/images/departed.png" width="230" alt="离场记录">

## 接待审批与门岗登记

可选接待组审批、管理员统审或自动通过。按姓名、手机号、车牌或预约号查找，支持前台代登记。进出记录保留时间及操作账号，超时未离场的访客继续计入在场人数。

#### 访客工作台

![访客工作台](docs/images/desk.png)

#### 门岗核验

![门岗核验](docs/images/verify.png)

## 报表与园区管理

按预约到访日、接待组和状态查看到访、在场、离场人次及平均停留时长。导出 CSV 不含个人资料。限制手机号时撤销未入场的有效预约，已入场人员仍可离场。

#### 到访报表

![到访报表](docs/images/stats.png)

#### 园区与时段设置

![园区与时段设置](docs/images/site.png)

<details>
<summary>前台代登记、限制名单、员工权限及审计截图</summary>

#### 前台代登记

![前台代登记](docs/images/counter.png)

#### 限制名单

![限制名单](docs/images/blocks.png)

#### 员工登录

![员工登录](docs/images/login.png)

#### 员工账号

![员工账号](docs/images/accounts.png)

按姓名、账号或状态查找员工。查看详情、修改资料后，列表保留原筛选和页码。

![员工详情](docs/images/staff-detail.png)

![编辑员工](docs/images/staff-edit.png)

<img src="docs/images/staff-phone.png" width="224" alt="手机员工列表"> <img src="docs/images/staff-view.png" width="224" alt="手机详情"> <img src="docs/images/staff-form.png" width="224" alt="手机编辑">

#### 角色权限

![角色权限](docs/images/roles.png)

#### 新增角色

![新增角色](docs/images/permission.png)

#### 部门管理

![部门管理](docs/images/orgs.png)

#### 菜单管理

![菜单管理](docs/images/menus.png)

#### 审计日志

![审计日志](docs/images/audit.png)

</details>

## 安装与启动

需要 Node.js 24.19、Docker Compose v2、BuildKit，以及访问镜像仓库、Maven Central 和 npm 的网络。在项目根目录执行一次初始化。

```sh
node scripts/init-env.js
docker compose config --quiet
docker compose up -d --build --wait --wait-timeout 180
curl -fsS http://127.0.0.1:4339/api/health
```

健康检查返回 UP 后访问 [来访登记](http://127.0.0.1:4339/#apply)、[我的预约](http://127.0.0.1:4339/#mine)、[访客工作台](http://127.0.0.1:4339/#desk)、[限制名单](http://127.0.0.1:4339/#blocks) 或 [运营管理](http://127.0.0.1:4339/admin.html)。用 admin 和本机 `.env` 的 ADMIN_PASSWORD 登录工作台，首次登录后修改密码。已有库不会重置口令。

[配置模板](.env.example)列出 WEB_PORT、COOKIE_SECURE、管理员初始密码、数据库密码和 ENGINE_SECRET。首次启动自动初始化 zhuatech_visitdesk，含四个接待组、四个角色和七项菜单，预约为空。

## 架构与目录

| 目录或文件 | 职责 |
| --- | --- |
| [frontend/src](frontend/src) · [public](public) | Vue 3、Vite、Wind 本地样式，访客、员工和运营管理页面 |
| [backend](backend) | Java 21、Spring Boot 4、Spring Security、BCrypt、JPA 和 JDBC。锁定园区，预约记录、报表及审计在同一事务提交 |
| [visits.js](visits.js) · [engine.js](engine.js) | Node.js 24 内部规则服务，校验时段容量、审批权限、一次性通行码和访客身份范围。页面每 6 秒更新 |
| [数据库迁移](backend/src/main/resources/db/migration) | Flyway V1–V4 建立组织账号、园区、预约记录、审计、出入约束和索引 |
| [compose.yaml](compose.yaml) · [scripts](scripts) | Nginx 反向代理、后端、内部规则服务、MySQL。随机配置、备份及新库恢复 |

## 验证与部署

在独立空库运行 [测试](test)，会创建模拟订单和员工。前端格式、ESLint、构建和后端测试由 Docker 构建执行。验收输出在本机 review/enterprise 下。

```sh
npm ci --ignore-scripts
npm run verify
npx playwright install chromium
WEB_PORT=15332 node scripts/init-env.js .env.qa
docker compose -p visitdeskqa --env-file .env.qa up -d --build --wait --wait-timeout 180
CHANNEL=chromium QUEUE_TEST_ENV=.env.qa npm run test:enterprise
CHANNEL=chromium QUEUE_TEST_ENV=.env.qa node test/console.js
docker compose -p visitdeskqa --env-file .env.qa stop
```

- 对外部署前配置同源 HTTPS 并启用 COOKIE_SECURE，隔离数据库和内部服务。升级前执行 `npm run backup`，在新库按[运维手册](docs/operations.md)恢复校验。启动失败查看 `docker compose ps` 和 `docker compose logs --tail=80 backend`。
- 访客身份依赖原浏览器 30 天 Cookie，同组人员一起进出。通行码及自报手机号无法证明本人身份，门岗须另行核对。历史记录随园区快照增长，需评估容量、保留期限和访问控制。禁止提交私有配置、客户资料或备份。
- 单园区学习版，按接待组授权审批。未接入微信或短信通知、实名或人脸核验、物理闸机和跨园区同步。照片识码在浏览器本地完成。

## 授权与联系

[问题反馈](https://github.com/zhuatech-han/zhuatech-visitdesk/issues)请附版本、复现步骤和脱敏截图。贡献代码请附回归测试。安全问题请私下联系 [han@zhuatech.cn](mailto:han@zhuatech.cn)。

源码公开、非商业使用。软件按现状提供，使用条件及免责声明见 [LICENSE](LICENSE)，第三方版权与许可见 [Wind 资源说明](vendor/README.md)。界面设计流程参考 [unslop](https://github.com/heydamir/unslop)，Damir Sokolovsky（@heydamir），[CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)。

本项目由知华科技（上海如静知华信息科技有限公司）提供公开源码学习版本，主要用于个人学习、技术研究与非商业交流。未经书面授权不得商用。企业信息化建设、中小企业数字化转型、中小企业 AI 转型、私有化部署、软件外包、软件项目外包、软件实施、FDE 外包、OPC 技术支持及深度定制开发，请访问知华科技官网 <https://www.zhuatech.cn/>，或添加微信 zhuatech、zhuatech2 咨询。

**商业授权或深度定制开发请联系知华科技**

| 微信 zhuatech | 微信 zhuatech2 |
| --- | --- |
| <img src="public/brand/wechat-zhuatech.png" width="180" alt="微信 zhuatech"> | <img src="public/brand/wechat-zhuatech2.png" width="180" alt="微信 zhuatech2"> |
