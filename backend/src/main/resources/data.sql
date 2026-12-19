INSERT INTO destination_rates (id, daily, flight) SELECT 'paris', 105, 185 WHERE NOT EXISTS (SELECT 1 FROM destination_rates WHERE id = 'paris');
INSERT INTO destination_rates (id, daily, flight) SELECT 'agra', 45, 540 WHERE NOT EXISTS (SELECT 1 FROM destination_rates WHERE id = 'agra');
INSERT INTO destination_rates (id, daily, flight) SELECT 'sydney', 130, 840 WHERE NOT EXISTS (SELECT 1 FROM destination_rates WHERE id = 'sydney');
INSERT INTO destination_rates (id, daily, flight) SELECT 'cairo', 55, 285 WHERE NOT EXISTS (SELECT 1 FROM destination_rates WHERE id = 'cairo');
INSERT INTO destination_rates (id, daily, flight) SELECT 'niagara', 115, 510 WHERE NOT EXISTS (SELECT 1 FROM destination_rates WHERE id = 'niagara');
INSERT INTO destination_rates (id, daily, flight) SELECT 'rio', 75, 650 WHERE NOT EXISTS (SELECT 1 FROM destination_rates WHERE id = 'rio');
