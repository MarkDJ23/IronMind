FROM mcr.microsoft.com/dotnet/sdk:10.0 AS build
WORKDIR /src

RUN apt-get update && apt-get install -y curl && \
    curl -fsSL https://deb.nodesource.com/setup_22.x | bash - && \
    apt-get install -y nodejs && \
    rm -rf /var/lib/apt/lists/*

COPY src/ironmind-client/package.json src/ironmind-client/package-lock.json ./ironmind-client/
RUN cd ironmind-client && npm ci

COPY src/IronMind.Api/IronMind.Api.csproj ./IronMind.Api/
RUN cd IronMind.Api && dotnet restore

COPY src/ironmind-client/ ./ironmind-client/
RUN cd ironmind-client && npm run build

COPY src/IronMind.Api/ ./IronMind.Api/
COPY data/ ./IronMind.Api/data/

RUN mkdir -p IronMind.Api/wwwroot && cp -r ironmind-client/dist/* IronMind.Api/wwwroot/
RUN cd IronMind.Api && dotnet publish -c Release -o /app --no-restore -p:PublishSpa=false

FROM mcr.microsoft.com/dotnet/aspnet:10.0
WORKDIR /app
COPY --from=build /app .
COPY --from=build /src/IronMind.Api/data/ ./data/

ENV ASPNETCORE_ENVIRONMENT=Production
ENV ASPNETCORE_URLS=http://0.0.0.0:8080
EXPOSE 8080

ENTRYPOINT ["dotnet", "IronMind.Api.dll"]
