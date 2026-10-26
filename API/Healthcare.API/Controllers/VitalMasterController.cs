using System.Diagnostics;
using Healthcare.DTOs.VitalMaster;
using Healthcare.Service.Interfaces;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.Data.SqlClient;

namespace Healthcare.API.Controllers;

[ApiController, Route("api/[controller]")]
public class VitalMasterController : ControllerBase
{
    private readonly IVitalMasterService _service;
    private readonly ILogger<VitalMasterController> _logger;

    public VitalMasterController(IVitalMasterService service, ILogger<VitalMasterController> logger)
    {
        _service = service;
        _logger = logger;
    }

    // GET /api/vitalmaster?activeOnly=true
    [HttpGet]
    public async Task<IActionResult> GetAll([FromQuery] bool activeOnly = true)
    {
        var sw = Stopwatch.StartNew();
        _logger.LogInformation(
            "API Request: GET /api/vitalmaster?activeOnly={ActiveOnly} — TraceId={TraceId}", activeOnly, HttpContext.TraceIdentifier);
        try
        {
            var result = await _service.GetAllAsync(activeOnly);
            _logger.LogInformation(
                "API Response: GET /api/vitalmaster — 200 OK, Count={Count}, ElapsedMs={ElapsedMs}, TraceId={TraceId}",
                result.Count(), sw.ElapsedMilliseconds, HttpContext.TraceIdentifier);
            return Ok(result);
        }
        catch (SqlException ex)
        {
            _logger.LogError(ex,
                "API Error: GET /api/vitalmaster — database error, ElapsedMs={ElapsedMs}, TraceId={TraceId}",
                sw.ElapsedMilliseconds, HttpContext.TraceIdentifier);
            return StatusCode(500, new { success = false, message = "A database error occurred while retrieving the vital signs." });
        }
    }

    // POST /api/vitalmaster
    [HttpPost]
    //[Authorize(Roles = "Admin")]
    public async Task<IActionResult> Create(SaveVitalMasterDto request)
    {
        var sw = Stopwatch.StartNew();
        _logger.LogInformation(
            "API Request: POST /api/vitalmaster — VitalCode={VitalCode}, VitalName={VitalName}, TraceId={TraceId}",
            request.VitalCode, request.VitalName, HttpContext.TraceIdentifier);
        try
        {
            var created = await _service.CreateAsync(request);
            _logger.LogInformation(
                "API Response: POST /api/vitalmaster — 201 Created, VitalMasterId={VitalMasterId}, ElapsedMs={ElapsedMs}, TraceId={TraceId}",
                created.VitalMasterId, sw.ElapsedMilliseconds, HttpContext.TraceIdentifier);
            return StatusCode(201, created);
        }
        catch (SqlException ex) when (ex.Number is >= 50000 and < 51000)
        {
            // business rule from sp_VitalMaster_Create: duplicate code, minimum greater than maximum
            _logger.LogWarning(
                "API Error: POST /api/vitalmaster — 409 Conflict, Reason={Reason}, ElapsedMs={ElapsedMs}, TraceId={TraceId}",
                ex.Message, sw.ElapsedMilliseconds, HttpContext.TraceIdentifier);
            return Conflict(new { success = false, message = ex.Message });
        }
        catch (SqlException ex)
        {
            _logger.LogError(ex,
                "API Error: POST /api/vitalmaster — database error while creating vital sign. VitalCode={VitalCode}, ElapsedMs={ElapsedMs}, TraceId={TraceId}",
                request.VitalCode, sw.ElapsedMilliseconds, HttpContext.TraceIdentifier);
            return StatusCode(500, new { success = false, message = "A database error occurred while creating the vital sign." });
        }
    }

