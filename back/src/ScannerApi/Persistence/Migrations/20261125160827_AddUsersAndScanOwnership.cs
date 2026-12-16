using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace GradProject.ScannerApi.Persistence.Migrations
{
    /// <inheritdoc />
    public partial class AddUsersAndScanOwnership : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.CreateTable(
                name: "Users",
                columns: table => new
                {
                    Id = table.Column<int>(type: "int", nullable: false)
                        .Annotation("SqlServer:Identity", "1, 1"),
                    Email = table.Column<string>(type: "nvarchar(max)", nullable: false),
                    NormalizedEmail = table.Column<string>(type: "nvarchar(450)", nullable: false),
                    DisplayName = table.Column<string>(type: "nvarchar(max)", nullable: false),
                    PasswordHash = table.Column<string>(type: "nvarchar(max)", nullable: false),
                    CreatedAt = table.Column<DateTime>(type: "datetime2", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_Users", x => x.Id);
                });

            // Nullable first so existing scan rows can be backfilled before the FK is added.
            migrationBuilder.AddColumn<int>(
                name: "UserId",
                table: "ScanJobs",
                type: "int",
                nullable: true);

            // Old scans have no owner: give them one non-loginable placeholder account
            // so the required FK can be enforced without losing scan history.
            migrationBuilder.Sql("""
                DECLARE @legacyUserId int;
                IF EXISTS (SELECT 1 FROM [ScanJobs] WHERE [UserId] IS NULL)
                BEGIN
                    INSERT INTO [Users] ([Email], [NormalizedEmail], [DisplayName], [PasswordHash], [CreatedAt])
                    VALUES ('legacy@scanner.local', 'LEGACY@SCANNER.LOCAL', 'Legacy scans', 'LEGACY-ACCOUNT-NO-LOGIN', SYSUTCDATETIME());
                    SET @legacyUserId = SCOPE_IDENTITY();
                    UPDATE [ScanJobs] SET [UserId] = @legacyUserId WHERE [UserId] IS NULL;
                END
                """);

            migrationBuilder.AlterColumn<int>(
                name: "UserId",
                table: "ScanJobs",
                type: "int",
                nullable: false,
                oldClrType: typeof(int),
                oldType: "int",
                oldNullable: true);

            migrationBuilder.CreateIndex(
                name: "IX_ScanJobs_UserId",
                table: "ScanJobs",
                column: "UserId");

            migrationBuilder.CreateIndex(
                name: "IX_Users_NormalizedEmail",
                table: "Users",
                column: "NormalizedEmail",
                unique: true);

            migrationBuilder.AddForeignKey(
                name: "FK_ScanJobs_Users_UserId",
                table: "ScanJobs",
                column: "UserId",
                principalTable: "Users",
                principalColumn: "Id",
                onDelete: ReferentialAction.Cascade);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropForeignKey(
                name: "FK_ScanJobs_Users_UserId",
                table: "ScanJobs");

            migrationBuilder.DropTable(
                name: "Users");

            migrationBuilder.DropIndex(
                name: "IX_ScanJobs_UserId",
                table: "ScanJobs");

            migrationBuilder.DropColumn(
                name: "UserId",
                table: "ScanJobs");
        }
    }
}
