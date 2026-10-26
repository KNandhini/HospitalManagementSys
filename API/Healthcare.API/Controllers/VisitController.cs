using System.Diagnostics;
using Healthcare.DTOs.Visit;
using Healthcare.Service.Interfaces;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.Data.SqlClient;

namespace Healthcare.API.Controllers;

[ApiController, Route("api/[controller]")]
public class VisitController : ControllerBase
{
    private readonly IVisitService _service;
    private readonly ILogger<VisitController> _logger;

    public VisitController(IVisitService service, ILogger<VisitController> logger)
    {
        _service = service;
        _logger = logger;
    }

    // POST /api/visit   body: { appointmentId }
    [HttpPost]
    //[Authorize(Roles = "Admin,Doctor")]
    public async Task<IActionResult> Create(CreateVisitDto request)
    {
        var sw = Stopwatch.StartNew();
        _logger.LogInformation(
            "API Request: POST /api/visit — AppointmentId={AppointmentId}, TraceId={TraceId}",
            request.AppointmentId, HttpContext.TraceIdentifier);
        try
        {
            var created = await _service.CreateAsync(request);
            _logger.LogInformation(
                "API Response: POST /api/visit — 201 Created, VisitId={VisitId}, VisitNumber={VisitNumber}, ElapsedMs={ElapsedMs}, TraceId={TraceId}",
                created.VisitId, created.VisitNumber, sw.ElapsedMilliseconds, HttpContext.TraceIdentifier);
            return CreatedAtAction(nameof(Get), new { id = created.VisitId }, created);
        }
        catch (SqlException ex) when (ex.Number is >= 50000 and < 51000)
        {
            // business rule from sp_Visit_Create: appointment not found / not scheduled / visit already exists
            _logger.LogWarning(
                "API Error: POST /api/visit — 409 Conflict, Reason={Reason}, ElapsedMs={ElapsedMs}, TraceId={TraceId}",
                ex.Message, sw.ElapsedMilliseconds, HttpContext.TraceIdentifier);
            return Conflict(new { success = false, message = ex.Message });
        }
        catch (SqlException ex)
        {
            _logger.LogError(ex,
                "API Error: POST /api/visit — database error, AppointmentId={AppointmentId}, ElapsedMs={ElapsedMs}, TraceId={TraceId}",
                request.AppointmentId, sw.ElapsedMilliseconds, HttpContext.TraceIdentifier);
            return StatusCode(500, new { success = false, message = "A database error occurred while creating the visit." });
        }
    }

    // GET /api/visit/{id}
    [HttpGet("{id:int}")]
    public async Task<IActionResult> Get(int id)
    {
        var sw = Stopwatch.StartNew();
        _logger.LogInformation(
            "API Request: GET /api/visit/{VisitId} — TraceId={TraceId}", id, HttpContext.TraceIdentifier);
        try
        {
            var result = await _service.GetByIdAsync(id);
            if (result is null)
            {
                _logger.LogWarning(
                    "API Error: GET /api/visit/{VisitId} — 404 Not Found, ElapsedMs={ElapsedMs}, TraceId={TraceId}",
                    id, sw.ElapsedMilliseconds, HttpContext.TraceIdentifier);
                return NotFound(new { success = false, message = $"Visit {id} was not found." });
            }

            _logger.LogInformation(
                "API Response: GET /api/visit/{VisitId} — 200 OK, ElapsedMs={ElapsedMs}, TraceId={TraceId}",
                id, sw.ElapsedMilliseconds, HttpContext.TraceIdentifier);
            return Ok(result);
        }
        catch (SqlException ex)
        {
            _logger.LogError(ex,
                "API Error: GET /api/visit/{VisitId} — database error, ElapsedMs={ElapsedMs}, TraceId={TraceId}",
                id, sw.ElapsedMilliseconds, HttpContext.TraceIdentifier);
            return StatusCode(500, new { success = false, message = "A database error occurred while retrieving the visit." });
        }
    }

