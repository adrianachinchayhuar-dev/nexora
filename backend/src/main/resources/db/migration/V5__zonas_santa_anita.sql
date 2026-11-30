-- Zonas de abastecimiento del piloto (Tabla B2 de la monografía): seis referencias de barrio en Santa Anita.
-- Son datos de referencia, no de prueba: existen aunque el modo demostración esté apagado (el registro las necesita).
-- No usamos GPS ni mapas: la bodega elige su zona al registrarse y la plataforma agrupa por zona.
INSERT INTO zona (id, distrito, nombre) VALUES
    ('sa-a', 'Santa Anita', 'Zona A · Urb. Los Ficus (Av. Bolognesi y Av. 7 de Junio)'),
    ('sa-b', 'Santa Anita', 'Zona B · Urb. Santa Anita (Jr. Las Perdices y Jr. Los Milanos)'),
    ('sa-c', 'Santa Anita', 'Zona C · Urb. Los Robles (Av. Los Ruiseñores y Jr. Los Alcanfores)'),
    ('sa-d', 'Santa Anita', 'Zona D · Coop. Universal (Av. Los Eucaliptos)'),
    ('sa-e', 'Santa Anita', 'Zona E · Coop. Los Chancas de Andahuaylas (Av. Los Chancas y Av. La Encalada)'),
    ('sa-f', 'Santa Anita', 'Zona F · Urb. Los Cedros (Av. Huarochirí y Carretera Central)')
ON CONFLICT (id) DO NOTHING;

-- Bases creadas con las zonas anteriores (Santa Anita Centro/Norte y Villa El Salvador): se pasan a las nuevas.
UPDATE negocio SET zona_id = 'sa-a' WHERE zona_id = 'sa-norte';
UPDATE negocio SET zona_id = 'sa-b' WHERE zona_id IN ('sa-centro', 'ves-1', 'ves-2');
UPDATE negocio SET distrito = 'Santa Anita' WHERE zona_id LIKE 'sa-%';
UPDATE compra_conjunta SET zona_id = 'sa-a' WHERE zona_id = 'sa-norte';
UPDATE compra_conjunta SET zona_id = 'sa-b' WHERE zona_id IN ('sa-centro', 'ves-1', 'ves-2');
UPDATE producto SET zonas = 'sa-a,sa-b,sa-c,sa-d,sa-e,sa-f'
    WHERE zonas LIKE '%sa-centro%' OR zonas LIKE '%sa-norte%' OR zonas LIKE '%ves-%';
DELETE FROM zona WHERE id IN ('sa-centro', 'sa-norte', 'ves-1', 'ves-2');
