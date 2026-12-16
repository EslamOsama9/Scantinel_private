using GradProject.ScannerApi;
using Scalar.AspNetCore;

var builder = WebApplication.CreateBuilder(args);

builder.Services.AddDependencies(builder.Configuration);

var app = builder.Build();

using (var scope = app.Services.CreateScope())
{
    var services = scope.ServiceProvider;
    var db = services.GetRequiredService<ApplicationDbContext>();
    await db.Database.MigrateAsync();
    await DbSeeder.SeedAsync(services);
}

// API docs stay available in every environment, as Swagger was before.
app.MapOpenApi();
app.MapScalarApiReference(options => options.WithTitle("Scantinel API"));

app.UseCors();
app.UseAuthentication();
app.UseAuthorization();

app.MapControllers();
app.MapGet("/", () => Results.Redirect("/scalar/v1")).ExcludeFromDescription();
app.MapGet("/api/info", () => Results.Ok(new
{
    service = "Scantinel API",
    scope = "Accounts (register, login, password reset) and the database",
    docs = "/scalar/v1",
    openApi = "/openapi/v1.json"
}));

app.UseExceptionHandler();

app.Run();
