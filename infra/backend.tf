###############################################################################
# Remote State Backend (S3 + DynamoDB locking)
###############################################################################

terraform {
  backend "s3" {
    bucket         = "kiro-group-1-chat-bot-llm-tfstate"
    key            = "dev/terraform.tfstate"
    region         = "ap-southeast-1"
    encrypt        = true
    dynamodb_table = "kiro-group-1-chat-bot-llm-tflock"
  }
}
