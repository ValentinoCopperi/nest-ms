output "client_gateway_repository_url" {
  description = "URL del repositorio ECR del gateway."
  value       = try(aws_ecr_repository.service["client_gateway"].repository_url, null)
}

output "customers_ms_repository_url" {
  description = "URL del repositorio ECR de Customers."
  value       = try(aws_ecr_repository.service["customers_ms"].repository_url, null)
}

output "ecr_repository_urls" {
  description = "URLs de los repositorios ECR por servicio."
  value = {
    for service, repository in aws_ecr_repository.service : service => repository.repository_url
  }
}

output "nats_repository_url" {
  description = "URL del repositorio ECR de NATS."
  value       = try(aws_ecr_repository.service["nats"].repository_url, null)
}

output "orders_ms_repository_url" {
  description = "URL del repositorio ECR de Orders."
  value       = try(aws_ecr_repository.service["orders_ms"].repository_url, null)
}

output "originals_bucket_name" {
  description = "Nombre del bucket para PRODUCT_IMAGES_ORIGINALS_BUCKET en Products."
  value       = aws_s3_bucket.originals.id
}

output "product_thumbnail_function_name" {
  description = "Nombre de la función que genera miniaturas de productos."
  value       = aws_lambda_function.product_thumbnail.function_name
}

output "products_ms_repository_url" {
  description = "URL del repositorio ECR de Products."
  value       = try(aws_ecr_repository.service["products_ms"].repository_url, null)
}

output "thumbnails_bucket_name" {
  description = "Nombre del bucket privado de miniaturas de productos."
  value       = aws_s3_bucket.thumbnails.id
}
