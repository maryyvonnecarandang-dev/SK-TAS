FROM maven:3.10-eclipse-temurin-25-noble AS build

WORKDIR /app

COPY sktas/pom.xml ./sktas/pom.xml
COPY sktas/src ./sktas/src
COPY frontend ./frontend

WORKDIR /app/sktas

RUN mvn clean package -Dmaven.test.skip=true

FROM eclipse-temurin:25-jre-noble

WORKDIR /app

COPY --from=build /app/sktas/target/sktas-0.0.1-SNAPSHOT.jar app.jar

EXPOSE 8080

ENTRYPOINT ["java", "-jar", "app.jar"]
