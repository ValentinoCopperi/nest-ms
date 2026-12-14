package main

import (
	"context"
	"database/sql"
	"time"

	"github.com/google/uuid"
)

type customer struct {
	ID        string    `json:"id"`
	Name      string    `json:"name"`
	Email     string    `json:"email"`
	Active    bool      `json:"active"`
	CreatedAt time.Time `json:"createdAt"`
	UpdatedAt time.Time `json:"updatedAt"`
}

type customerStatus struct {
	ID     string `json:"id"`
	Active bool   `json:"active"`
}

type customerStore struct {
	db *sql.DB
}

func (s customerStore) create(ctx context.Context, name, email string) (customer, error) {
	id := uuid.NewString()
	return s.write(ctx, id, "INSERT INTO customers (id, name, email) VALUES (?, ?, ?)", id, name, email)
}

func (s customerStore) get(ctx context.Context, id string) (customer, error) {
	return readCustomer(s.db.QueryRowContext(ctx, selectCustomer, id))
}

func (s customerStore) status(ctx context.Context, id string) (customerStatus, error) {
	var result customerStatus
	err := s.db.QueryRowContext(ctx, "SELECT id, active FROM customers WHERE id = ?", id).
		Scan(&result.ID, &result.Active)
	return result, err
}

func (s customerStore) update(ctx context.Context, id string, name, email *string) (customer, error) {
	return s.write(ctx, id,
		"UPDATE customers SET name = COALESCE(?, name), email = COALESCE(?, email) WHERE id = ?",
		name, email, id)
}

func (s customerStore) setActive(ctx context.Context, id string, active bool) (customer, error) {
	return s.write(ctx, id, "UPDATE customers SET active = ? WHERE id = ?", active, id)
}

const (
	selectCustomers = "SELECT id, name, email, active, created_at, updated_at FROM customers"
	selectCustomer  = selectCustomers + " WHERE id = ?"
)

func (s customerStore) write(ctx context.Context, id, query string, args ...any) (customer, error) {
	tx, err := s.db.BeginTx(ctx, nil)
	if err != nil {
		return customer{}, err
	}
	defer tx.Rollback()

	if _, err := tx.ExecContext(ctx, query, args...); err != nil {
		return customer{}, err
	}
	result, err := readCustomer(tx.QueryRowContext(ctx, selectCustomer, id))
	if err != nil {
		return customer{}, err
	}
	return result, tx.Commit()
}

func readCustomer(row interface{ Scan(...any) error }) (customer, error) {
	var result customer
	err := row.Scan(&result.ID, &result.Name, &result.Email, &result.Active, &result.CreatedAt, &result.UpdatedAt)
	return result, err
}
