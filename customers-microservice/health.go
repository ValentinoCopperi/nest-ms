package main

import (
	"context"
	"database/sql"
	"errors"
	"net/http"
	"time"

	"github.com/gin-gonic/gin"
	"github.com/nats-io/nats.go"
)

type healthProbes struct {
	nats *nats.Conn
	db   *sql.DB
}

type dependencyHealth struct {
	Status string `json:"status"`
}

type readinessResponse struct {
	Status  string                      `json:"status"`
	Details map[string]dependencyHealth `json:"details"`
}

func healthRouter(probes healthProbes) http.Handler {
	gin.SetMode(gin.ReleaseMode)
	router := gin.New()
	router.Use(gin.Recovery())

	router.GET("/health/live", func(c *gin.Context) {
		c.Header("Cache-Control", "no-store")
		c.JSON(http.StatusOK, gin.H{"status": "ok"})
	})
	router.GET("/health/ready", probes.readiness)
	router.GET("/health/dependencies", probes.readiness)
	return router
}

func (p healthProbes) readiness(c *gin.Context) {
	ctx := c.Request.Context()
	natsReady := p.checkNATS(ctx)
	mysqlReady := p.checkMySQL(ctx)
	result := readinessResponse{
		Status: "ok",
		Details: map[string]dependencyHealth{
			"nats":  checkStatus(natsReady),
			"mysql": checkStatus(mysqlReady),
		},
	}
	status := http.StatusOK
	if !natsReady || !mysqlReady {
		result.Status = "error"
		status = http.StatusServiceUnavailable
	}
	c.Header("Cache-Control", "no-store")
	c.JSON(status, result)
}

func (p healthProbes) checkNATS(ctx context.Context) bool {
	ctx, cancel := context.WithTimeout(ctx, time.Second)
	defer cancel()
	return p.nats.IsConnected() && p.nats.FlushWithContext(ctx) == nil
}

func (p healthProbes) checkMySQL(ctx context.Context) bool {
	ctx, cancel := context.WithTimeout(ctx, time.Second)
	defer cancel()
	var id string
	err := p.db.QueryRowContext(ctx, "SELECT c.id FROM customers c LEFT JOIN customer_notes n ON n.customer_id = c.id LIMIT 1").Scan(&id)
	return err == nil || errors.Is(err, sql.ErrNoRows)
}

func checkStatus(ready bool) dependencyHealth {
	if ready {
		return dependencyHealth{Status: "up"}
	}
	return dependencyHealth{Status: "down"}
}
