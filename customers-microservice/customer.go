package main

import (
	"context"
	"encoding/json"
	"net/mail"
	"strings"
	"unicode/utf8"

	"github.com/google/uuid"
)

type customerService struct {
	store customerStore
}

type customerRef struct {
	CustomerID string `json:"customerId"`
}

type createCustomer struct {
	Name  string `json:"name"`
	Email string `json:"email"`
}

type updateCustomer struct {
	customerRef
	Name  json.RawMessage `json:"name"`
	Email json.RawMessage `json:"email"`
}

type setCustomerStatus struct {
	customerRef
	Active *bool `json:"active"`
}

type invalidInput string

func (e invalidInput) Error() string { return string(e) }

func (s customerService) create(ctx context.Context, input createCustomer) (customer, error) {
	name, err := validName(input.Name)
	if err != nil {
		return customer{}, err
	}
	email, err := validEmail(input.Email)
	if err != nil {
		return customer{}, err
	}
	return s.store.create(ctx, name, email)
}

func (s customerService) get(ctx context.Context, input customerRef) (customer, error) {
	id, err := validID(input.CustomerID)
	if err != nil {
		return customer{}, err
	}
	return s.store.get(ctx, id)
}

func (s customerService) update(ctx context.Context, input updateCustomer) (customer, error) {
	id, err := validID(input.CustomerID)
	if err != nil {
		return customer{}, err
	}
	if input.Name == nil && input.Email == nil {
		return customer{}, invalidInput("Provide at least one customer field to update")
	}
	name, err := optionalString(input.Name, validName)
	if err != nil {
		return customer{}, err
	}
	email, err := optionalString(input.Email, validEmail)
	if err != nil {
		return customer{}, err
	}
	return s.store.update(ctx, id, name, email)
}

func (s customerService) setStatus(ctx context.Context, input setCustomerStatus) (customer, error) {
	id, err := validID(input.CustomerID)
	if err != nil {
		return customer{}, err
	}
	if input.Active == nil {
		return customer{}, invalidInput("active must be a boolean")
	}
	return s.store.setActive(ctx, id, *input.Active)
}

func (s customerService) status(ctx context.Context, input customerRef) (customerStatus, error) {
	id, err := validID(input.CustomerID)
	if err != nil {
		return customerStatus{}, err
	}
	return s.store.status(ctx, id)
}

func validID(value string) (string, error) {
	id, err := uuid.Parse(value)
	if err != nil || !strings.EqualFold(id.String(), value) || id.Version() != 4 || id.Variant() != uuid.RFC4122 {
		return "", invalidInput("customerId must be a v4 UUID")
	}
	return id.String(), nil
}

func validName(value string) (string, error) {
	value = strings.TrimSpace(value)
	if value == "" || utf8.RuneCountInString(value) > 150 {
		return "", invalidInput("name must contain between 1 and 150 characters")
	}
	return value, nil
}

func validEmail(value string) (string, error) {
	value = strings.TrimSpace(value)
	address, err := mail.ParseAddress(value)
	if err != nil || address.Address != value || len(value) > 254 {
		return "", invalidInput("email must be a valid email address")
	}
	return value, nil
}

func optionalString(raw json.RawMessage, validate func(string) (string, error)) (*string, error) {
	if raw == nil {
		return nil, nil
	}
	var value string
	if err := json.Unmarshal(raw, &value); err != nil {
		return nil, invalidInput("Profile fields must be strings")
	}
	cleaned, err := validate(value)
	if err != nil {
		return nil, err
	}
	return &cleaned, nil
}
