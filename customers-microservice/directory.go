package main

import (
	"context"
	"strings"
	"unicode/utf8"
)

type pageInput struct {
	Page  *int `json:"page"`
	Limit *int `json:"limit"`
}

type pageWindow struct {
	page  int
	limit int
}

func (p pageInput) window() (pageWindow, error) {
	window := pageWindow{page: 1, limit: 10}
	if p.Page != nil {
		window.page = *p.Page
	}
	if p.Limit != nil {
		window.limit = *p.Limit
	}
	if window.page < 1 || window.page > 10000 {
		return pageWindow{}, invalidInput("page must be between 1 and 10000")
	}
	if window.limit < 1 || window.limit > 100 {
		return pageWindow{}, invalidInput("limit must be between 1 and 100")
	}
	return window, nil
}

func (w pageWindow) offset() int {
	return (w.page - 1) * w.limit
}

type pageResult[T any] struct {
	Items   []T  `json:"items"`
	Page    int  `json:"page"`
	Limit   int  `json:"limit"`
	HasMore bool `json:"hasMore"`
}

func makePage[T any](window pageWindow, items []T) pageResult[T] {
	hasMore := len(items) > window.limit
	if hasMore {
		items = items[:window.limit]
	}
	return pageResult[T]{Items: items, Page: window.page, Limit: window.limit, HasMore: hasMore}
}

type customerFilter struct {
	pageInput
	Active *bool  `json:"active"`
	Search string `json:"search"`
}

type customerStats struct {
	Total    int64 `json:"total"`
	Active   int64 `json:"active"`
	Inactive int64 `json:"inactive"`
}

func (s customerService) list(ctx context.Context, input customerFilter) (pageResult[customer], error) {
	window, err := input.window()
	if err != nil {
		return pageResult[customer]{}, err
	}
	search := strings.TrimSpace(input.Search)
	if utf8.RuneCountInString(search) > 100 {
		return pageResult[customer]{}, invalidInput("search must contain at most 100 characters")
	}
	customers, err := s.store.list(ctx, window, input.Active, search)
	if err != nil {
		return pageResult[customer]{}, err
	}
	return makePage(window, customers), nil
}

func (s customerService) stats(ctx context.Context, _ struct{}) (customerStats, error) {
	return s.store.stats(ctx)
}

func (s customerStore) list(ctx context.Context, window pageWindow, active *bool, search string) ([]customer, error) {
	rows, err := s.db.QueryContext(ctx, selectCustomers+`
		WHERE (? IS NULL OR active = ?)
			AND (LOCATE(?, name) > 0 OR LOCATE(?, email) > 0)
		ORDER BY created_at DESC, id DESC
		LIMIT ? OFFSET ?`,
		active, active, search, search, window.limit+1, window.offset())
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	customers := make([]customer, 0, window.limit+1)
	for rows.Next() {
		result, err := readCustomer(rows)
		if err != nil {
			return nil, err
		}
		customers = append(customers, result)
	}
	return customers, rows.Err()
}

func (s customerStore) stats(ctx context.Context) (customerStats, error) {
	var result customerStats
	err := s.db.QueryRowContext(ctx, `
		SELECT COUNT(*), COUNT(CASE WHEN active = TRUE THEN 1 END)
		FROM customers`).Scan(&result.Total, &result.Active)
	result.Inactive = result.Total - result.Active
	return result, err
}
