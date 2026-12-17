locals {
  product_thumbnail_function_name = "nest-ms-product-thumbnail"
  product_thumbnail_zip           = "${path.module}/../lambdas/product-thumbnail/build/thumbnail.zip"
}

data "aws_caller_identity" "current" {}

resource "aws_cloudwatch_log_group" "product_thumbnail" {
  name              = "/aws/lambda/${local.product_thumbnail_function_name}"
  retention_in_days = 14
}

resource "aws_iam_role" "product_thumbnail" {
  name = local.product_thumbnail_function_name

  assume_role_policy = jsonencode({
    Version = "2012-10-17"
    Statement = [{
      Effect = "Allow"
      Action = "sts:AssumeRole"
      Principal = {
        Service = "lambda.amazonaws.com"
      }
    }]
  })
}

resource "aws_iam_role_policy" "product_thumbnail" {
  name = "product-thumbnail"
  role = aws_iam_role.product_thumbnail.name

  policy = jsonencode({
    Version = "2012-10-17"
    Statement = [
      {
        Effect   = "Allow"
        Action   = "s3:GetObject"
        Resource = "${aws_s3_bucket.originals.arn}/productos/*"
      },
      {
        Effect   = "Allow"
        Action   = "s3:PutObject"
        Resource = "${aws_s3_bucket.thumbnails.arn}/productos/*"
      },
      {
        Effect   = "Allow"
        Action   = ["logs:CreateLogStream", "logs:PutLogEvents"]
        Resource = "${trimsuffix(aws_cloudwatch_log_group.product_thumbnail.arn, ":*")}:*"
      },
    ]
  })
}

resource "aws_lambda_function" "product_thumbnail" {
  function_name    = local.product_thumbnail_function_name
  role             = aws_iam_role.product_thumbnail.arn
  runtime          = "nodejs22.x"
  architectures    = ["arm64"]
  handler          = "index.handler"
  filename         = local.product_thumbnail_zip
  source_code_hash = filebase64sha256(local.product_thumbnail_zip)
  memory_size      = 512
  timeout          = 15

  environment {
    variables = {
      THUMBNAILS_BUCKET = aws_s3_bucket.thumbnails.id
    }
  }

  depends_on = [aws_iam_role_policy.product_thumbnail]
}

resource "aws_lambda_permission" "product_thumbnail_from_s3" {
  statement_id   = "AllowOriginalsBucketInvoke"
  action         = "lambda:InvokeFunction"
  function_name  = aws_lambda_function.product_thumbnail.function_name
  principal      = "s3.amazonaws.com"
  source_arn     = aws_s3_bucket.originals.arn
  source_account = data.aws_caller_identity.current.account_id
}
