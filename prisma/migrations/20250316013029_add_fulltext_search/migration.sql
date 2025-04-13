-- This is an empty migration.
-- Agrega la columna calculada 'searchData'
ALTER TABLE "Product" ADD COLUMN "searchData" tsvector
GENERATED ALWAYS AS (to_tsvector('spanish', "name" || ' ' || "description")) STORED;

-- Crea el índice GIN
CREATE INDEX product_search_data_idx ON "Product" USING GIN ("searchData");