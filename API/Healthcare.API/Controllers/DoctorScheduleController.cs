using System.Diagnostics;
using Healthcare.DTOs.DoctorSchedule;
using Healthcare.Service.Interfaces;
using Microsoft.AspNetCore.Mvc;
using Microsoft.Data.SqlClient;

namespace Healthcare.API.Controllers;

[ApiController, Route("api/[controller]")]
public class DoctorScheduleController : ControllerBase
{
    private readonly IDoctorScheduleService _service;
    private readonly ILogger<DoctorScheduleController> _logger;

    public DoctorScheduleController(IDoctorScheduleService service, ILogger<DoctorScheduleController> logger)
    {
        _service = service;
        _logger = logger;
    }

    // ==================================================================
    // Weekly template (Assign Schedule popup)
    // ==================================================================

    [HttpGet("doctor/{doctorId:int}/configuration")]
    public async Task<IActionResult> GetConfiguration(int doctorId)
    {
        var sw = Stopwatch.StartNew();
        _logger.LogInformation(
            "API Request: GET /api/doctorschedule/doctor/{DoctorId}/configuration — TraceId={TraceId}",
            doctorId, HttpContext.TraceIdentifier);
        try
        {
            var result = await _service.GetConfigurationAsync(doctorId);
            _logger.LogInformation(
                "API Response: GET /api/doctorschedule/doctor/{DoctorId}/configuration — 200 OK, Count={Count}, ElapsedMs={ElapsedMs}, TraceId={TraceId}",
                doctorId, result.Count(), sw.ElapsedMilliseconds, HttpContext.TraceIdentifier);
            return Ok(result);
        }
        catch (SqlException ex)
        {
            _logger.LogError(ex,
                "API Error: GET /api/doctorschedule/doctor/{DoctorId}/configuration — database error, ElapsedMs={ElapsedMs}, TraceId={TraceId}",
                doctorId, sw.ElapsedMilliseconds, HttpContext.TraceIdentifier);
            return StatusCode(500, new { success = false, message = "A database error occurred while retrieving the configuration." });
        }
    }

    [HttpPut("doctor/{doctorId:int}/configuration")]
    // [Authorize(Roles = "Admin,Doctor")]
    public async Task<IActionResult> SaveConfiguration(int doctorId, SaveDoctorConfigurationDto request)
    {
         var sw = Stopwatch.StartNew();
        _logger.LogInformation(
            "API Request: PUT /api/doctorschedule/doctor/{DoctorId}/configuration — Sessions={Count}, TraceId={TraceId}",
            doctorId, request.Sessions.Count, HttpContext.TraceIdentifier);
        try
        {
            var saved = await _service.SaveConfigurationAsync(doctorId, request);
            _logger.LogInformation(
                "API Response: PUT /api/doctorschedule/doctor/{DoctorId}/configuration — 200 OK, ElapsedMs={ElapsedMs}, TraceId={TraceId}",
                doctorId, sw.ElapsedMilliseconds, HttpContext.TraceIdentifier);
            return Ok(saved);
        }
        catch (SqlException ex) when (ex.Number >= 50000)
        {
            _logger.LogWarning(ex,
                "API Error: PUT /api/doctorschedule/doctor/{DoctorId}/configuration — 400 Bad Request, ElapsedMs={ElapsedMs}, TraceId={TraceId}",
                doctorId, sw.ElapsedMilliseconds, HttpContext.TraceIdentifier);
            return BadRequest(new { success = false, message = ex.Message });
        }
        catch (SqlException ex)
        {
            _logger.LogError(ex,
                "API Error: PUT /api/doctorschedule/doctor/{DoctorId}/configuration — database error, ElapsedMs={ElapsedMs}, TraceId={TraceId}",
                doctorId, sw.ElapsedMilliseconds, HttpContext.TraceIdentifier);
            return StatusCode(500, new { success = false, message = "A database error occurred while saving the configuration." });
        }
    }

