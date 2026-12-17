moved {
  from = aws_ecr_repository.client_gateway_ecr
  to   = aws_ecr_repository.service["client_gateway"]
}

moved {
  from = aws_ecr_repository.nats_ecr
  to   = aws_ecr_repository.service["nats"]
}

moved {
  from = aws_ecr_repository.orders_ms_ecr
  to   = aws_ecr_repository.service["orders_ms"]
}

moved {
  from = aws_ecr_repository.products_ms_ecr
  to   = aws_ecr_repository.service["products_ms"]
}
