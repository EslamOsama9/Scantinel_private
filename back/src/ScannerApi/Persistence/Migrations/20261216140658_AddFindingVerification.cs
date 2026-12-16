using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace GradProject.ScannerApi.Persistence.Migrations
{
    /// <inheritdoc />
    public partial class AddFindingVerification : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<string>(
                name: "Verification",
                table: "Findings",
                type: "nvarchar(30)",
                maxLength: 30,
                nullable: false,
                // Findings from earlier scans were never re-tested.
                defaultValue: "NotChecked");

            migrationBuilder.AddColumn<string>(
                name: "VerificationDetail",
                table: "Findings",
                type: "nvarchar(1000)",
                maxLength: 1000,
                nullable: true);

            migrationBuilder.AddColumn<DateTime>(
                name: "VerifiedAt",
                table: "Findings",
                type: "datetime2",
                nullable: true);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropColumn(
                name: "Verification",
                table: "Findings");

            migrationBuilder.DropColumn(
                name: "VerificationDetail",
                table: "Findings");

            migrationBuilder.DropColumn(
                name: "VerifiedAt",
                table: "Findings");
        }
    }
}
