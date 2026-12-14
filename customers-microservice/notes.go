package main

import (
	"context"
	"database/sql"
	"strings"
	"time"
	"unicode/utf8"

	"github.com/google/uuid"
)

type customerNote struct {
	ID         string    `json:"id"`
	CustomerID string    `json:"customerId"`
	Body       string    `json:"body"`
	CreatedAt  time.Time `json:"createdAt"`
}

type listCustomerNotes struct {
	customerRef
	pageInput
}

type addCustomerNote struct {
	customerRef
	Body string `json:"body"`
}

func (s customerService) notes(ctx context.Context, input listCustomerNotes) (pageResult[customerNote], error) {
	id, err := validID(input.CustomerID)
	if err != nil {
		return pageResult[customerNote]{}, err
	}
	window, err := input.window()
	if err != nil {
		return pageResult[customerNote]{}, err
	}
	if _, err := s.store.status(ctx, id); err != nil {
		return pageResult[customerNote]{}, err
	}
	notes, err := s.store.notes(ctx, id, window)
	if err != nil {
		return pageResult[customerNote]{}, err
	}
	return makePage(window, notes), nil
}

func (s customerService) addNote(ctx context.Context, input addCustomerNote) (customerNote, error) {
	id, err := validID(input.CustomerID)
	if err != nil {
		return customerNote{}, err
	}
	body := strings.TrimSpace(input.Body)
	if body == "" || utf8.RuneCountInString(body) > 1000 {
		return customerNote{}, invalidInput("body must contain between 1 and 1000 characters")
	}
	return s.store.addNote(ctx, id, body)
}

func (s customerStore) notes(ctx context.Context, id string, window pageWindow) ([]customerNote, error) {
	rows, err := s.db.QueryContext(ctx, `
		SELECT id, customer_id, body, created_at
		FROM customer_notes
		WHERE customer_id = ?
		ORDER BY created_at DESC, id DESC
		LIMIT ? OFFSET ?`, id, window.limit+1, window.offset())
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	notes := make([]customerNote, 0, window.limit+1)
	for rows.Next() {
		var note customerNote
		if err := rows.Scan(&note.ID, &note.CustomerID, &note.Body, &note.CreatedAt); err != nil {
			return nil, err
		}
		notes = append(notes, note)
	}
	return notes, rows.Err()
}

func (s customerStore) addNote(ctx context.Context, id, body string) (customerNote, error) {
	note := customerNote{
		ID:         uuid.NewString(),
		CustomerID: id,
		Body:       body,
		CreatedAt:  time.Now().UTC().Truncate(time.Millisecond),
	}
	result, err := s.db.ExecContext(ctx, `
		INSERT INTO customer_notes (id, customer_id, body, created_at)
		SELECT ?, id, ?, ? FROM customers WHERE id = ?`, note.ID, note.Body, note.CreatedAt, note.CustomerID)
	if err != nil {
		return customerNote{}, err
	}
	count, err := result.RowsAffected()
	if err != nil {
		return customerNote{}, err
	}
	if count == 0 {
		return customerNote{}, sql.ErrNoRows
	}
	return note, nil
}
