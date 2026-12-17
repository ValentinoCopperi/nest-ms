locals {
  ecr_repository_names = {
    client_gateway = "client-gateway-img"
    customers_ms   = "customers-ms-repo"
    nats           = "nats-repo"
    orders_ms      = "orders-ms-repo"
    products_ms    = "products-ms-repo"
  }
}

resource "aws_ecr_repository" "service" {
  for_each = local.ecr_repository_names

  name                 = each.value
  image_tag_mutability = "MUTABLE"

  image_scanning_configuration {
    scan_on_push = true
  }
}
