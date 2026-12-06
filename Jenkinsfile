
pipeline {
    agent any

    options {
        timestamps()
        disableConcurrentBuilds()
        buildDiscarder(logRotator(numToKeepStr: '10'))
        skipDefaultCheckout(true)
    }
    
    triggers {
        githubPush()
    }

    environment {
        AWS_REGION     = 'us-east-1'
        ECR_REGISTRY   = '772097700150.dkr.ecr.us-east-1.amazonaws.com'
        ECR_REPOSITORY = 'natours-auth-service'
        
        GITOPS_REPO = 'https://github.com/natours-devops/helm.git'
        VALUES_FILE = 'charts/natours-backend/values/auth-service.yaml'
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
                      --severity CRITICAL \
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
        
        stage('Update GitOps Repository') {
            steps {
                withCredentials([
                    gitUsernamePassword(
                        credentialsId: 'natours-gitops-write'
                    )
                ]) {
                    dir('gitops') {
                        sh '''#!/bin/bash
                            set -euo pipefail
                            set +x

                            git clone --branch main \
                              "$GITOPS_REPO" .

                            git config user.name "natours-jenkins"
                            git config user.email "jenkins@natours.local"

                            test -f "$VALUES_FILE"

                            yq -i \
                              '.image.tag = strenv(IMAGE_TAG)' \
                              "$VALUES_FILE"

                            git add "$VALUES_FILE"

                            if git diff --cached --quiet; then
                                echo "GitOps image tag already updated"
                                exit 0
                            fi

                            git commit -m \
                              "ci: update auth-service image to ${IMAGE_TAG}"

                            git pull --rebase origin main
                            git push origin HEAD:main

                            echo "GitOps repository updated successfully!"
                        '''
                    }
                }
            }
        }
    }

    post {
        success {
            echo 'auth-service CI pipeline completed successfully!'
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
