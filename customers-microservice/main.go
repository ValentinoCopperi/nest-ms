package main

import (
	"context"
	"database/sql"
	"errors"
	"fmt"
	"log/slog"
	"net"
	"net/http"
	"os"
	"os/signal"
	"syscall"
	"time"

	"github.com/go-sql-driver/mysql"
	"github.com/nats-io/nats.go"
)

func main() {
	logger := slog.New(slog.NewJSONHandler(os.Stdout, nil)).With("service", customerQueue)
	if err := run(logger); err != nil {
		logger.Error("Customers stopped", "error", err)
		os.Exit(1)
	}
}

func run(logger *slog.Logger) error {
	ctx, stop := signal.NotifyContext(context.Background(), os.Interrupt, syscall.SIGTERM)
	defer stop()

	db, err := openDatabase()
	if err != nil {
		return err
	}
	defer db.Close()

	closed := make(chan struct{})
	conn, err := nats.Connect(env("NATS_SERVERS", nats.DefaultURL), nats.Name(customerQueue),
		nats.RetryOnFailedConnect(true), nats.MaxReconnects(-1), nats.DrainTimeout(5*time.Second),
		nats.ClosedHandler(func(*nats.Conn) { close(closed) }))
	if err != nil {
		return fmt.Errorf("connect to NATS: %w", err)
	}
	defer conn.Close()

	service := customerService{store: customerStore{db: db}}
	if err := subscribeCustomers(conn, service, logger); err != nil {
		return err
	}

	server := &http.Server{
		Addr:              net.JoinHostPort("", env("HEALTH_PORT", "3003")),
		Handler:           healthRouter(healthProbes{nats: conn, db: db}),
		ReadHeaderTimeout: 5 * time.Second,
	}
	web := make(chan error, 1)
	go func() { web <- server.ListenAndServe() }()
	logger.Info("Customers started", "healthAddress", server.Addr)
	select {
	case err := <-web:
		return err
	case <-ctx.Done():
	}

	shutdown, cancel := context.WithTimeout(context.Background(), 6*time.Second)
	defer cancel()
	httpErr := server.Shutdown(shutdown)
	if err := conn.Drain(); err != nil {
		return errors.Join(httpErr, err)
	}
	select {
	case <-closed:
		return httpErr
	case <-shutdown.Done():
		return errors.Join(httpErr, shutdown.Err())
	}
}

func openDatabase() (*sql.DB, error) {
	config := mysql.NewConfig()
	config.Net = "tcp"
	config.Addr = env("MYSQL_ADDR", "127.0.0.1:3306")
	config.User = os.Getenv("MYSQL_USER")
	config.Passwd = os.Getenv("MYSQL_PASSWORD")
	config.DBName = os.Getenv("MYSQL_DATABASE")
	config.ParseTime = true
	config.Timeout = 2 * time.Second
	config.Params = map[string]string{"time_zone": "'+00:00'"}
	if config.User == "" || config.DBName == "" {
		return nil, errors.New("MYSQL_USER and MYSQL_DATABASE are required")
	}
	connector, err := mysql.NewConnector(config)
	if err != nil {
		return nil, err
	}
	db := sql.OpenDB(connector)
	db.SetMaxOpenConns(10)
	db.SetConnMaxLifetime(5 * time.Minute)
	return db, nil
}

func env(key, fallback string) string {
	if value := os.Getenv(key); value != "" {
		return value
	}
	return fallback
}
