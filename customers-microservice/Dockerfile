FROM golang:1.26-alpine AS build
WORKDIR /src
COPY go.mod go.sum ./
RUN go mod download
COPY *.go ./
RUN CGO_ENABLED=0 go build -trimpath -o /customers .

FROM alpine:3.23
COPY --from=build /customers /usr/local/bin/customers
USER 65534:65534
EXPOSE 3003
ENTRYPOINT ["/usr/local/bin/customers"]
