###############################################################################
# Outputs
###############################################################################

output "cluster_name" {
  description = "EKS cluster name"
  value       = module.eks.cluster_name
}

output "cluster_endpoint" {
  description = "EKS cluster endpoint"
  value       = module.eks.cluster_endpoint
}

output "cluster_security_group_id" {
  description = "Security group ID attached to the EKS cluster"
  value       = module.eks.cluster_primary_security_group_id
}

output "ecr_repository_url" {
  description = "ECR repository URL for app image"
  value       = aws_ecr_repository.app.repository_url
}

output "vpc_id" {
  description = "VPC ID"
  value       = module.vpc.vpc_id
}

output "private_subnets" {
  description = "Private subnet IDs"
  value       = module.vpc.private_subnets
}

output "kubeconfig_command" {
  description = "Command to update kubeconfig"
  value       = "aws eks update-kubeconfig --region ${var.region} --name ${module.eks.cluster_name}"
}

output "deploy_commands" {
  description = "Commands to deploy the app after infra is ready"
  value       = <<-EOT
    # 1. Update kubeconfig
    aws eks update-kubeconfig --region ${var.region} --name ${module.eks.cluster_name}

    # 2. Build and push Docker image
    aws ecr get-login-password --region ${var.region} | docker login --username AWS --password-stdin ${aws_ecr_repository.app.repository_url}
    docker build -t ${aws_ecr_repository.app.repository_url}:latest --target runner .
    docker push ${aws_ecr_repository.app.repository_url}:latest

    # 3. Apply Kubernetes manifests
    kubectl apply -k k8s/overlays/dev
  EOT
}
