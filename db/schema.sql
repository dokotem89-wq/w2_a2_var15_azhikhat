CREATE EXTENSION IF NOT EXISTS pg_trgm;

CREATE TABLE IF NOT EXISTS menu_items (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    name varchar(100) NOT NULL,
    category text NOT NULL,
    price numeric(10, 2) NOT NULL,
    weight_g integer NOT NULL,
    is_vegetarian boolean NOT NULL DEFAULT false,
    available boolean NOT NULL DEFAULT true,
    created_by text,
    created_at timestamptz NOT NULL DEFAULT now(),
    updated_at timestamptz NOT NULL DEFAULT now(),
    CONSTRAINT menu_items_name_check CHECK (char_length(btrim(name)) BETWEEN 2 AND 100),
    CONSTRAINT menu_items_category_check CHECK (category IN ('main', 'soup', 'salad', 'drink', 'dessert')),
    CONSTRAINT menu_items_price_check CHECK (price > 0 AND price <> 'NaN'::numeric),
    CONSTRAINT menu_items_weight_check CHECK (weight_g > 0)
);

CREATE UNIQUE INDEX IF NOT EXISTS menu_items_name_unique ON menu_items (lower(btrim(name)));
CREATE INDEX IF NOT EXISTS menu_items_name_search_idx ON menu_items USING gin (name gin_trgm_ops);
CREATE INDEX IF NOT EXISTS menu_items_category_idx ON menu_items (category);

CREATE TABLE IF NOT EXISTS orders (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    customer_email varchar(254) NOT NULL,
    status text NOT NULL DEFAULT 'new',
    created_at timestamptz NOT NULL DEFAULT now(),
    CONSTRAINT orders_customer_email_check CHECK (customer_email ~ '^[^@[:space:]]+@[^@[:space:]]+[.][^@[:space:]]+$'),
    CONSTRAINT orders_status_check CHECK (status IN ('new', 'cooking', 'on_the_way', 'delivered'))
);

CREATE TABLE IF NOT EXISTS order_items (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    order_id uuid NOT NULL,
    menu_item_id uuid NOT NULL,
    quantity integer NOT NULL,
    unit_price numeric(10, 2) NOT NULL,
    created_at timestamptz NOT NULL DEFAULT now(),
    CONSTRAINT order_items_order_fk FOREIGN KEY (order_id) REFERENCES orders(id) ON DELETE CASCADE,
    CONSTRAINT order_items_menu_item_fk FOREIGN KEY (menu_item_id) REFERENCES menu_items(id) ON DELETE RESTRICT,
    CONSTRAINT order_items_quantity_check CHECK (quantity > 0),
    CONSTRAINT order_items_unit_price_check CHECK (unit_price > 0 AND unit_price <> 'NaN'::numeric),
    CONSTRAINT order_items_order_menu_unique UNIQUE (order_id, menu_item_id)
);

CREATE INDEX IF NOT EXISTS order_items_menu_item_idx ON order_items (menu_item_id);
CREATE INDEX IF NOT EXISTS orders_created_at_idx ON orders (created_at);
