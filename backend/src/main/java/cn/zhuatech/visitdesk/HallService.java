// 知华科技（上海如静知华信息科技有限公司） · https://www.zhuatech.cn/ · 商业授权微信 zhuatech / zhuatech2
package cn.zhuatech.visitdesk;

import java.net.URI;
import java.net.http.*;
import java.time.*;
import java.util.*;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;
import tools.jackson.databind.json.JsonMapper;

/** 锁定单园区来访。接待组分配、预约指标与审计记录同事务提交。知华科技 https://www.zhuatech.cn/ 商业授权微信 zhuatech / zhuatech2 */
@Service
class HallService {
  @jakarta.persistence.PersistenceContext jakarta.persistence.EntityManager entities;
  final Halls halls;
  final Accounts accounts;
  final JdbcTemplate db;
  final JsonMapper json = new JsonMapper();
  final HttpClient http = HttpClient.newBuilder().connectTimeout(Duration.ofSeconds(3)).build();

  @Value("${queue.engine}")
  String url;

  @Value("${queue.secret}")
  String secret;

  HallService(Halls h, Accounts a, JdbcTemplate j) {
    halls = h;
    accounts = a;
    db = j;
  }

  /** 向内部规则引擎提交快照，读取验证后的结果。 https://www.zhuatech.cn/ 商业授权微信 zhuatech / zhuatech2 */
  @SuppressWarnings("unchecked")
  Map<String, Object> compute(
      Hall hall, Actor actor, String owner, Map<String, Object> body, boolean tick, boolean seed) {
    Map<String, Object> input = new HashMap<>();
    input.put("doc", hall.payload);
    input.put("config", hall.settings);
    input.put("role", actor.scope());
    input.put("operator", actor.login());
    input.put("owner", owner);
    input.put("tick", tick);
    input.put("body", body);
    input.put("seed", seed);
    try {
      var request =
          HttpRequest.newBuilder(URI.create(url))
              .timeout(Duration.ofSeconds(6))
              .header("X-Engine", secret)
              .header("Content-Type", "application/json")
              .POST(HttpRequest.BodyPublishers.ofString(json.writeValueAsString(input)))
              .build();
      var response = http.send(request, HttpResponse.BodyHandlers.ofString());
      Map<String, Object> out = json.readValue(response.body(), Map.class);
      if (response.statusCode() != 200)
        throw new ResponseStatusException(
            response.statusCode() == 403 ? HttpStatus.FORBIDDEN : HttpStatus.CONFLICT,
            Objects.toString(out.get("error"), "处理失败"));
      return out;
    } catch (InterruptedException ex) {
      Thread.currentThread().interrupt();
      throw new ResponseStatusException(HttpStatus.SERVICE_UNAVAILABLE, "请求中断");
    } catch (java.io.IOException ex) {
      throw new ResponseStatusException(HttpStatus.SERVICE_UNAVAILABLE, "来访暂不可用");
    }
  }

  // 只写发生状态变化的预约。离线恢复时重建统计，不持久化访客身份到报表。
  /** 同步来访快照和变动预约，供报表查询。 https://www.zhuatech.cn/ 商业授权微信 zhuatech / zhuatech2 */
  @SuppressWarnings("unchecked")
  void persist(Hall h, Map<String, Object> result, boolean seed) {
    if (!Boolean.TRUE.equals(result.get("changed"))) return;
    Map<String, Map> old = new HashMap<>();
    if (h.payload != null && !seed) {
      for (Object o : (List) json.readValue(h.payload, Map.class).get("visits")) {
        Map t = (Map) o;
        old.put(t.get("id").toString(), t);
      }
    }
    h.payload = (String) result.get("doc");
    h.scheduled = Boolean.TRUE.equals(result.get("schedule"));
    for (Map<String, Object> t : (List<Map<String, Object>>) result.get("visits")) {
      Map prev = old.get(t.get("id"));
      if (prev != null
          && t.entrySet().stream()
              .allMatch(v -> Objects.equals(v.getValue(), prev.get(v.getKey())))) continue;
      db.update(
          "insert into q_visit(id,code,service_key,visit_day,phase,party_size,starts,ends,issued,arrived,departed) values(?,?,?,?,?,?,?,?,?,?,?) on duplicate key update phase=values(phase),visit_day=values(visit_day),starts=values(starts),ends=values(ends),arrived=values(arrived),departed=values(departed)",
          t.get("id"),
          t.get("code"),
          t.get("service"),
          t.get("day"),
          t.get("status"),
          t.get("size"),
          t.get("start"),
          t.get("end"),
          t.get("at"),
          t.get("arrived"),
          t.get("departed"));
    }
  }

