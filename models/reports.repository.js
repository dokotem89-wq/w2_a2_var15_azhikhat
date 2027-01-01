const pool = require('../db/pool');

async function sales(from, to) {
  const result = await pool.query(
    `SELECT m.id AS "menuItemId", m.name,
       COUNT(DISTINCT o.id)::integer AS "orderCount",
       SUM(oi.quantity)::double precision AS "quantitySold",
       SUM(oi.quantity * oi.unit_price)::double precision AS revenue
FROM menu_items m
JOIN order_items oi ON oi.menu_item_id = m.id
JOIN orders o ON o.id = oi.order_id
WHERE o.status = 'delivered'
  AND ($1::date IS NULL OR o.created_at >= ($1::date::timestamp AT TIME ZONE 'UTC'))
  AND ($2::date IS NULL OR o.created_at < (($2::date + 1)::timestamp AT TIME ZONE 'UTC'))
GROUP BY m.id, m.name
ORDER BY revenue DESC, m.name ASC, m.id ASC`,
    [from, to]
  );

  return result.rows;
}

module.exports = { sales };
