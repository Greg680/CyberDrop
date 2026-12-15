variable "aws_region" {
  description = "AWS region"
  type        = string
  default     = "us-east-1"
}

variable "instance_name" {
  description = "Name tag of the EC2 server"
  type        = string
  default     = "cyberdrop-server"
}

variable "instance_type" {
  description = "EC2 size; t3.small leaves room for PostgreSQL and the front-end build"
  type        = string
  default     = "t3.small"
}

variable "repo_url" {
  description = "Git URL to clone the app from (set by the workflow)"
  type        = string
}

variable "commit_sha" {
  description = "Commit to deploy (set workflow); new value replaces the server"
  type        = string
}

variable "db_password" {
  description = "Password for apps PostgreSQL user"
  type        = string
  sensitive   = true
}

variable "jwt_secret" {
  description = "Secret to sign login tokens"
  type        = string
  sensitive   = true
}

variable "encryption_key" {
  description = "secure-store AES-256 key"
  type        = string
  sensitive   = true
}

variable "nvd_api_key" {
  description = "Optional NVD API key, add when key arrives"
  type        = string
  sensitive   = true
  default     = ""
}
