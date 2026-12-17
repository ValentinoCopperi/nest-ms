variable "aws_profile" {
  description = "Perfil opcional de AWS. Si se omite o se deja vacío, el proveedor usa su cadena de credenciales."
  type        = string
  default     = null
}

variable "aws_region" {
  description = "Región de AWS de los recursos del proyecto."
  type        = string
  default     = "us-east-1"
}