    // PUT /api/vitalmaster/{id}
    [HttpPut("{id:int}")]
    //[Authorize(Roles = "Admin")]
    public async Task<IActionResult> Update(int id, SaveVitalMasterDto request)
    {
        var sw = Stopwatch.StartNew();
        _logger.LogInformation(
            "API Request: PUT /api/vitalmaster/{VitalMasterId} — TraceId={TraceId}", id, HttpContext.TraceIdentifier);
        try
        {
            var success = await _service.UpdateAsync(id, request);
            if (!success)
            {
                _logger.LogWarning(
                    "API Error: PUT /api/vitalmaster/{VitalMasterId} — 404 Not Found, ElapsedMs={ElapsedMs}, TraceId={TraceId}",
                    id, sw.ElapsedMilliseconds, HttpContext.TraceIdentifier);
                return NotFound(new { success = false, message = $"Vital sign {id} was not found." });
            }

            _logger.LogInformation(
                "API Response: PUT /api/vitalmaster/{VitalMasterId} — 204 No Content, ElapsedMs={ElapsedMs}, TraceId={TraceId}",
                id, sw.ElapsedMilliseconds, HttpContext.TraceIdentifier);
            return NoContent();
        }
        catch (SqlException ex) when (ex.Number is >= 50000 and < 51000)
        {
            _logger.LogWarning(
                "API Error: PUT /api/vitalmaster/{VitalMasterId} — 409 Conflict, Reason={Reason}, ElapsedMs={ElapsedMs}, TraceId={TraceId}",
                id, ex.Message, sw.ElapsedMilliseconds, HttpContext.TraceIdentifier);
            return Conflict(new { success = false, message = ex.Message });
        }
        catch (SqlException ex)
        {
            _logger.LogError(ex,
                "API Error: PUT /api/vitalmaster/{VitalMasterId} — database error, ElapsedMs={ElapsedMs}, TraceId={TraceId}",
                id, sw.ElapsedMilliseconds, HttpContext.TraceIdentifier);
            return StatusCode(500, new { success = false, message = "A database error occurred while updating the vital sign." });
        }
    }

    // DELETE /api/vitalmaster/{id}
    [HttpDelete("{id:int}")]
    //[Authorize(Roles = "Admin")]
    public async Task<IActionResult> Delete(int id)
    {
        var sw = Stopwatch.StartNew();
        _logger.LogInformation(
            "API Request: DELETE /api/vitalmaster/{VitalMasterId} — TraceId={TraceId}", id, HttpContext.TraceIdentifier);
        try
        {
            var success = await _service.DeleteAsync(id);
            if (!success)
            {
                _logger.LogWarning(
                    "API Error: DELETE /api/vitalmaster/{VitalMasterId} — 404 Not Found, ElapsedMs={ElapsedMs}, TraceId={TraceId}",
                    id, sw.ElapsedMilliseconds, HttpContext.TraceIdentifier);
                return NotFound(new { success = false, message = $"Vital sign {id} was not found." });
            }

            _logger.LogInformation(
                "API Response: DELETE /api/vitalmaster/{VitalMasterId} — 204 No Content, ElapsedMs={ElapsedMs}, TraceId={TraceId}",
                id, sw.ElapsedMilliseconds, HttpContext.TraceIdentifier);
            return NoContent();
        }
        catch (SqlException ex) when (ex.Number is >= 50000 and < 51000)
        {
            // for example: the vital sign is already used in patient records
            _logger.LogWarning(
                "API Error: DELETE /api/vitalmaster/{VitalMasterId} — 409 Conflict, Reason={Reason}, ElapsedMs={ElapsedMs}, TraceId={TraceId}",
                id, ex.Message, sw.ElapsedMilliseconds, HttpContext.TraceIdentifier);
            return Conflict(new { success = false, message = ex.Message });
        }
        catch (SqlException ex)
        {
            _logger.LogError(ex,
                "API Error: DELETE /api/vitalmaster/{VitalMasterId} — database error, ElapsedMs={ElapsedMs}, TraceId={TraceId}",
                id, sw.ElapsedMilliseconds, HttpContext.TraceIdentifier);
            return StatusCode(500, new { success = false, message = "A database error occurred while deleting the vital sign." });
        }
    }
}