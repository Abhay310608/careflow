FROM mcr.microsoft.com/dotnet/sdk:10.0 AS build
WORKDIR /src

COPY Directory.Build.props ./
COPY CareFlow.Core/CareFlow.Core.csproj CareFlow.Core/
COPY CareFlow.Infrastructure/CareFlow.Infrastructure.csproj CareFlow.Infrastructure/
COPY CareFlow.API/CareFlow.API.csproj CareFlow.API/
RUN dotnet restore CareFlow.API/CareFlow.API.csproj

COPY CareFlow.Core/ CareFlow.Core/
COPY CareFlow.Infrastructure/ CareFlow.Infrastructure/
COPY CareFlow.API/ CareFlow.API/
RUN dotnet publish CareFlow.API/CareFlow.API.csproj -c Release -o /app/publish --no-restore

FROM mcr.microsoft.com/dotnet/aspnet:10.0 AS runtime
WORKDIR /app
EXPOSE 8080
ENV ASPNETCORE_URLS=http://+:8080

COPY --from=build /app/publish .
ENTRYPOINT ["dotnet", "CareFlow.API.dll"]
