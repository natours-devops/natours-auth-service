
pipeline {
    agent any

    options {
        timestamps()
        disableConcurrentBuilds()
        buildDiscarder(logRotator(numToKeepStr: '10'))
        skipDefaultCheckout(true)
    }

    environment {
        AWS_REGION     = 'us-east-1'
        ECR_REGISTRY   = '772097700150.dkr.ecr.us-east-1.amazonaws.com'
        ECR_REPOSITORY = 'natours-auth-service'
    }

    stages {
        stage('Checkout') {
            steps {
                checkout scm

                script {
                    def sha = sh(
                        script: 'git rev-parse --short=12 HEAD',
                        returnStdout: true
                    ).trim()

                    env.IMAGE_TAG = "${sha}-${env.BUILD_NUMBER}"
                    env.IMAGE_URI = "${env.ECR_REGISTRY}/${env.ECR_REPOSITORY}:${env.IMAGE_TAG}"

                    echo "Building image: ${env.IMAGE_URI}"
                }
            }
        }

        stage('Install Dependencies') {
            steps {
                sh '''
                    node --version
                    npm --version
                    npm ci
                '''
            }
        }

        stage('Docker Build') {
            steps {
                sh '''
                    docker build -t "$IMAGE_URI" .
                '''
            }
        }

        stage('Trivy Security Scan') {
            steps {
                sh '''
                    trivy image \
                      --exit-code 1 \
                      --severity HIGH,CRITICAL \
                      --ignore-unfixed \
                      --no-progress \
                      "$IMAGE_URI"
                '''
            }
        }

        stage('Login to Amazon ECR') {
            steps {
                sh '''#!/bin/bash
                    set -euo pipefail
                    set +x

                    aws ecr get-login-password \
                      --region "$AWS_REGION" |
                    docker login \
                      --username AWS \
                      --password-stdin "$ECR_REGISTRY"
                '''
            }
        }

        stage('Push Image to ECR') {
            steps {
                sh '''
                    docker push "$IMAGE_URI"
                '''
            }
        }
    }

    post {
        success {
            echo 'Auth Service CI pipeline completed successfully!'
        }

        failure {
            echo 'CI pipeline failed. Check Jenkins console output.'
        }

        always {
            script {
                if (env.IMAGE_URI?.trim()) {
                    sh 'docker rmi "$IMAGE_URI" || true'
                }
            }

            deleteDir()
        }
    }
}
