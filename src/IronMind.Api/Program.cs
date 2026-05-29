using System.Reflection;
using System.Text;
using System.Threading.RateLimiting;
using DbUp;
using IronMind.Api.Repositories;
using IronMind.Api.Services;
using Microsoft.AspNetCore.Authentication.JwtBearer;
using Microsoft.AspNetCore.RateLimiting;
using Microsoft.IdentityModel.Tokens;

var builder = WebApplication.CreateBuilder(args);

// Run DbUp migrations on startup
var connectionString = builder.Configuration.GetConnectionString("Default")!;
EnsureDatabase.For.PostgresqlDatabase(connectionString);
var upgrader = DeployChanges.To
    .PostgresqlDatabase(connectionString)
    .WithScriptsEmbeddedInAssembly(Assembly.GetExecutingAssembly())
    .WithTransaction()
    .LogToConsole()
    .Build();
var result = upgrader.PerformUpgrade();
if (!result.Successful)
    throw new Exception("DB migration failed", result.Error);

builder.Services.AddControllers();
builder.Services.AddHttpClient("anthropic");

builder.Services.AddScoped<GameRepository>();
builder.Services.AddScoped<CampaignRepository>();
builder.Services.AddScoped<ShowcaseRepository>();
builder.Services.AddScoped<UsageRepository>();
builder.Services.AddScoped<UserRepository>();
builder.Services.AddScoped<UsageService>();
builder.Services.AddScoped<AuthService>();
builder.Services.AddScoped<ExchangeGuard>();
builder.Services.AddSingleton<CampaignLock>();
builder.Services.AddSingleton<LoginThrottle>();
builder.Services.AddSingleton<MoveDetector>();
builder.Services.AddSingleton<OracleService>();
builder.Services.AddSingleton<DiceService>();
builder.Services.AddSingleton<ContextBuilder>();
builder.Services.AddScoped<ClaudeService>();
builder.Services.AddScoped<StateParser>();
builder.Services.AddScoped<ProgressEngine>();
builder.Services.AddScoped<JournalService>();

var allowedOrigins = builder.Environment.IsDevelopment()
    ? new[] { "http://localhost:5173", "http://localhost:5174" }
    : Array.Empty<string>();

builder.Services.AddCors(opts =>
    opts.AddDefaultPolicy(p =>
        p.WithOrigins(allowedOrigins)
         .AllowAnyHeader()
         .AllowAnyMethod()));

var jwtKey = builder.Configuration["Jwt:Key"]
    ?? throw new InvalidOperationException("Jwt:Key not configured");

builder.Services.AddAuthentication(JwtBearerDefaults.AuthenticationScheme)
    .AddJwtBearer(opts =>
    {
        opts.TokenValidationParameters = new TokenValidationParameters
        {
            ValidateIssuer = true,
            ValidateAudience = true,
            ValidateLifetime = true,
            ValidateIssuerSigningKey = true,
            ValidIssuer = builder.Configuration["Jwt:Issuer"],
            ValidAudience = builder.Configuration["Jwt:Audience"],
            IssuerSigningKey = new SymmetricSecurityKey(Encoding.UTF8.GetBytes(jwtKey)),
            ClockSkew = TimeSpan.FromMinutes(1)
        };
    });

builder.Services.AddAuthorization();

builder.Services.AddRateLimiter(opts =>
{
    opts.RejectionStatusCode = 429;
    opts.AddFixedWindowLimiter("auth", o =>
    {
        o.PermitLimit = 10;
        o.Window = TimeSpan.FromMinutes(1);
        o.QueueLimit = 0;
    });
    opts.AddSlidingWindowLimiter("claude", o =>
    {
        o.PermitLimit = 20;
        o.Window = TimeSpan.FromMinutes(1);
        o.SegmentsPerWindow = 4;
        o.QueueLimit = 0;
    });
    opts.AddFixedWindowLimiter("showcase", o =>
    {
        o.PermitLimit = 60;
        o.Window = TimeSpan.FromMinutes(1);
        o.QueueLimit = 0;
    });
});

var app = builder.Build();

if (!app.Environment.IsDevelopment())
    app.UseHttpsRedirection();

app.UseCors();
app.UseRateLimiter();
app.UseAuthentication();
app.UseAuthorization();
app.MapControllers();

if (!app.Environment.IsDevelopment())
{
    app.UseDefaultFiles();
    app.UseStaticFiles();
    app.MapFallbackToFile("index.html");
}

app.Run();
