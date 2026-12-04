using System.Diagnostics;
using Healthcare.DTOs.Test;
using Healthcare.Service.Interfaces;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.Data.SqlClient;

namespace Healthcare.API.Controllers;

[ApiController]
[Route("api/[controller]")]
[AllowAnonymous]
public class TestMasterController : ControllerBase
{
    private readonly ITestMasterService _service;
    private readonly ILogger<TestMasterController> _logger;

    // Temporary user ID until authorization is implemented
    private const int DefaultUserId = 1;

    public TestMasterController(
        ITestMasterService service,
        ILogger<TestMasterController> logger)
    {
        _service = service;
        _logger = logger;
    }

    // =========================
    // GET: api/TestMaster/Departments
    // =========================

    [HttpGet("Departments")]
    public async Task<IActionResult> GetDepartments()
    {
        var sw = Stopwatch.StartNew();

        LogRequest();

        try
        {
            var result = (await _service
                .GetDepartmentsAsync()).ToList();

            LogResponse(sw, result.Count);

            return Ok(result);
        }
        catch (SqlException ex)
        {
            return HandleSqlException(ex, sw);
        }
    }

    // =========================
    // GET: api/TestMaster/Categories
    // =========================

    [HttpGet("Categories")]
    public async Task<IActionResult> GetCategories()
    {
        var sw = Stopwatch.StartNew();

        LogRequest();

        try
        {
            var result = (await _service
                .GetCategoriesAsync()).ToList();

            LogResponse(sw, result.Count);

            return Ok(result);
        }
        catch (SqlException ex)
        {
            return HandleSqlException(ex, sw);
        }
    }

    // =========================
    // GET: api/TestMaster/SampleTypes
    // =========================

    [HttpGet("SampleTypes")]
    public async Task<IActionResult> GetSampleTypes()
    {
        var sw = Stopwatch.StartNew();

        LogRequest();

        try
        {
            var result = (await _service
                .GetSampleTypesAsync()).ToList();

            LogResponse(sw, result.Count);

            return Ok(result);
        }
        catch (SqlException ex)
        {
            return HandleSqlException(ex, sw);
        }
    }

    // =========================
    // GET: api/TestMaster
    // =========================

    [HttpGet]
    public async Task<IActionResult> GetAll(
        [FromQuery] TestMasterFilter filter)
    {
        var sw = Stopwatch.StartNew();

        LogRequest();

        try
        {
            var result = (await _service
                .GetAllAsync(filter)).ToList();

            LogResponse(sw, result.Count);

            return Ok(result);
        }
        catch (SqlException ex)
        {
            return HandleSqlException(ex, sw);
        }
    }

    // =========================
    // GET: api/TestMaster/1
    // =========================

    [HttpGet("{testId:int}")]
    public async Task<IActionResult> GetById(int testId)
    {
        var sw = Stopwatch.StartNew();

        LogRequest();

        try
        {
            var result = await _service.GetByIdAsync(testId);

            if (result == null)
            {
                _logger.LogWarning(
                    "Test not found. TestId: {TestId}, TraceId: {TraceId}",
                    testId,
                    HttpContext.TraceIdentifier);

                return NotFound(new
                {
                    success = false,
                    message = "Test not found."
                });
            }

            LogResponse(sw, 1);

            return Ok(result);
        }
        catch (SqlException ex)
        {
            return HandleSqlException(ex, sw);
        }
    }

    // =========================
    // POST: api/TestMaster
    // =========================

    [HttpPost]
    public async Task<IActionResult> Create(
        [FromBody] TestMasterRequest request)
    {
        var sw = Stopwatch.StartNew();

        LogRequest();

        try
        {
            var result = await _service.CreateAsync(
                request, DefaultUserId);

            LogResponse(sw, 1);

            return CreatedAtAction(
                nameof(GetById),
                new
                {
                    testId = result.TestId
                },
                result);
        }
        catch (SqlException ex)
        {
            return HandleSqlException(ex, sw);
        }
    }

    // =========================
    // PUT: api/TestMaster/1
    // =========================

    [HttpPut("{testId:int}")]
    public async Task<IActionResult> Update(
        int testId,
        [FromBody] TestMasterRequest request)
    {
        var sw = Stopwatch.StartNew();

        LogRequest();

        try
        {
            var result = await _service.UpdateAsync(
                testId, request, DefaultUserId);

            LogResponse(sw, 1);

            return Ok(result);
        }
        catch (SqlException ex)
        {
            return HandleSqlException(ex, sw);
        }
    }

    // =========================
    // DELETE: api/TestMaster/1
    // =========================

    [HttpDelete("{testId:int}")]
    public async Task<IActionResult> Delete(int testId)
    {
        var sw = Stopwatch.StartNew();

        LogRequest();

        try
        {
            var result = await _service.DeleteAsync(
                testId, DefaultUserId);

            LogResponse(sw, 1);

            return Ok(result);
        }
        catch (SqlException ex)
        {
            return HandleSqlException(ex, sw);
        }
    }

    // =========================
    // Request Logging
    // =========================

    private void LogRequest()
    {
        _logger.LogInformation(
            "Request {Method} {Path}, TraceId: {TraceId}",
            Request.Method,
            Request.Path,
            HttpContext.TraceIdentifier);
    }

    // =========================
    // Response Logging
    // =========================

    private void LogResponse(Stopwatch sw, int count)
    {
        sw.Stop();

        _logger.LogInformation(
            "Response {Method} {Path}, Count: {Count}, " +
            "Elapsed: {ElapsedMs} ms, TraceId: {TraceId}",
            Request.Method,
            Request.Path,
            count,
            sw.ElapsedMilliseconds,
            HttpContext.TraceIdentifier);
    }

    // =========================
    // SQL Exception Handling
    // =========================

    private IActionResult HandleSqlException(
        SqlException ex,
        Stopwatch sw)
    {
        sw.Stop();

        _logger.LogError(
            ex,
            "SQL Error {ErrorNumber} in {Method} {Path}, " +
            "Elapsed: {ElapsedMs} ms, TraceId: {TraceId}",
            ex.Number,
            Request.Method,
            Request.Path,
            sw.ElapsedMilliseconds,
            HttpContext.TraceIdentifier);

        // Record not found
        if (ex.Number == 50009)
        {
            return NotFound(new
            {
                success = false,
                message = ex.Message
            });
        }

        // Duplicate test name or code
        if (ex.Number == 50002 ||
            ex.Number == 50003)
        {
            return Conflict(new
            {
                success = false,
                message = ex.Message
            });
        }

        // SQL unique constraint violation
        if (ex.Number == 2601 ||
            ex.Number == 2627)
        {
            return Conflict(new
            {
                success = false,
                message = "Test name or test code already exists."
            });
        }

        // Stored procedure validation errors
        if (ex.Number >= 50001 &&
            ex.Number <= 50008)
        {
            return BadRequest(new
            {
                success = false,
                message = ex.Message
            });
        }

        // Foreign key or check constraint violation
        if (ex.Number == 547)
        {
            return BadRequest(new
            {
                success = false,
                message = "Invalid master selection or test details."
            });
        }

        // Other database errors
        return StatusCode(
            StatusCodes.Status500InternalServerError,
            new
            {
                success = false,
                message = "An error occurred while processing the request.",
                traceId = HttpContext.TraceIdentifier
            });
    }
}