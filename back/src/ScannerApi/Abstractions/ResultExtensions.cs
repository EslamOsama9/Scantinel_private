using Microsoft.AspNetCore.Mvc;

namespace GradProject.ScannerApi.Abstractions;

public static class ResultExtensions
{
    /// <summary>Converts a failed result to a ProblemDetails response with <c>errors: [code, description]</c>.</summary>
    public static ObjectResult ToProblem(this Result result)
    {
        if (result.IsSuccess)
        {
            throw new InvalidOperationException("A successful result cannot be converted to a problem.");
        }

        var statusCode = result.Error.StatusCode ?? StatusCodes.Status500InternalServerError;
        var problem = TypedResults.Problem(
            statusCode: statusCode,
            extensions: new Dictionary<string, object?>
            {
                ["errors"] = new[] { result.Error.Code, result.Error.Description }
            });

        return new ObjectResult(problem.ProblemDetails) { StatusCode = statusCode };
    }
}
