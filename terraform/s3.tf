resource "aws_s3_bucket" "originals" {
  bucket_prefix = "nest-ms-product-originals-"
}

resource "aws_s3_bucket_public_access_block" "originals" {
  bucket = aws_s3_bucket.originals.id

  block_public_acls       = true
  block_public_policy     = true
  ignore_public_acls      = true
  restrict_public_buckets = true
}

resource "aws_s3_bucket" "thumbnails" {
  bucket_prefix = "nest-ms-product-thumbnails-"
}

resource "aws_s3_bucket_public_access_block" "thumbnails" {
  bucket = aws_s3_bucket.thumbnails.id

  block_public_acls       = true
  block_public_policy     = true
  ignore_public_acls      = true
  restrict_public_buckets = true
}

resource "aws_s3_bucket_notification" "originals" {
  bucket = aws_s3_bucket.originals.id

  lambda_function {
    lambda_function_arn = aws_lambda_function.product_thumbnail.arn
    events              = ["s3:ObjectCreated:*"]
    filter_prefix       = "productos/"
  }

  depends_on = [aws_lambda_permission.product_thumbnail_from_s3]
}
