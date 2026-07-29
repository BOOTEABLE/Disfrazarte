-- ============================================================================
-- SISTEMA DE GESTIÓN DE INVENTARIO Y COBRANZAS - DISFRAZARTE
-- Esquema MySQL alineado 100% con:
--   - Diagrama de clases (Figura 10): Documento <|-- Cotizacion, ComprobanteVenta
--     Cliente 1--1..* Cotizacion / Cotizacion *--1 Botarga (composición)
--     Cotizacion --actualiza--> Inventario / Inventario o--1..* MaterialTextil
--   - RF-01 (Gestión de Cotizaciones), RF-02 (Control de Inventario Textil),
--     RF-03 (Generación de Comprobantes de Venta)
--   - CU002, CU003, CU004 (precondiciones, poscondiciones y excepciones)
--
-- NOTA DE DISEÑO: las tablas marcadas [SOPORTE TÉCNICO] no son clases de
-- dominio del diagrama UML; son la infraestructura mínima (autenticación,
-- líneas de detalle, bridge de asociación) que cualquier implementación
-- relacional requiere para que el diagrama funcione como sistema real.
-- No contradicen el modelo entregado: lo hacen ejecutable.
-- ============================================================================

CREATE DATABASE IF NOT EXISTS disfrazarte CHARACTER SET utf8mb4;
USE disfrazarte;

