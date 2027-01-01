[中文](README.md) | [English](README.en.md)

# VisitDesk · Visitor appointments and check-in

[ZhiHua Technology (Shanghai Rujing Zhihua Information Technology Co., Ltd.)](https://www.zhuatech.cn/) · v1.1.0 · Spring Boot 4, Vue 3 and MySQL 8.4

For office parks, business reception and interview rooms. Visitors select a host and an available slot. Reception teams review requests. Gate staff verify an entry pass, record arrivals and check out the group.

**Source available for non-commercial study.** For licensing and customization contact [han@zhuatech.cn](mailto:han@zhuatech.cn) or [jack@zhuatech.cn](mailto:jack@zhuatech.cn). WhatsApp [+86 17521234993](https://wa.me/8617521234993).

#### Host and time selection

![Host and time selection](docs/images/apply.png)

## Visitor registration

Select the date, time, host and purpose of the visit. One booking can cover up to ten people and one vehicle. Pending bookings count towards capacity. Visitors can cancel or reschedule before check-in. Rescheduling invalidates the old pass.

<img src="docs/images/mobile.png" width="230" alt="Mobile booking"> <img src="docs/images/form.png" width="230" alt="Companion details"> <img src="docs/images/pending.png" width="230" alt="Awaiting review">

### Pass and visit history

The QR code contains a random one-use value. Staff can scan it, decode a photo locally or enter it manually. Verification and check-in are separate steps. Screenshots show simulated visitors and a spent test pass.

<img src="docs/images/pass.png" width="230" alt="Entry pass"> <img src="docs/images/inside.png" width="230" alt="Checked in"> <img src="docs/images/departed.png" width="230" alt="Checked out">

## Staff workflow

Choose team review, central administrator review or automatic approval. Search by visitor, phone, license plate or booking reference. Record the operator and time for each entry and exit. Reception staff can also register a visitor at the desk.

#### Visitor desk

![Visitor desk](docs/images/desk.png)

#### Pass verification

![Pass verification](docs/images/verify.png)

## Reports and site controls

Track arrivals, current attendance, departures and average stay by visit date, group and status. CSV exports exclude identifying information. Blocking a phone number revokes outstanding requests and preserves existing check-ins for checkout.

#### Attendance report

![Attendance report](docs/images/stats.png)

#### Site and hours

![Site and hours](docs/images/site.png)

<details>
<summary>Front desk, restricted numbers, staff access and audit screenshots</summary>

#### Front desk registration

![Front desk registration](docs/images/counter.png)

#### Restricted numbers

![Restricted numbers](docs/images/blocks.png)

#### Sign-in

![Sign-in](docs/images/login.png)

#### Staff accounts

![Staff accounts](docs/images/accounts.png)

Search by name or account and filter by status. View or edit an employee without losing your place in the list.

![Employee details](docs/images/staff-detail.png)

![Edit employee](docs/images/staff-edit.png)

<img src="docs/images/staff-phone.png" width="224" alt="Staff list"> <img src="docs/images/staff-view.png" width="224" alt="Details"> <img src="docs/images/staff-form.png" width="224" alt="Edit">

#### Roles

![Roles](docs/images/roles.png)

#### Create a role

![Create a role](docs/images/permission.png)

#### Departments

![Departments](docs/images/orgs.png)

#### Menu settings

![Menu settings](docs/images/menus.png)

#### Audit log

![Audit log](docs/images/audit.png)

</details>

## Installation

Use Node.js 24.19, Docker Compose v2 and BuildKit. Allow access to npm, Maven Central and container registries. Run from the repository root on a fresh installation.

```sh
node scripts/init-env.js
docker compose config --quiet
docker compose up -d --build --wait --wait-timeout 180
curl -fsS http://127.0.0.1:4339/api/health
```

After the health check returns UP, open the [registration form](http://127.0.0.1:4339/#apply), [my visits](http://127.0.0.1:4339/#mine), [staff desk](http://127.0.0.1:4339/#desk), [restricted numbers](http://127.0.0.1:4339/#blocks) or [console](http://127.0.0.1:4339/admin.html). Sign in as admin using ADMIN_PASSWORD in the local `.env` and change it. Existing accounts retain their passwords.

[Configuration](.env.example) covers WEB_PORT, COOKIE_SECURE, initial admin and MySQL passwords and ENGINE_SECRET. First startup provisions zhuatech_visitdesk with four reception groups, four roles, seven menus and no bookings.

## Architecture and directory

| Module | Purpose |
| --- | --- |
| [frontend/src](frontend/src) and [public](public) | Vue 3, Vite and local Wind assets for visitors, staff and administrators |
| [backend](backend) | Java 21, Spring Boot 4, Spring Security, BCrypt, JPA and JDBC. A site lock serializes writes to visits, reporting rows and audit records within a transaction |
| [visits.js](visits.js) and [engine.js](engine.js) | Internal Node.js 24 service for capacity, approvals, single-use passes and visitor isolation. The UI polls every six seconds |
| [Database migrations](backend/src/main/resources/db/migration) | Flyway V1–V4 create the directory, site snapshot, visits, audit records, attendance constraints and indexes |
| [compose.yaml](compose.yaml) and [scripts](scripts) | Nginx, API, rules service and MySQL. Secret generation, backup and restore |

## Verification and deployment

Use an isolated empty database for [tests](test). They create staff accounts and sample visits. Docker builds check Vue formatting, lint, compilation and backend tests. Screenshots are saved locally under review/enterprise.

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

- Use same-origin HTTPS with COOKIE_SECURE enabled and isolate internal services. Check `docker compose ps` and `docker compose logs --tail=80 backend` if startup fails. Run `npm run backup` before upgrades. Start MySQL alone in a fresh project and run `node scripts/database.js restore-new FILE.sql` with the matching checksum. Verify before switching over. See the [operations guide in Chinese](docs/operations.md).
- Visitor access depends on a 30-day cookie in the original browser. Each group uses one pass for joint entry and exit. Verify identity at the gate. Possession of a pass or phone number does not establish identity.
- Single-site learning edition. Includes web-based reviews and local QR decoding. No SMS or WeChat notifications, ID or face verification, turnstiles or multi-site synchronization. Reviewing staff are assigned by group, not by personal messaging account. The snapshot grows with history. Restrict access, define retention rules and keep configuration and backups private.

## Support and terms

Include versions, steps and sanitized screenshots in [issues](https://github.com/zhuatech-han/zhuatech-visitdesk/issues). Include regression tests with contributions. Report security concerns privately to [han@zhuatech.cn](mailto:han@zhuatech.cn).

The source is available for personal study, technical research and non-commercial exchange. Commercial use, enterprise deployment and custom development require prior written authorization. Provided as is without warranty under the [ZhuaTech Non-Commercial Source License](LICENSE). [Third-party terms](vendor/README.md) remain in effect. Design process adapted from [unslop](https://github.com/heydamir/unslop) by Damir Sokolovsky (@heydamir), [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/).