    [HttpDelete("doctor/{doctorId:int}/configuration")]
    // [Authorize(Roles = "Admin")]
    public async Task<IActionResult> DeactivateConfiguration(int doctorId)
    {
        var sw = Stopwatch.StartNew();
        _logger.LogInformation(
            "API Request: DELETE /api/doctorschedule/doctor/{DoctorId}/configuration — TraceId={TraceId}",
            doctorId, HttpContext.TraceIdentifier);
        try
        {
            await _service.DeactivateConfigurationAsync(doctorId);
            _logger.LogInformation(
                "API Response: DELETE /api/doctorschedule/doctor/{DoctorId}/configuration — 204 No Content, ElapsedMs={ElapsedMs}, TraceId={TraceId}",
                doctorId, sw.ElapsedMilliseconds, HttpContext.TraceIdentifier);
            return NoContent();
        }
        catch (SqlException ex)
        {
            _logger.LogError(ex,
                "API Error: DELETE /api/doctorschedule/doctor/{DoctorId}/configuration — database error, ElapsedMs={ElapsedMs}, TraceId={TraceId}",
                doctorId, sw.ElapsedMilliseconds, HttpContext.TraceIdentifier);
            return StatusCode(500, new { success = false, message = "A database error occurred while deactivating the configuration." });
        }
    }

    // ==================================================================
    // Grid and booking screen
    // ==================================================================

    [HttpGet("doctor/{doctorId:int}")]
    public async Task<IActionResult> GetSchedule(int doctorId, [FromQuery] DateTime? dateFrom, [FromQuery] DateTime? dateTo)
    {
        var sw = Stopwatch.StartNew();
        _logger.LogInformation(
            "API Request: GET /api/doctorschedule/doctor/{DoctorId}?dateFrom={DateFrom}&dateTo={DateTo} — TraceId={TraceId}",
            doctorId, dateFrom, dateTo, HttpContext.TraceIdentifier);

        if (dateFrom is null || dateTo is null)
            return BadRequest(new { success = false, message = "dateFrom and dateTo are required." });

        try
        {
            var result = await _service.GetScheduleAsync(doctorId, dateFrom.Value, dateTo.Value);
            _logger.LogInformation(
                "API Response: GET /api/doctorschedule/doctor/{DoctorId} — 200 OK, Count={Count}, ElapsedMs={ElapsedMs}, TraceId={TraceId}",
                doctorId, result.Count(), sw.ElapsedMilliseconds, HttpContext.TraceIdentifier);
            return Ok(result);
        }
        catch (SqlException ex) when (ex.Number >= 50000)
        {
            _logger.LogWarning(ex,
                "API Error: GET /api/doctorschedule/doctor/{DoctorId} — 400 Bad Request, ElapsedMs={ElapsedMs}, TraceId={TraceId}",
                doctorId, sw.ElapsedMilliseconds, HttpContext.TraceIdentifier);
            return BadRequest(new { success = false, message = ex.Message });
        }
        catch (SqlException ex)
        {
            _logger.LogError(ex,
                "API Error: GET /api/doctorschedule/doctor/{DoctorId} — database error, ElapsedMs={ElapsedMs}, TraceId={TraceId}",
                doctorId, sw.ElapsedMilliseconds, HttpContext.TraceIdentifier);
            return StatusCode(500, new { success = false, message = "A database error occurred while retrieving the schedule." });
        }
    }

    [HttpGet("doctor/{doctorId:int}/slots")]
    public async Task<IActionResult> GetAvailableSlots(int doctorId, [FromQuery] DateTime? date)
    {
        var sw = Stopwatch.StartNew();
        _logger.LogInformation(
            "API Request: GET /api/doctorschedule/doctor/{DoctorId}/slots?date={Date} — TraceId={TraceId}",
            doctorId, date, HttpContext.TraceIdentifier);

        if (date is null)
            return BadRequest(new { success = false, message = "date is required." });

        try
        {
            var result = await _service.GetAvailableSlotsAsync(doctorId, date.Value);
            _logger.LogInformation(
                "API Response: GET /api/doctorschedule/doctor/{DoctorId}/slots — 200 OK, Count={Count}, ElapsedMs={ElapsedMs}, TraceId={TraceId}",
                doctorId, result.Count(), sw.ElapsedMilliseconds, HttpContext.TraceIdentifier);
            return Ok(result);
        }
        catch (SqlException ex)
        {
            _logger.LogError(ex,
                "API Error: GET /api/doctorschedule/doctor/{DoctorId}/slots — database error, ElapsedMs={ElapsedMs}, TraceId={TraceId}",
                doctorId, sw.ElapsedMilliseconds, HttpContext.TraceIdentifier);
            return StatusCode(500, new { success = false, message = "A database error occurred while retrieving available slots." });
        }
    }

