CREATE TABLE IF NOT EXISTS destination_rates (
  id VARCHAR(40) PRIMARY KEY,
  daily INTEGER NOT NULL CHECK (daily > 0),
  flight INTEGER NOT NULL CHECK (flight > 0)
);
