terraform {
  required_providers {
    aws = {
      source  = "hashicorp/aws"
      version = "~> 5.0"
    }
  }
}

provider "aws" {
  region  = "us-east-1"
  profile = "valentinocopperi-develop"
}

resource "aws_ecr_repository" "client_gateway_ecr" {
  name                 = "client-gateway-img"
  image_tag_mutability = "MUTABLE"

  image_scanning_configuration {
    scan_on_push = true
  }
}

resource "aws_ecr_repository" "products_ms_ecr" {
  name                 = "products-ms-repo"
  image_tag_mutability = "MUTABLE"

  image_scanning_configuration {
    scan_on_push = true
  }
}

resource "aws_ecr_repository" "orders_ms_ecr" {
  name                 = "orders-ms-repo"
  image_tag_mutability = "MUTABLE"

  image_scanning_configuration {
    scan_on_push = true
  }
}

resource "aws_ecr_repository" "nats_ecr" {
  name                 = "nats-repo"
  image_tag_mutability = "MUTABLE"

  image_scanning_configuration {
    scan_on_push = true
  }
}

output "client_gateway_repository_url" {
  value = aws_ecr_repository.client_gateway_ecr.repository_url
}

output "products_ms_repository_url" {
  value = aws_ecr_repository.products_ms_ecr.repository_url
}

output "orders_ms_repository_url" {
  value = aws_ecr_repository.orders_ms_ecr.repository_url
}

output "nats_repository_url" {
  value = aws_ecr_repository.nats_ecr.repository_url
}