    // ==================================================================
    // Update Schedule popup and Block Calendar (changes tied to a date)
    // ==================================================================

    [HttpGet("doctor/{doctorId:int}/changes")]
    public async Task<IActionResult> GetChanges(int doctorId, [FromQuery] DateTime? dateFrom, [FromQuery] DateTime? dateTo)
    {
        var sw = Stopwatch.StartNew();
        _logger.LogInformation(
            "API Request: GET /api/doctorschedule/doctor/{DoctorId}/changes?dateFrom={DateFrom}&dateTo={DateTo} — TraceId={TraceId}",
            doctorId, dateFrom, dateTo, HttpContext.TraceIdentifier);
        try
        {
            var result = await _service.GetChangesAsync(doctorId, dateFrom, dateTo);
            _logger.LogInformation(
                "API Response: GET /api/doctorschedule/doctor/{DoctorId}/changes — 200 OK, Count={Count}, ElapsedMs={ElapsedMs}, TraceId={TraceId}",
                doctorId, result.Count(), sw.ElapsedMilliseconds, HttpContext.TraceIdentifier);
            return Ok(result);
        }
        catch (SqlException ex)
        {
            _logger.LogError(ex,
                "API Error: GET /api/doctorschedule/doctor/{DoctorId}/changes — database error, ElapsedMs={ElapsedMs}, TraceId={TraceId}",
                doctorId, sw.ElapsedMilliseconds, HttpContext.TraceIdentifier);
            return StatusCode(500, new { success = false, message = "A database error occurred while retrieving schedule changes." });
        }
    }

    [HttpPost("doctor/{doctorId:int}/update")]
    // [Authorize(Roles = "Admin,Doctor")]
    public async Task<IActionResult> UpdateSchedule(int doctorId, UpdateDoctorScheduleDto request)
    {
        var sw = Stopwatch.StartNew();
        _logger.LogInformation(
            "API Request: POST /api/doctorschedule/doctor/{DoctorId}/update — Date={Date}, EntryType={EntryType}, TraceId={TraceId}",
            doctorId, request.ScheduleDate, request.EntryType, HttpContext.TraceIdentifier);
        try
        {
            var added = await _service.UpdateScheduleAsync(doctorId, request);
            _logger.LogInformation(
                "API Response: POST /api/doctorschedule/doctor/{DoctorId}/update — 201 Created, SessionsAdded={Added}, ElapsedMs={ElapsedMs}, TraceId={TraceId}",
                doctorId, added, sw.ElapsedMilliseconds, HttpContext.TraceIdentifier);
            return CreatedAtAction(nameof(GetChanges),
                new { doctorId, dateFrom = request.ScheduleDate, dateTo = request.ScheduleDate },
                new { success = true, sessionsAdded = added });
        }
        catch (SqlException ex) when (ex.Number >= 50000)
        {
            _logger.LogWarning(ex,
                "API Error: POST /api/doctorschedule/doctor/{DoctorId}/update — 400 Bad Request, ElapsedMs={ElapsedMs}, TraceId={TraceId}",
                doctorId, sw.ElapsedMilliseconds, HttpContext.TraceIdentifier);
            return BadRequest(new { success = false, message = ex.Message });
        }
        catch (SqlException ex)
        {
            _logger.LogError(ex,
                "API Error: POST /api/doctorschedule/doctor/{DoctorId}/update — database error, ElapsedMs={ElapsedMs}, TraceId={TraceId}",
                doctorId, sw.ElapsedMilliseconds, HttpContext.TraceIdentifier);
            return StatusCode(500, new { success = false, message = "A database error occurred while updating the schedule." });
        }
    }