-- ----------------------------------------------------------------------------
-- [SOPORTE TÉCNICO] Usuario / Empleado
-- Requerido por RNF-01 (autenticación obligatoria) y por el módulo de
-- Gestión de Empleados. No es clase de dominio del diagrama de clases,
-- por eso vive separada, como capa de infraestructura, no de negocio.
-- ----------------------------------------------------------------------------
CREATE TABLE usuario (
    id              INT AUTO_INCREMENT PRIMARY KEY,
    nombre_completo VARCHAR(150)  NOT NULL,
    email           VARCHAR(150)  NOT NULL UNIQUE,
    password_hash   VARCHAR(255)  NOT NULL,
    rol             ENUM('GERENTE','VENDEDOR') NOT NULL,
    foto_perfil     VARCHAR(255)  NULL,
    activo          BOOLEAN       NOT NULL DEFAULT TRUE,
    creado_en       DATETIME      NOT NULL DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB;

-- ----------------------------------------------------------------------------
-- Cliente  (clase del diagrama: nombreCompleto, telefono, solicitarCotizacion(),
-- realizarPago())
-- ----------------------------------------------------------------------------
CREATE TABLE cliente (
    id              INT AUTO_INCREMENT PRIMARY KEY,
    nombre_completo VARCHAR(150) NOT NULL,
    telefono        VARCHAR(30)  NOT NULL,
    email           VARCHAR(150) NULL,
    ci_ruc          VARCHAR(20)  NULL,   -- necesario para RF-01 "datos de contacto"
    creado_en       DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB;

-- ----------------------------------------------------------------------------
-- Documento (clase PADRE del diagrama: fechaEmision, numeroDoc, generarPDF())
-- Se implementa como patrón "Class Table Inheritance": una tabla base +
-- una tabla por cada clase HIJA (Cotizacion, ComprobanteVenta).
-- ----------------------------------------------------------------------------
CREATE TABLE documento (
    id              INT AUTO_INCREMENT PRIMARY KEY,
    tipo_documento  ENUM('COTIZACION','COMPROBANTE_VENTA') NOT NULL,
    numero_doc      VARCHAR(30)  NOT NULL UNIQUE,
    fecha_emision   DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
    ruta_pdf        VARCHAR(255) NULL     -- resultado de generarPDF()
) ENGINE=InnoDB;

-- ----------------------------------------------------------------------------
-- Cotizacion (HIJA de Documento). Atributos propios: estado, totalEstimado.
-- Métodos: calcularCostos(), aprobarCotizacion() -> se implementan como
-- lógica de aplicación / procedimientos almacenados, no como columnas.
--
-- estado sigue EXACTAMENTE la redacción de tu informe:
--   CU002 poscondición -> 'PENDIENTE'
--   CU004 poscondición -> 'EN_PRODUCCION'
-- Se añaden 'APROBADA' (paso intermedio necesario para disparar RF-02) y
-- 'FACTURADA' / 'CANCELADA' para cerrar el ciclo de vida.
-- ----------------------------------------------------------------------------
CREATE TABLE cotizacion (
    id              INT AUTO_INCREMENT PRIMARY KEY,
    documento_id    INT NOT NULL UNIQUE,
    cliente_id      INT NOT NULL,
    vendedor_id     INT NOT NULL,               -- actor "Vendedor" de CU002
    estado          ENUM('PENDIENTE','APROBADA','EN_PRODUCCION','FACTURADA','CANCELADA')
                    NOT NULL DEFAULT 'PENDIENTE',
    total_estimado  DECIMAL(10,2) NOT NULL DEFAULT 0,
    monto_anticipo  DECIMAL(10,2) NOT NULL DEFAULT 0,  -- CU004: "monto menor al anticipo"
    creado_en       DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (documento_id) REFERENCES documento(id) ON DELETE CASCADE,
    FOREIGN KEY (cliente_id)   REFERENCES cliente(id),
    FOREIGN KEY (vendedor_id)  REFERENCES usuario(id)
) ENGINE=InnoDB;

-- ----------------------------------------------------------------------------
-- Botarga: COMPOSICIÓN 1-a-1 con Cotizacion (si la cotización se borra,
-- la botarga desaparece -> ON DELETE CASCADE materializa la composición).
-- ----------------------------------------------------------------------------
CREATE TABLE botarga (
    id                  INT AUTO_INCREMENT PRIMARY KEY,
    cotizacion_id       INT NOT NULL UNIQUE,
    personaje           VARCHAR(150) NOT NULL,
    tamano              VARCHAR(50)  NOT NULL,
    especificaciones    TEXT NULL,      -- detallarEspecificaciones()
    FOREIGN KEY (cotizacion_id) REFERENCES cotizacion(id) ON DELETE CASCADE
) ENGINE=InnoDB;

-- ----------------------------------------------------------------------------
-- Inventario (clase del diagrama: ultimaActualizacion, generarAlerta()).
-- Se modela como cabecera única de control (patrón "singleton row"),
-- ya que el diagrama la muestra como "1" del lado de la agregación con
-- MaterialTextil (1 Inventario agrupa 1..* MaterialTextil).
-- ----------------------------------------------------------------------------
CREATE TABLE inventario (
    id                  INT AUTO_INCREMENT PRIMARY KEY,
    ultima_actualizacion DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB;

INSERT INTO inventario (id) VALUES (1);  -- fila única de control

-- ----------------------------------------------------------------------------
-- MaterialTextil (clase del diagrama: tipoTela, cantidadMetros,
-- descontarMaterial(), sumarStock()).
-- nivel_minimo es la elaboración necesaria de la excepción documentada en
-- CU003 ("si el stock llega al límite mínimo, alerta de Stock Bajo") — el
-- diagrama menciona la regla pero no el atributo; aquí se concreta.
-- ----------------------------------------------------------------------------
CREATE TABLE material_textil (
    id              INT AUTO_INCREMENT PRIMARY KEY,
    inventario_id   INT NOT NULL DEFAULT 1,
    tipo_tela       VARCHAR(100) NOT NULL,
    cantidad_metros DECIMAL(10,2) NOT NULL DEFAULT 0,
    nivel_minimo    DECIMAL(10,2) NOT NULL DEFAULT 5,
    actualizado_en  DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (inventario_id) REFERENCES inventario(id)
) ENGINE=InnoDB;

-- ----------------------------------------------------------------------------
-- [SOPORTE TÉCNICO] cotizacion_material
-- Es la realización relacional de la asociación "Cotizacion --actualiza--> Inventario".
-- El diagrama solo dibuja la flecha a nivel de clase (Cotizacion actualiza
-- Inventario como un todo); esta tabla es el detalle de QUÉ materiales y
-- QUÉ cantidad pidió esa cotización específica -- indispensable para que
-- RF-02 y la excepción "Pendiente de Reposición" existan de verdad.
-- ----------------------------------------------------------------------------
CREATE TABLE cotizacion_material (
    id                  INT AUTO_INCREMENT PRIMARY KEY,
    cotizacion_id       INT NOT NULL,
    material_textil_id  INT NOT NULL,
    cantidad_requerida  DECIMAL(10,2) NOT NULL,
    estado_reposicion   ENUM('DISPONIBLE','PENDIENTE_REPOSICION') NOT NULL DEFAULT 'DISPONIBLE',
    cantidad_faltante   DECIMAL(10,2) NOT NULL DEFAULT 0,
    FOREIGN KEY (cotizacion_id)      REFERENCES cotizacion(id) ON DELETE CASCADE,
    FOREIGN KEY (material_textil_id) REFERENCES material_textil(id)
) ENGINE=InnoDB;

-- ----------------------------------------------------------------------------
-- ComprobanteVenta (HIJA de Documento). Atributos propios: metodoPago,
-- impuesto. Método registrarPago() -> lógica de aplicación.
-- cotizacion_id es la realización relacional de RF-03: "El sistema debe
-- procesar la ORDEN APROBADA" -- esa orden aprobada ES la Cotizacion.
-- ----------------------------------------------------------------------------
CREATE TABLE comprobante_venta (
    id              INT AUTO_INCREMENT PRIMARY KEY,
    documento_id    INT NOT NULL UNIQUE,
    cotizacion_id   INT NOT NULL,
    cliente_id      INT NOT NULL,
    vendedor_id     INT NOT NULL,
    metodo_pago     VARCHAR(50)   NOT NULL,
    subtotal        DECIMAL(10,2) NOT NULL,
    impuesto        DECIMAL(10,2) NOT NULL,   -- IVA 15% vigente en Ecuador
    descuento       DECIMAL(10,2) NOT NULL DEFAULT 0,
    total           DECIMAL(10,2) NOT NULL,
    creado_en       DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (documento_id)  REFERENCES documento(id) ON DELETE CASCADE,
    FOREIGN KEY (cotizacion_id) REFERENCES cotizacion(id),
    FOREIGN KEY (cliente_id)    REFERENCES cliente(id),
    FOREIGN KEY (vendedor_id)   REFERENCES usuario(id)
) ENGINE=InnoDB;

-- ----------------------------------------------------------------------------
-- [SOPORTE TÉCNICO] detalle_venta
-- La tabla de líneas de venta que pediste. Cada comprobante puede facturar
-- la botarga de su propia cotización y, si aplica, ítems adicionales sin
-- romper la trazabilidad (botarga_id queda NULL en ese caso).
-- ----------------------------------------------------------------------------
CREATE TABLE detalle_venta (
    id                  INT AUTO_INCREMENT PRIMARY KEY,
    comprobante_venta_id INT NOT NULL,
    botarga_id          INT NULL,
    descripcion         VARCHAR(200) NOT NULL,
    cantidad            INT NOT NULL DEFAULT 1,
    precio_unitario     DECIMAL(10,2) NOT NULL,
    subtotal_linea      DECIMAL(10,2) NOT NULL,
    FOREIGN KEY (comprobante_venta_id) REFERENCES comprobante_venta(id) ON DELETE CASCADE,
    FOREIGN KEY (botarga_id) REFERENCES botarga(id)
) ENGINE=InnoDB;


-- ============================================================================
-- LÓGICA DE NEGOCIO (procedimientos almacenados)
-- Implementan calcularCostos(), aprobarCotizacion(), descontarMaterial(),
-- sumarStock(), generarAlerta() y registrarPago() del diagrama de clases,
-- con control transaccional para evitar condiciones de carrera.
-- ============================================================================

DELIMITER $$

-- ----------------------------------------------------------------------------
-- RF-01 / CU002: crear cotización.
-- Valida stock en tiempo real (SIN descontarlo todavía) y marca cada
-- material como PENDIENTE_REPOSICION si no alcanza -- "la proforma se
-- genera igual" tal como especifica tu requerimiento.
-- ----------------------------------------------------------------------------
CREATE PROCEDURE sp_crear_cotizacion(
    IN p_numero_doc     VARCHAR(30),
    IN p_cliente_id     INT,
    IN p_vendedor_id    INT,
    IN p_personaje      VARCHAR(150),
    IN p_tamano         VARCHAR(50),
    IN p_especificaciones TEXT
)
BEGIN
    DECLARE v_documento_id INT;
    DECLARE v_cotizacion_id INT;

    START TRANSACTION;

    INSERT INTO documento (tipo_documento, numero_doc)
    VALUES ('COTIZACION', p_numero_doc);
    SET v_documento_id = LAST_INSERT_ID();

    INSERT INTO cotizacion (documento_id, cliente_id, vendedor_id, estado)
    VALUES (v_documento_id, p_cliente_id, p_vendedor_id, 'PENDIENTE');
    SET v_cotizacion_id = LAST_INSERT_ID();

    INSERT INTO botarga (cotizacion_id, personaje, tamano, especificaciones)
    VALUES (v_cotizacion_id, p_personaje, p_tamano, p_especificaciones);

    COMMIT;

    SELECT v_cotizacion_id AS cotizacion_id;
END$$

-- Agregar un material requerido a una cotización y validar stock disponible
-- (parte de RF-01 "detallar especificaciones" + validación cruzada con RF-02)
CREATE PROCEDURE sp_agregar_material_cotizacion(
    IN p_cotizacion_id      INT,
    IN p_material_textil_id INT,
    IN p_cantidad_requerida DECIMAL(10,2)
)
BEGIN
    DECLARE v_stock_actual DECIMAL(10,2);
    DECLARE v_estado ENUM('DISPONIBLE','PENDIENTE_REPOSICION');
    DECLARE v_faltante DECIMAL(10,2);

    SELECT cantidad_metros INTO v_stock_actual
    FROM material_textil WHERE id = p_material_textil_id;

    IF v_stock_actual >= p_cantidad_requerida THEN
        SET v_estado = 'DISPONIBLE';
        SET v_faltante = 0;
    ELSE
        SET v_estado = 'PENDIENTE_REPOSICION';
        SET v_faltante = p_cantidad_requerida - v_stock_actual;
    END IF;

    INSERT INTO cotizacion_material
        (cotizacion_id, material_textil_id, cantidad_requerida, estado_reposicion, cantidad_faltante)
    VALUES
        (p_cotizacion_id, p_material_textil_id, p_cantidad_requerida, v_estado, v_faltante);
END$$

-- ----------------------------------------------------------------------------
-- RF-02 / CU003 (paso 5) + CU004 poscondición:
-- "El sistema descuenta el material automáticamente cuando se aprueba
-- un pedido" y "el pedido pasa a estado En Producción".
-- Usa SELECT ... FOR UPDATE para bloquear las filas de material y evitar
-- que dos aprobaciones simultáneas descuenten el mismo stock dos veces.
-- ----------------------------------------------------------------------------
CREATE PROCEDURE sp_aprobar_cotizacion(
    IN p_cotizacion_id INT
)
BEGIN
    DECLARE done INT DEFAULT 0;
    DECLARE v_material_id INT;
    DECLARE v_cantidad DECIMAL(10,2);
    DECLARE v_stock DECIMAL(10,2);
    DECLARE v_minimo DECIMAL(10,2);

    DECLARE cur CURSOR FOR
        SELECT material_textil_id, cantidad_requerida
        FROM cotizacion_material
        WHERE cotizacion_id = p_cotizacion_id;
    DECLARE CONTINUE HANDLER FOR NOT FOUND SET done = 1;

    START TRANSACTION;

    OPEN cur;
    read_loop: LOOP
        FETCH cur INTO v_material_id, v_cantidad;
        IF done THEN
            LEAVE read_loop;
        END IF;

        -- Bloqueo de fila para evitar condiciones de carrera (RECOMENDACIÓN
        -- técnica: dos vendedores no pueden descontar el mismo material a la vez)
        SELECT cantidad_metros, nivel_minimo INTO v_stock, v_minimo
        FROM material_textil
        WHERE id = v_material_id
        FOR UPDATE;

        UPDATE material_textil
        SET cantidad_metros = cantidad_metros - v_cantidad,
            actualizado_en = NOW()
        WHERE id = v_material_id;

        -- generarAlerta(): si queda por debajo del mínimo, se deja registrado
        IF (v_stock - v_cantidad) <= v_minimo THEN
            UPDATE cotizacion_material
            SET estado_reposicion = 'PENDIENTE_REPOSICION'
            WHERE cotizacion_id = p_cotizacion_id AND material_textil_id = v_material_id;
        END IF;
    END LOOP;
    CLOSE cur;

    UPDATE cotizacion
    SET estado = 'EN_PRODUCCION'
    WHERE id = p_cotizacion_id;

    UPDATE inventario SET ultima_actualizacion = NOW() WHERE id = 1;

    COMMIT;
END$$

-- Ingreso de insumos por el Gerente (CU003, sumarStock())
CREATE PROCEDURE sp_ingresar_material(
    IN p_material_textil_id INT,
    IN p_cantidad_metros     DECIMAL(10,2)
)
BEGIN
    UPDATE material_textil
    SET cantidad_metros = cantidad_metros + p_cantidad_metros,
        actualizado_en = NOW()
    WHERE id = p_material_textil_id;

    UPDATE inventario SET ultima_actualizacion = NOW() WHERE id = 1;
END$$

-- ----------------------------------------------------------------------------
-- RF-03 / CU004: procesar la orden aprobada, calcular costos totales
-- (incluyendo IVA), generar comprobante y registrar la transacción local.
-- Excepción CU004: si el monto es menor al anticipo, no se genera el recibo.
-- ----------------------------------------------------------------------------
CREATE PROCEDURE sp_generar_venta(
    IN p_numero_doc     VARCHAR(30),
    IN p_cotizacion_id  INT,
    IN p_vendedor_id    INT,
    IN p_metodo_pago    VARCHAR(50),
    IN p_monto_pagado   DECIMAL(10,2),
    IN p_descuento      DECIMAL(10,2)
)
BEGIN
    DECLARE v_documento_id INT;
    DECLARE v_comprobante_id INT;
    DECLARE v_cliente_id INT;
    DECLARE v_subtotal DECIMAL(10,2);
    DECLARE v_impuesto DECIMAL(10,2);
    DECLARE v_total DECIMAL(10,2);
    DECLARE v_anticipo DECIMAL(10,2);
    DECLARE v_botarga_id INT;
    DECLARE v_personaje VARCHAR(150);

    SELECT total_estimado, monto_anticipo, cliente_id
      INTO v_subtotal, v_anticipo, v_cliente_id
      FROM cotizacion WHERE id = p_cotizacion_id;

    -- Excepción CU004: monto menor al anticipo -> pausa la orden, no genera recibo
    IF p_monto_pagado < v_anticipo THEN
        UPDATE cotizacion SET estado = 'PENDIENTE' WHERE id = p_cotizacion_id;
        SELECT 'ORDEN_PAUSADA_MONTO_INSUFICIENTE' AS resultado;
    ELSE
        START TRANSACTION;

        SET v_subtotal = v_subtotal - IFNULL(p_descuento, 0);
        SET v_impuesto = ROUND(v_subtotal * 0.15, 2);   -- IVA 15% vigente
        SET v_total    = v_subtotal + v_impuesto;

        INSERT INTO documento (tipo_documento, numero_doc)
        VALUES ('COMPROBANTE_VENTA', p_numero_doc);
        SET v_documento_id = LAST_INSERT_ID();

        INSERT INTO comprobante_venta
            (documento_id, cotizacion_id, cliente_id, vendedor_id,
             metodo_pago, subtotal, impuesto, descuento, total)
        VALUES
            (v_documento_id, p_cotizacion_id, v_cliente_id, p_vendedor_id,
             p_metodo_pago, v_subtotal, v_impuesto, IFNULL(p_descuento,0), v_total);
        SET v_comprobante_id = LAST_INSERT_ID();

        SELECT id, personaje INTO v_botarga_id, v_personaje
        FROM botarga WHERE cotizacion_id = p_cotizacion_id;

        INSERT INTO detalle_venta
            (comprobante_venta_id, botarga_id, descripcion, cantidad, precio_unitario, subtotal_linea)
        VALUES
            (v_comprobante_id, v_botarga_id, CONCAT('Botarga - ', v_personaje), 1, v_subtotal, v_subtotal);

        UPDATE cotizacion SET estado = 'FACTURADA' WHERE id = p_cotizacion_id;

        COMMIT;

        SELECT v_comprobante_id AS comprobante_venta_id, v_total AS total;
    END IF;
END$$

DELIMITER ;

-- ----------------------------------------------------------------------------
-- Vista de apoyo para el dashboard del Gerente (RF-02 / alertas de stock bajo)
-- ----------------------------------------------------------------------------
CREATE VIEW vw_alertas_stock_bajo AS
SELECT id, tipo_tela, cantidad_metros, nivel_minimo
FROM material_textil
WHERE cantidad_metros <= nivel_minimo;