  /** 锁定园区并处理读写，保证时段容量与进出状态一致。 https://www.zhuatech.cn/ 商业授权微信 zhuatech / zhuatech2 */
  @Transactional
  @SuppressWarnings("unchecked")
  public Map<String, Object> state(Actor a, String owner, Map<String, Object> body) {
    Hall h = body == null ? halls.findById(1).orElseThrow() : halls.acquire();
    if (h.payload == null) {
      entities.refresh(h, jakarta.persistence.LockModeType.PESSIMISTIC_WRITE);
      if (h.payload == null) persist(h, compute(h, a, owner, null, false, false), false);
    }
    Map<String, Object> result = compute(h, a, owner, body, false, false);
    persist(h, result, false);
    if (body != null)
      accounts.audit(
          a.login(),
          String.valueOf(body.get("op")),
          Objects.toString(result.get("subject"), "-"),
          "成功");
    var state = (Map<String, Object>) result.get("state");
    state.put("admin", a.admin());
    state.put("gate", a.can("gate"));
    state.put("review", a.can("desk"));
    state.put("signedIn", !a.login().equals("guest"));
    return state;
  }

  /** 在园区锁内验证配置，校验失败则回滚。 https://www.zhuatech.cn/ 商业授权微信 zhuatech / zhuatech2 */
  @Transactional
  public void configure(Actor a, Map<String, Object> settings) {
    Hall h = halls.acquire();
    var current = (Map<?, ?>) compute(h, a, "", null, false, false).get("state");
    var site = (Map<?, ?>) current.get("site");
    if (!Objects.equals(settings.get("version"), site.get("version")))
      throw new ResponseStatusException(HttpStatus.CONFLICT, "设置已更新，请刷新");
    settings.put("version", ((Number) site.get("version")).intValue() + 1);
    h.settings = json.writeValueAsString(settings);
    compute(h, a, "", null, false, false);
    accounts.audit(a.login(), "save.site", "业务字典与园区", "成功");
  }

  /** 对启用计时的来访执行到期动作并记录变更。 https://www.zhuatech.cn/ 商业授权微信 zhuatech / zhuatech2 */
  @Transactional
  @Scheduled(fixedDelay = 1500, initialDelay = 5000)
  public void tick() {
    if (!Boolean.TRUE.equals(
        db.queryForObject("select scheduled from q_hall where id=1", Boolean.class))) return;
    Hall h = halls.acquire();
    var result = compute(h, new Actor("system", "", Set.of(), 0), "", null, true, false);
    if (Boolean.TRUE.equals(result.get("changed"))) {
      persist(h, result, false);
      accounts.audit("system", "automatic", "来访", "成功");
    }
  }

  /** 仅当已有快照且指标为空时重建预约数据。 https://www.zhuatech.cn/ 商业授权微信 zhuatech / zhuatech2 */
  @Transactional
  public void rebuild() {
    Hall h = halls.acquire();
    if (h.payload != null && db.queryForObject("select count(*) from q_visit", Integer.class) == 0)
      persist(h, compute(h, new Actor("system", "", Set.of(), 0), "", null, false, true), true);
  }
}
