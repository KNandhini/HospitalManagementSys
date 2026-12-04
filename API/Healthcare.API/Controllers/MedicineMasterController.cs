using System.Diagnostics;
using Healthcare.DTOs.Medicine;
using Healthcare.Service.Interfaces;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.Data.SqlClient;

namespace Healthcare.API.Controllers;

[ApiController]
[Route("api/[controller]")]
[AllowAnonymous]
public class MedicineMasterController : ControllerBase
{
    private readonly IMedicineMasterService _service;
    private readonly ILogger<MedicineMasterController> _logger;
    private const int DefaultUserId = 1;

    public MedicineMasterController(IMedicineMasterService service, ILogger<MedicineMasterController> logger)
    {
        _service = service;
        _logger = logger;
    }

    /*
    |--------------------------------------------------------------------------
    | GetCategories
    |--------------------------------------------------------------------------
    */
    [HttpGet("Categories")]
    public async Task<IActionResult> GetCategories()
    {
        var stopwatch = Stopwatch.StartNew();

        try
        {
            var result = await _service.GetCategoriesAsync();
            return Ok(result);
        }
        catch (SqlException ex)
        {
            return HandleSqlException(ex);
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Error in GetCategories");
            return StatusCode(500, new { message = "Unable to complete medicine request." });
        }
        finally
        {
            _logger.LogInformation("GetCategories completed in {Elapsed} ms", stopwatch.ElapsedMilliseconds);
        }
    }

    /*
    |--------------------------------------------------------------------------
    | GetTypes
    |--------------------------------------------------------------------------
    */
    [HttpGet("Types")]
    public async Task<IActionResult> GetTypes()
    {
        var stopwatch = Stopwatch.StartNew();

        try
        {
            var result = await _service.GetTypesAsync();
            return Ok(result);
        }
        catch (SqlException ex)
        {
            return HandleSqlException(ex);
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Error in GetTypes");
            return StatusCode(500, new { message = "Unable to complete medicine request." });
        }
        finally
        {
            _logger.LogInformation("GetTypes completed in {Elapsed} ms", stopwatch.ElapsedMilliseconds);
        }
    }

    /*
    |--------------------------------------------------------------------------
    | GetUnits
    |--------------------------------------------------------------------------
    */
    [HttpGet("Units")]
    public async Task<IActionResult> GetUnits()
    {
        var stopwatch = Stopwatch.StartNew();

        try
        {
            var result = await _service.GetUnitsAsync();
            return Ok(result);
        }
        catch (SqlException ex)
        {
            return HandleSqlException(ex);
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Error in GetUnits");
            return StatusCode(500, new { message = "Unable to complete medicine request." });
        }
        finally
        {
            _logger.LogInformation("GetUnits completed in {Elapsed} ms", stopwatch.ElapsedMilliseconds);
        }
    }

    /*
    |--------------------------------------------------------------------------
    | GetAll
    |--------------------------------------------------------------------------
    */
    [HttpGet]
    public async Task<IActionResult> GetAll([FromQuery] MedicineMasterFilter filter)
    {
        var stopwatch = Stopwatch.StartNew();

        try
        {
            var result = await _service.GetAllAsync(filter);
            return Ok(result);
        }
        catch (SqlException ex)
        {
            return HandleSqlException(ex);
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Error in GetAll");
            return StatusCode(500, new { message = "Unable to complete medicine request." });
        }
        finally
        {
            _logger.LogInformation("GetAll completed in {Elapsed} ms", stopwatch.ElapsedMilliseconds);
        }
    }

    /*
    |--------------------------------------------------------------------------
    | GetById
    |--------------------------------------------------------------------------
    */
    [HttpGet("{medicineId:int}")]
    public async Task<IActionResult> GetById(int medicineId)
    {
        var stopwatch = Stopwatch.StartNew();

        try
        {
            if (medicineId <= 0)
                return BadRequest(new { message = "Invalid medicine id." });

            var result = await _service.GetByIdAsync(medicineId);
            if (result == null)
                return NotFound(new { message = "Medicine not found." });
            return Ok(result);
        }
        catch (SqlException ex)
        {
            return HandleSqlException(ex);
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Error in GetById");
            return StatusCode(500, new { message = "Unable to complete medicine request." });
        }
        finally
        {
            _logger.LogInformation("GetById completed in {Elapsed} ms", stopwatch.ElapsedMilliseconds);
        }
    }

    /*
    |--------------------------------------------------------------------------
    | Create
    |--------------------------------------------------------------------------
    */
    [HttpPost]
    public async Task<IActionResult> Create([FromBody] MedicineMasterRequest request)
    {
        var stopwatch = Stopwatch.StartNew();

        try
        {
            var result = await _service.CreateAsync(request, DefaultUserId);
            return CreatedAtAction(nameof(GetById), new { medicineId = result.MedicineId }, result);
        }
        catch (SqlException ex)
        {
            return HandleSqlException(ex);
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Error in Create");
            return StatusCode(500, new { message = "Unable to complete medicine request." });
        }
        finally
        {
            _logger.LogInformation("Create completed in {Elapsed} ms", stopwatch.ElapsedMilliseconds);
        }
    }

    /*
    |--------------------------------------------------------------------------
    | Update
    |--------------------------------------------------------------------------
    */
    [HttpPut("{medicineId:int}")]
    public async Task<IActionResult> Update(int medicineId, [FromBody] MedicineMasterRequest request)
    {
        var stopwatch = Stopwatch.StartNew();

        try
        {
            if (medicineId <= 0)
                return BadRequest(new { message = "Invalid medicine id." });

            var result = await _service.UpdateAsync(medicineId, request, DefaultUserId);
            return Ok(result);
        }
        catch (SqlException ex)
        {
            return HandleSqlException(ex);
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Error in Update");
            return StatusCode(500, new { message = "Unable to complete medicine request." });
        }
        finally
        {
            _logger.LogInformation("Update completed in {Elapsed} ms", stopwatch.ElapsedMilliseconds);
        }
    }

    /*
    |--------------------------------------------------------------------------
    | Delete
    |--------------------------------------------------------------------------
    */
    [HttpDelete("{medicineId:int}")]
    public async Task<IActionResult> Delete(int medicineId)
    {
        var stopwatch = Stopwatch.StartNew();

        try
        {
            if (medicineId <= 0)
                return BadRequest(new { message = "Invalid medicine id." });

            var result = await _service.DeleteAsync(medicineId, DefaultUserId);
            return Ok(result);
        }
        catch (SqlException ex)
        {
            return HandleSqlException(ex);
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Error in Delete");
            return StatusCode(500, new { message = "Unable to complete medicine request." });
        }
        finally
        {
            _logger.LogInformation("Delete completed in {Elapsed} ms", stopwatch.ElapsedMilliseconds);
        }
    }

    private IActionResult HandleSqlException(SqlException ex)
    {
        if (ex.Number == 50111)
            return NotFound(new { message = ex.Message });
        if (ex.Number == 50102)
            return Conflict(new { message = ex.Message });
        if (ex.Number >= 50101 && ex.Number <= 50113)
            return BadRequest(new { message = ex.Message });

        _logger.LogError(ex, "Medicine Master SQL error: {ErrorNumber}", ex.Number);
        return StatusCode(500, new { message = "A database error occurred." });
    }
}
