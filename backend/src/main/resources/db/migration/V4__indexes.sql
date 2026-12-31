-- 知华科技（上海如静知华信息科技有限公司） · https://www.zhuatech.cn/ · 商业授权微信 zhuatech / zhuatech2
CREATE INDEX visit_daily ON q_visit(visit_day,service_key,phase);
CREATE INDEX visit_presence ON q_visit(phase,arrived);
