IF DB_ID(N'courier_platform') IS NULL
BEGIN
    CREATE DATABASE courier_platform;
END
GO

USE courier_platform;
GO

IF OBJECT_ID(N'dbo.batches', N'U') IS NULL
BEGIN
    CREATE TABLE dbo.batches (
        batch_id UNIQUEIDENTIFIER NOT NULL PRIMARY KEY,
        status VARCHAR(30) NOT NULL,
        total_count INT NOT NULL,
        success_count INT NOT NULL DEFAULT 0,
        failed_count INT NOT NULL DEFAULT 0,
        created_at DATETIME2(3) NOT NULL DEFAULT SYSUTCDATETIME(),
        updated_at DATETIME2(3) NOT NULL DEFAULT SYSUTCDATETIME()
    );
END
GO

IF OBJECT_ID(N'dbo.orders', N'U') IS NULL
BEGIN
    CREATE TABLE dbo.orders (
        id BIGINT IDENTITY(1,1) NOT NULL PRIMARY KEY,
        order_id NVARCHAR(100) NOT NULL,
        courier_partner VARCHAR(50) NOT NULL,
        courier_order_id NVARCHAR(200) NULL,
        awb_number NVARCHAR(200) NULL,
        status VARCHAR(30) NOT NULL,
        request_payload NVARCHAR(MAX) NULL,
        courier_request_payload NVARCHAR(MAX) NULL,
        courier_response_payload NVARCHAR(MAX) NULL,
        last_error_code VARCHAR(100) NULL,
        last_error_message NVARCHAR(1000) NULL,
        created_at DATETIME2(3) NOT NULL DEFAULT SYSUTCDATETIME(),
        updated_at DATETIME2(3) NOT NULL DEFAULT SYSUTCDATETIME(),
        CONSTRAINT UQ_orders_order_id UNIQUE(order_id)
    );

    CREATE INDEX IX_orders_courier_partner ON dbo.orders(courier_partner);
    CREATE INDEX IX_orders_awb ON dbo.orders(awb_number);
    CREATE INDEX IX_orders_status ON dbo.orders(status);
END
GO

IF OBJECT_ID(N'dbo.tracking_history', N'U') IS NULL
BEGIN
    CREATE TABLE dbo.tracking_history (
        id BIGINT IDENTITY(1,1) NOT NULL PRIMARY KEY,
        order_id BIGINT NOT NULL,
        status VARCHAR(30) NOT NULL,
        event_timestamp DATETIME2(3) NOT NULL DEFAULT SYSUTCDATETIME(),
        raw_payload NVARCHAR(MAX) NULL,
        CONSTRAINT FK_tracking_order FOREIGN KEY(order_id) REFERENCES dbo.orders(id)
    );

    CREATE INDEX IX_tracking_order_event ON dbo.tracking_history(order_id, event_timestamp);
END
GO

IF OBJECT_ID(N'dbo.batch_items', N'U') IS NULL
BEGIN
    CREATE TABLE dbo.batch_items (
        id BIGINT IDENTITY(1,1) NOT NULL PRIMARY KEY,
        batch_id UNIQUEIDENTIFIER NOT NULL,
        order_id BIGINT NULL,
        client_order_id NVARCHAR(100) NOT NULL,
        status VARCHAR(30) NOT NULL,
        error_code VARCHAR(100) NULL,
        error_message NVARCHAR(1000) NULL,
        created_at DATETIME2(3) NOT NULL DEFAULT SYSUTCDATETIME(),
        updated_at DATETIME2(3) NOT NULL DEFAULT SYSUTCDATETIME(),
        CONSTRAINT FK_batch_items_batch FOREIGN KEY(batch_id) REFERENCES dbo.batches(batch_id),
        CONSTRAINT FK_batch_items_order FOREIGN KEY(order_id) REFERENCES dbo.orders(id)
    );

    CREATE INDEX IX_batch_items_batch ON dbo.batch_items(batch_id);
END
GO