    // GET /api/visit/by-appointment/{appointmentId}
    [HttpGet("by-appointment/{appointmentId:int}")]
    public async Task<IActionResult> GetByAppointment(int appointmentId)
    {
        var sw = Stopwatch.StartNew();
        _logger.LogInformation(
            "API Request: GET /api/visit/by-appointment/{AppointmentId} — TraceId={TraceId}",
            appointmentId, HttpContext.TraceIdentifier);
        try
        {
            var result = await _service.GetByAppointmentAsync(appointmentId);
            if (result is null)
            {
                _logger.LogWarning(
                    "API Error: GET /api/visit/by-appointment/{AppointmentId} — 404 Not Found, ElapsedMs={ElapsedMs}, TraceId={TraceId}",
                    appointmentId, sw.ElapsedMilliseconds, HttpContext.TraceIdentifier);
                return NotFound(new { success = false, message = $"No visit exists for appointment {appointmentId}." });
            }

            _logger.LogInformation(
                "API Response: GET /api/visit/by-appointment/{AppointmentId} — 200 OK, VisitId={VisitId}, ElapsedMs={ElapsedMs}, TraceId={TraceId}",
                appointmentId, result.VisitId, sw.ElapsedMilliseconds, HttpContext.TraceIdentifier);
            return Ok(result);
        }
        catch (SqlException ex)
        {
            _logger.LogError(ex,
                "API Error: GET /api/visit/by-appointment/{AppointmentId} — database error, ElapsedMs={ElapsedMs}, TraceId={TraceId}",
                appointmentId, sw.ElapsedMilliseconds, HttpContext.TraceIdentifier);
            return StatusCode(500, new { success = false, message = "A database error occurred while retrieving the visit." });
        }
    }

    // ================================ visit vitals ================================

    // GET /api/visit/{id}/vitals
    [HttpGet("{id:int}/vitals")]
    public async Task<IActionResult> GetVitals(int id)
    {
        var sw = Stopwatch.StartNew();
        _logger.LogInformation(
            "API Request: GET /api/visit/{VisitId}/vitals — TraceId={TraceId}", id, HttpContext.TraceIdentifier);
        try
        {
            var result = await _service.GetVitalsAsync(id);
            _logger.LogInformation(
                "API Response: GET /api/visit/{VisitId}/vitals — 200 OK, Count={Count}, ElapsedMs={ElapsedMs}, TraceId={TraceId}",
                id, result.Count(), sw.ElapsedMilliseconds, HttpContext.TraceIdentifier);
            return Ok(result);
        }
        catch (SqlException ex)
        {
            _logger.LogError(ex,
                "API Error: GET /api/visit/{VisitId}/vitals — database error, ElapsedMs={ElapsedMs}, TraceId={TraceId}",
                id, sw.ElapsedMilliseconds, HttpContext.TraceIdentifier);
            return StatusCode(500, new { success = false, message = "A database error occurred while retrieving the vital signs." });
        }
    }

