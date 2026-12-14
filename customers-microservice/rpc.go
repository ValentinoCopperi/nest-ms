package main

import (
	"bytes"
	"context"
	"database/sql"
	"encoding/json"
	"errors"
	"fmt"
	"log/slog"
	"net/http"
	"time"

	"github.com/nats-io/nats.go"
)

const (
	customerQueue  = "customers-ms"
	requestTimeout = 1500 * time.Millisecond
)

// Nest sends one request per inbox. The final reply echoes its packet ID.
type nestRequest struct {
	ID   string          `json:"id"`
	Data json.RawMessage `json:"data"`
}

type nestReply[T any] struct {
	ID         string      `json:"id"`
	IsDisposed bool        `json:"isDisposed"`
	Response   *T          `json:"response,omitempty"`
	Err        *rpcFailure `json:"err,omitempty"`
}

type rpcFailure struct {
	StatusCode int    `json:"statusCode"`
	Message    string `json:"message"`
}

func subscribeCustomers(conn *nats.Conn, service customerService, logger *slog.Logger) error {
	routes := []struct {
		subject string
		handle  nats.MsgHandler
	}{
		{"customers.profile.create.v1", replyToNest(logger, service.create)},
		{"customers.profile.get.v1", replyToNest(logger, service.get)},
		{"customers.profile.list.v1", replyToNest(logger, service.list)},
		{"customers.stats.v1", replyToNest(logger, service.stats)},
		{"customers.notes.list.v1", replyToNest(logger, service.notes)},
		{"customers.notes.add.v1", replyToNest(logger, service.addNote)},
		{"customers.profile.update.v1", replyToNest(logger, service.update)},
		{"customers.status.set.v1", replyToNest(logger, service.setStatus)},
		{"customers.validate.v1", replyToNest(logger, service.status)},
	}
	for _, route := range routes {
		if _, err := conn.QueueSubscribe(route.subject, customerQueue, route.handle); err != nil {
			return fmt.Errorf("subscribe to %s: %w", route.subject, err)
		}
	}
	return nil
}

func replyToNest[Input, Output any](logger *slog.Logger, handle func(context.Context, Input) (Output, error)) nats.MsgHandler {
	return func(msg *nats.Msg) {
		var request nestRequest
		if msg.Reply == "" || json.Unmarshal(msg.Data, &request) != nil || request.ID == "" {
			return
		}
		started := time.Now()
		log := logger.With("subject", msg.Subject, "requestId", msg.Header.Get("x-request-id"))

		reply := nestReply[Output]{ID: request.ID, IsDisposed: true}
		input, err := decodeInput[Input](request.Data)
		if err == nil {
			ctx, cancel := context.WithTimeout(context.Background(), requestTimeout)
			defer cancel()
			var output Output
			output, err = handle(ctx, input)
			if err == nil {
				reply.Response = &output
			}
		}
		if err != nil {
			reply.Err = failureFor(err)
			if reply.Err.StatusCode >= 500 {
				log.Error("customer operation failed", "error", err)
			}
		}

		body, err := json.Marshal(reply)
		if err == nil {
			err = msg.Respond(body)
		}
		if err != nil {
			log.Error("send NATS reply", "error", err)
		}
		log.Info("customer request", "success", reply.Err == nil && err == nil,
			"durationMs", time.Since(started).Milliseconds())
	}
}

func decodeInput[T any](data json.RawMessage) (T, error) {
	var input T
	data = bytes.TrimSpace(data)
	if len(data) == 0 || data[0] != '{' {
		return input, invalidInput("Invalid request payload")
	}
	decoder := json.NewDecoder(bytes.NewReader(data))
	decoder.DisallowUnknownFields()
	if err := decoder.Decode(&input); err != nil {
		return input, invalidInput("Invalid request payload")
	}
	return input, nil
}

func failureFor(err error) *rpcFailure {
	var invalid invalidInput
	switch {
	case errors.As(err, &invalid):
		return &rpcFailure{http.StatusBadRequest, invalid.Error()}
	case errors.Is(err, sql.ErrNoRows):
		return &rpcFailure{http.StatusNotFound, "Customer not found"}
	case errors.Is(err, context.DeadlineExceeded):
		return &rpcFailure{http.StatusGatewayTimeout, "Customers database timed out"}
	default:
		return &rpcFailure{http.StatusInternalServerError, "Internal server error"}
	}
}