    [HttpPost("doctor/{doctorId:int}/block")]
    // [Authorize(Roles = "Admin,Doctor")]
    public async Task<IActionResult> CreateBlock(int doctorId, CreateDoctorBlockDto request)
    {
        var sw = Stopwatch.StartNew();
        _logger.LogInformation(
            "API Request: POST /api/doctorschedule/doctor/{DoctorId}/block — BlockType={BlockType}, DateFrom={DateFrom}, DateTo={DateTo}, TraceId={TraceId}",
            doctorId, request.BlockType, request.DateFrom, request.DateTo, HttpContext.TraceIdentifier);
        try
        {
            var created = await _service.CreateBlockAsync(doctorId, request);
            _logger.LogInformation(
                "API Response: POST /api/doctorschedule/doctor/{DoctorId}/block — 201 Created, ScheduleId={ScheduleId}, AffectedAppointments={Affected}, ElapsedMs={ElapsedMs}, TraceId={TraceId}",
                doctorId, created.ScheduleId, created.AffectedAppointments, sw.ElapsedMilliseconds, HttpContext.TraceIdentifier);
            return CreatedAtAction(nameof(GetChanges),
                new { doctorId, dateFrom = request.DateFrom, dateTo = request.DateTo },
                created);
        }
        catch (SqlException ex) when (ex.Number >= 50000)
        {
            _logger.LogWarning(ex,
                "API Error: POST /api/doctorschedule/doctor/{DoctorId}/block — 400 Bad Request, ElapsedMs={ElapsedMs}, TraceId={TraceId}",
                doctorId, sw.ElapsedMilliseconds, HttpContext.TraceIdentifier);
            return BadRequest(new { success = false, message = ex.Message });
        }
        catch (SqlException ex)
        {
            _logger.LogError(ex,
                "API Error: POST /api/doctorschedule/doctor/{DoctorId}/block — database error, ElapsedMs={ElapsedMs}, TraceId={TraceId}",
                doctorId, sw.ElapsedMilliseconds, HttpContext.TraceIdentifier);
            return StatusCode(500, new { success = false, message = "A database error occurred while creating the block." });
        }
    }

    [HttpDelete("change/{scheduleId:int}")]
    // [Authorize(Roles = "Admin,Doctor")]
    public async Task<IActionResult> CancelChange(int scheduleId)
    {
        var sw = Stopwatch.StartNew();
        _logger.LogInformation(
            "API Request: DELETE /api/doctorschedule/change/{ScheduleId} — TraceId={TraceId}", scheduleId, HttpContext.TraceIdentifier);

        try
        {
            var success = await _service.CancelChangeAsync(scheduleId);
            if (!success)
            {
                _logger.LogWarning(
                    "API Error: DELETE /api/doctorschedule/change/{ScheduleId} — 404 Not Found, ElapsedMs={ElapsedMs}, TraceId={TraceId}",
                    scheduleId, sw.ElapsedMilliseconds, HttpContext.TraceIdentifier);
                return NotFound(new { success = false, message = $"No active change {scheduleId} was found." });
            }

            _logger.LogInformation(
                "API Response: DELETE /api/doctorschedule/change/{ScheduleId} — 204 No Content, ElapsedMs={ElapsedMs}, TraceId={TraceId}",
                scheduleId, sw.ElapsedMilliseconds, HttpContext.TraceIdentifier);
            return NoContent();
        }
        catch (SqlException ex)
        {
            _logger.LogError(ex,
                "API Error: DELETE /api/doctorschedule/change/{ScheduleId} — database error, ElapsedMs={ElapsedMs}, TraceId={TraceId}",
                scheduleId, sw.ElapsedMilliseconds, HttpContext.TraceIdentifier);
            return StatusCode(500, new { success = false, message = "A database error occurred while cancelling the change." });
        }
    }
}