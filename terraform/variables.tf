variable "aws_profile" {
  description = "Perfil de AWS que administra los repositorios. Una cadena vacía usa la cadena de credenciales del proveedor."
  type        = string
  default     = "valentinocopperi-develop"
}

variable "aws_region" {
  description = "Región de AWS que aloja los repositorios ECR."
  type        = string
  default     = "us-east-1"
}
