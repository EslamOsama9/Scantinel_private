using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace GradProject.ScannerApi.Persistence.Migrations
{
    /// <inheritdoc />
    public partial class AddFindingTriage : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<string>(
                name: "Fingerprint",
                table: "Findings",
                type: "nvarchar(64)",
                maxLength: 64,
                nullable: false,
                defaultValue: "");

            migrationBuilder.AddColumn<string>(
                name: "Note",
                table: "Findings",
                type: "nvarchar(2000)",
                maxLength: 2000,
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "Status",
                table: "Findings",
                type: "nvarchar(20)",
                maxLength: 20,
                nullable: false,
                // Existing findings start untriaged.
                defaultValue: "Open");

            migrationBuilder.AddColumn<DateTime>(
                name: "StatusUpdatedAt",
                table: "Findings",
                type: "datetime2",
                nullable: true);

            migrationBuilder.CreateIndex(
                name: "IX_Findings_Fingerprint",
                table: "Findings",
                column: "Fingerprint");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropIndex(
                name: "IX_Findings_Fingerprint",
                table: "Findings");

            migrationBuilder.DropColumn(
                name: "Fingerprint",
                table: "Findings");

            migrationBuilder.DropColumn(
                name: "Note",
                table: "Findings");

            migrationBuilder.DropColumn(
                name: "Status",
                table: "Findings");

            migrationBuilder.DropColumn(
                name: "StatusUpdatedAt",
                table: "Findings");
        }
    }
}