    // PUT /api/visit/{id}/vitals   body: { "vitals": [ { "vitalMasterId": 1, "value": 98.6 } ] }
    [HttpPut("{id:int}/vitals")]
    //[Authorize(Roles = "Admin,Doctor")]
    public async Task<IActionResult> SaveVitals(int id, SaveVisitVitalsDto request)
    {
        var sw = Stopwatch.StartNew();
        var recordedBy = User.Identity?.Name;
        _logger.LogInformation(
            "API Request: PUT /api/visit/{VisitId}/vitals — Count={Count}, RecordedBy={RecordedBy}, TraceId={TraceId}",
            id, request.Vitals.Count, recordedBy, HttpContext.TraceIdentifier);
        try
        {
            var saved = await _service.SaveVitalsAsync(id, request, recordedBy);
            if (!saved)
            {
                _logger.LogWarning(
                    "API Error: PUT /api/visit/{VisitId}/vitals — 404 Not Found, ElapsedMs={ElapsedMs}, TraceId={TraceId}",
                    id, sw.ElapsedMilliseconds, HttpContext.TraceIdentifier);
                return NotFound(new { success = false, message = $"Visit {id} was not found." });
            }

            _logger.LogInformation(
                "API Response: PUT /api/visit/{VisitId}/vitals — 204 No Content, ElapsedMs={ElapsedMs}, TraceId={TraceId}",
                id, sw.ElapsedMilliseconds, HttpContext.TraceIdentifier);
            return NoContent();
        }
        catch (SqlException ex) when (ex.Number is >= 50000 and < 51000)
        {
            // out of range, visit closed, nothing entered ...
            _logger.LogWarning(
                "API Error: PUT /api/visit/{VisitId}/vitals — 409 Conflict, Reason={Reason}, ElapsedMs={ElapsedMs}, TraceId={TraceId}",
                id, ex.Message, sw.ElapsedMilliseconds, HttpContext.TraceIdentifier);
            return Conflict(new { success = false, message = ex.Message });
        }
        catch (SqlException ex)
        {
            _logger.LogError(ex,
                "API Error: PUT /api/visit/{VisitId}/vitals — database error, ElapsedMs={ElapsedMs}, TraceId={TraceId}",
                id, sw.ElapsedMilliseconds, HttpContext.TraceIdentifier);
            return StatusCode(500, new { success = false, message = "A database error occurred while saving the vital signs." });
        }
    }

    // DELETE /api/visit/{id}/vitals/{vitalMasterId}
    [HttpDelete("{id:int}/vitals/{vitalMasterId:int}")]
    //[Authorize(Roles = "Admin,Doctor")]
    public async Task<IActionResult> DeleteVital(int id, int vitalMasterId)
    {
        var sw = Stopwatch.StartNew();
        _logger.LogInformation(
            "API Request: DELETE /api/visit/{VisitId}/vitals/{VitalMasterId} — TraceId={TraceId}",
            id, vitalMasterId, HttpContext.TraceIdentifier);
        try
        {
            var success = await _service.DeleteVitalAsync(id, vitalMasterId);
            if (!success)
            {
                _logger.LogWarning(
                    "API Error: DELETE /api/visit/{VisitId}/vitals/{VitalMasterId} — 404 Not Found, ElapsedMs={ElapsedMs}, TraceId={TraceId}",
                    id, vitalMasterId, sw.ElapsedMilliseconds, HttpContext.TraceIdentifier);
                return NotFound(new { success = false, message = "That vital sign is not recorded for this visit." });
            }

            _logger.LogInformation(
                "API Response: DELETE /api/visit/{VisitId}/vitals/{VitalMasterId} — 204 No Content, ElapsedMs={ElapsedMs}, TraceId={TraceId}",
                id, vitalMasterId, sw.ElapsedMilliseconds, HttpContext.TraceIdentifier);
            return NoContent();
        }
        catch (SqlException ex) when (ex.Number is >= 50000 and < 51000)
        {
            _logger.LogWarning(
                "API Error: DELETE /api/visit/{VisitId}/vitals/{VitalMasterId} — 409 Conflict, Reason={Reason}, ElapsedMs={ElapsedMs}, TraceId={TraceId}",
                id, vitalMasterId, ex.Message, sw.ElapsedMilliseconds, HttpContext.TraceIdentifier);
            return Conflict(new { success = false, message = ex.Message });
        }
        catch (SqlException ex)
        {
            _logger.LogError(ex,
                "API Error: DELETE /api/visit/{VisitId}/vitals/{VitalMasterId} — database error, ElapsedMs={ElapsedMs}, TraceId={TraceId}",
                id, vitalMasterId, sw.ElapsedMilliseconds, HttpContext.TraceIdentifier);
            return StatusCode(500, new { success = false, message = "A database error occurred while removing the vital sign." });
        }
    }
}