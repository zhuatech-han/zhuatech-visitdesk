-- 知华科技（上海如静知华信息科技有限公司） · https://www.zhuatech.cn/ · 商业授权微信 zhuatech / zhuatech2
ALTER TABLE q_visit ADD COLUMN arrived BIGINT;
ALTER TABLE q_visit ADD COLUMN departed BIGINT;
ALTER TABLE q_visit ADD CONSTRAINT attendance_order CHECK (
 (phase='departed' AND arrived IS NOT NULL AND departed IS NOT NULL AND departed>=arrived)
 OR (phase='inside' AND arrived IS NOT NULL AND departed IS NULL)
 OR (phase NOT IN ('departed','inside') AND arrived IS NULL AND departed IS NULL)
);
