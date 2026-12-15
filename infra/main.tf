# Express app, a security group, and an Elastic IP so the address never changes.

terraform {
  required_providers {
    aws = {
      source  = "hashicorp/aws"
      version = ">= 5.0"
    }
  }

  # State is kept in a private S3 bucket not, in repo
  backend "s3" {
    key    = "cyberdrop/terraform.tfstate"
    region = "us-east-1"
  }
}

provider "aws" {
  region = var.aws_region
}

# EC2 instance connect ip range, SSH is only possible from the AWS console.
data "aws_ip_ranges" "ec2_instance_connect" {
  services = ["EC2_INSTANCE_CONNECT"]
  regions  = [var.aws_region]
}

# Latest Ubuntu 26.04 LTS image
data "aws_ssm_parameter" "ubuntu_ami" {
  name = "/aws/service/canonical/ubuntu/server/26.04/stable/current/amd64/hvm/ebs-gp3/ami-id"
}

resource "aws_security_group" "server_sg" {
  name        = "cyberdrop-sg"
  description = "CyberDrop: HTTP anywhere, SSH from EC2 instance connect only"

  ingress {
    description = "HTTP (front-end and API)"
    from_port   = 80
    to_port     = 80
    protocol    = "tcp"
    cidr_blocks = ["0.0.0.0/0"]
  }

  ingress {
    description = "SSH via EC2 Instance Connect"
    from_port   = 22
    to_port     = 22
    protocol    = "tcp"
    cidr_blocks = data.aws_ip_ranges.ec2_instance_connect.cidr_blocks
  }

  egress {
    from_port   = 0
    to_port     = 0
    protocol    = "-1"
    cidr_blocks = ["0.0.0.0/0"]
  }
}

resource "aws_instance" "server" {
  ami                    = data.aws_ssm_parameter.ubuntu_ami.value
  instance_type          = var.instance_type
  vpc_security_group_ids = [aws_security_group.server_sg.id]

  # boot script installs and starts everything. commit_sha changes on every push, every deploy builds a fresh server with new code.
  user_data = templatefile("${path.module}/user_data.sh.tpl", {
    repo_url       = var.repo_url
    commit_sha     = var.commit_sha
    db_password    = var.db_password
    jwt_secret     = var.jwt_secret
    encryption_key = var.encryption_key
    nvd_api_key    = var.nvd_api_key
  })
  user_data_replace_on_change = true

  tags = {
    Name = var.instance_name
  }
}

# Elastic IP
resource "aws_eip" "server_eip" {
  instance = aws_instance.server.id
  domain   = "vpc"
}

output "public_ip" {
  value       = aws_eip.server_eip.public_ip
  description = "Public address of CyberDrop"
}
