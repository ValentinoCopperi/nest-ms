output "client_gateway_repository_url" {
  description = "URL del repositorio ECR del gateway."
  value       = aws_ecr_repository.service["client_gateway"].repository_url
}

output "customers_ms_repository_url" {
  description = "URL del repositorio ECR de Customers."
  value       = aws_ecr_repository.service["customers_ms"].repository_url
}

output "ecr_repository_urls" {
  description = "URLs de los repositorios ECR por servicio."
  value = {
    for service, repository in aws_ecr_repository.service : service => repository.repository_url
  }
}

output "nats_repository_url" {
  description = "URL del repositorio ECR de NATS."
  value       = aws_ecr_repository.service["nats"].repository_url
}

output "orders_ms_repository_url" {
  description = "URL del repositorio ECR de Orders."
  value       = aws_ecr_repository.service["orders_ms"].repository_url
}

output "products_ms_repository_url" {
  description = "URL del repositorio ECR de Products."
  value       = aws_ecr_repository.service["products_ms"].repository_url
}
