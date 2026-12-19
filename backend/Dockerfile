FROM maven:3.9-eclipse-temurin-21 AS build
WORKDIR /project
COPY backend/pom.xml backend/pom.xml
COPY backend/src backend/src
COPY lib/catalog.json lib/catalog.json
RUN mvn -B -f backend/pom.xml package -DskipTests
FROM eclipse-temurin:21-jre
WORKDIR /app
COPY --from=build /project/backend/target/travelite-api-1.0.0.jar /app/travelite.jar
USER 10001
EXPOSE 8080
ENTRYPOINT ["java","-jar","/app/travelite.jar"]
