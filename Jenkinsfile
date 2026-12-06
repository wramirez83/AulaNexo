// Gobierna los dos contenedores de la Entrega 1: aula-nexo-app y aula-nexo-db.
// Las claves salen del almacén de Jenkins (aula-db y aula-jwt). No viven en la imagen.
pipeline {
    agent any

    options {
        timestamps()
        disableConcurrentBuilds()
    }

    environment {
        IMAGE_APP = "aula-nexo-app:${BUILD_NUMBER}"
        IMAGE_DB = "aula-nexo-db:${BUILD_NUMBER}"
        APP_PORT = "18095"
        DB_HOST = "aula-roto"
        POSTGRES_DB = "aula_lms"
    }

    stages {
        stage('Preparar codigo') {
            steps {
                sh '''
                    set -eu
                    destino="${CI_SRC}/build-${BUILD_NUMBER}"
                    rm -rf "$destino"
                    mkdir -p "$destino"
                    cp -a . "$destino/"
                    rm -f "$destino/.env" "$destino/jenkins/.env"
                    printf '%s' "$destino" > .ci-destino
                '''
            }
        }

        stage('Construir imagenes') {
            steps {
                sh '''
                    set -eu
                    destino="$(cat .ci-destino)"
                    docker build -t "$IMAGE_DB" -f "$destino/db/Dockerfile" "$destino/db"
                    docker build -t "$IMAGE_APP" -f "$destino/app/Dockerfile" "$destino"
                    docker image inspect "$IMAGE_DB" --format '{{.Id}} {{.RepoTags}}'
                    docker image inspect "$IMAGE_APP" --format '{{.Id}} {{.RepoTags}}'
                '''
            }
        }

        stage('Comunicacion entre contenedores') {
            steps {
                withCredentials([
                    usernamePassword(
                        credentialsId: 'aula-db',
                        usernameVariable: 'POSTGRES_USER',
                        passwordVariable: 'POSTGRES_PASSWORD'
                    ),
                    string(credentialsId: 'aula-jwt', variable: 'JWT_SECRET')
                ]) {
                    sh '''
                        set -eu
                        destino="$(cat .ci-destino)"
                        export IMAGE_APP IMAGE_DB APP_PORT DB_HOST POSTGRES_DB
                        export BASE_URL="http://host.docker.internal:${APP_PORT}"
                        chmod +x "$destino/scripts/verificar-comunicacion.sh"
                        "$destino/scripts/verificar-comunicacion.sh"
                    '''
                }
            }
        }
    }

    post {
        always {
            sh '''
                docker rm -f aulanexo-ci-app aulanexo-ci-db >/dev/null 2>&1 || true
                docker network rm aulanexo_ci_net >/dev/null 2>&1 || true
                if [ -f .ci-destino ]; then
                    rm -rf "$(cat .ci-destino)"
                fi
            '''
        }
    }
}
