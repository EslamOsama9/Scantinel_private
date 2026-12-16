using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace GradProject.ScannerApi.Persistence.Migrations
{
    /// <inheritdoc />
    public partial class AddTargets : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<int>(
                name: "TargetId",
                table: "ScanJobs",
                type: "int",
                nullable: true);

            migrationBuilder.CreateTable(
                name: "Targets",
                columns: table => new
                {
                    Id = table.Column<int>(type: "int", nullable: false)
                        .Annotation("SqlServer:Identity", "1, 1"),
                    UserId = table.Column<int>(type: "int", nullable: false),
                    Host = table.Column<string>(type: "nvarchar(253)", maxLength: 253, nullable: false),
                    Url = table.Column<string>(type: "nvarchar(2048)", maxLength: 2048, nullable: false),
                    VerificationToken = table.Column<string>(type: "nvarchar(100)", maxLength: 100, nullable: false),
                    VerifiedAt = table.Column<DateTime>(type: "datetime2", nullable: true),
                    VerifiedVia = table.Column<string>(type: "nvarchar(10)", maxLength: 10, nullable: true),
                    LastCheckedAt = table.Column<DateTime>(type: "datetime2", nullable: true),
                    LastCheckError = table.Column<string>(type: "nvarchar(500)", maxLength: 500, nullable: true),
                    CreatedAt = table.Column<DateTime>(type: "datetime2", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_Targets", x => x.Id);
                    table.ForeignKey(
                        name: "FK_Targets_Users_UserId",
                        column: x => x.UserId,
                        principalTable: "Users",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateIndex(
                name: "IX_ScanJobs_TargetId",
                table: "ScanJobs",
                column: "TargetId");

            migrationBuilder.CreateIndex(
                name: "IX_Targets_UserId_Host",
                table: "Targets",
                columns: new[] { "UserId", "Host" },
                unique: true);

            migrationBuilder.AddForeignKey(
                name: "FK_ScanJobs_Targets_TargetId",
                table: "ScanJobs",
                column: "TargetId",
                principalTable: "Targets",
                principalColumn: "Id");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropForeignKey(
                name: "FK_ScanJobs_Targets_TargetId",
                table: "ScanJobs");

            migrationBuilder.DropTable(
                name: "Targets");

            migrationBuilder.DropIndex(
                name: "IX_ScanJobs_TargetId",
                table: "ScanJobs");

            migrationBuilder.DropColumn(
                name: "TargetId",
                table: "ScanJobs");
        }
    }
}
