-- ลำดับเลข SKU ที่ระบบสร้างให้ (SKU-1001, SKU-1002, ...)
CREATE SEQUENCE "product_sku_seq" START WITH 1001;

-- ถ้ามีสินค้าอยู่แล้ว ให้นับต่อจากเลขสูงสุด
SELECT setval(
  'product_sku_seq',
  GREATEST(1000, COALESCE((SELECT MAX(substring("sku" FROM 5)::bigint) FROM "Product" WHERE "sku" ~ '^SKU-[0-9]+$'), 1000))
);
