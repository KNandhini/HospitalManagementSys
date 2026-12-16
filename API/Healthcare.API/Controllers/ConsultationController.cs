using System.Diagnostics;
using System.Security.Claims;
using Healthcare.DTOs.Consultation;
using Healthcare.Service.Interfaces;
using Microsoft.AspNetCore.Mvc;
using Microsoft.Data.SqlClient;

namespace Healthcare.API.Controllers;

[ApiController, Route("api/[controller]")]
public class ConsultationController : ControllerBase
{
    private readonly IConsultationService _service;
    private readonly ILogger<ConsultationController> _logger;

    public ConsultationController(IConsultationService service, ILogger<ConsultationController> logger)
    {
        _service = service;
        _logger = logger;
    }

    // id of the logged-in user (null while authorization is switched off)
    private int? CurrentUserId =>
        int.TryParse(User.FindFirst(ClaimTypes.NameIdentifier)?.Value, out var id) ? id : null;

    // POST /api/consultation
    [HttpPost]
    //[Authorize(Roles = "Admin,Doctor")]
    public async Task<IActionResult> Create(CreateConsultationDto request)
    {
        var sw = Stopwatch.StartNew();
        _logger.LogInformation(
            "API Request: POST /api/consultation — VisitId={VisitId}, TraceId={TraceId}",
            request.VisitId, HttpContext.TraceIdentifier);
        try
        {
            var created = await _service.CreateAsync(request, CurrentUserId);
            _logger.LogInformation(
                "API Response: POST /api/consultation — 201 Created, ConsultationId={ConsultationId}, ElapsedMs={ElapsedMs}, TraceId={TraceId}",
                created.ConsultationId, sw.ElapsedMilliseconds, HttpContext.TraceIdentifier);
            return CreatedAtAction(nameof(Get), new { id = created.ConsultationId }, created);
        }
        catch (SqlException ex) when (ex.Number is >= 50000 and < 51000)
        {
            // patient / doctor not found, consultation already exists for the visit, bad status
            _logger.LogWarning(
                "API Error: POST /api/consultation — 409 Conflict, Reason={Reason}, ElapsedMs={ElapsedMs}, TraceId={TraceId}",
                ex.Message, sw.ElapsedMilliseconds, HttpContext.TraceIdentifier);
            return Conflict(new { success = false, message = ex.Message });
        }
        catch (SqlException ex)
        {
            _logger.LogError(ex,
                "API Error: POST /api/consultation — database error, ElapsedMs={ElapsedMs}, TraceId={TraceId}",
                sw.ElapsedMilliseconds, HttpContext.TraceIdentifier);
            return StatusCode(500, new { success = false, message = "A database error occurred while saving the consultation." });
        }
    }

    // PUT /api/consultation/{id}
    [HttpPut("{id:int}")]
    //[Authorize(Roles = "Admin,Doctor")]
    public async Task<IActionResult> Update(int id, UpdateConsultationDto request)
    {
        var sw = Stopwatch.StartNew();
        _logger.LogInformation(
            "API Request: PUT /api/consultation/{ConsultationId} — TraceId={TraceId}", id, HttpContext.TraceIdentifier);
        try
        {
            var updated = await _service.UpdateAsync(id, request, CurrentUserId);
            if (!updated)
            {
                _logger.LogWarning(
                    "API Error: PUT /api/consultation/{ConsultationId} — 404 Not Found, ElapsedMs={ElapsedMs}, TraceId={TraceId}",
                    id, sw.ElapsedMilliseconds, HttpContext.TraceIdentifier);
                return NotFound(new { success = false, message = $"Consultation {id} was not found." });
            }

            _logger.LogInformation(
                "API Response: PUT /api/consultation/{ConsultationId} — 204 No Content, ElapsedMs={ElapsedMs}, TraceId={TraceId}",
                id, sw.ElapsedMilliseconds, HttpContext.TraceIdentifier);
            return NoContent();
        }
        catch (SqlException ex) when (ex.Number is >= 50000 and < 51000)
        {
            _logger.LogWarning(
                "API Error: PUT /api/consultation/{ConsultationId} — 409 Conflict, Reason={Reason}, ElapsedMs={ElapsedMs}, TraceId={TraceId}",
                id, ex.Message, sw.ElapsedMilliseconds, HttpContext.TraceIdentifier);
            return Conflict(new { success = false, message = ex.Message });
        }
        catch (SqlException ex)
        {
            _logger.LogError(ex,
                "API Error: PUT /api/consultation/{ConsultationId} — database error, ElapsedMs={ElapsedMs}, TraceId={TraceId}",
                id, sw.ElapsedMilliseconds, HttpContext.TraceIdentifier);
            return StatusCode(500, new { success = false, message = "A database error occurred while updating the consultation." });
        }
    }

    // DELETE /api/consultation/{id}
    [HttpDelete("{id:int}")]
    //[Authorize(Roles = "Admin,Doctor")]
    public async Task<IActionResult> Delete(int id)
    {
        var sw = Stopwatch.StartNew();
        _logger.LogInformation(
            "API Request: DELETE /api/consultation/{ConsultationId} — TraceId={TraceId}", id, HttpContext.TraceIdentifier);
        try
        {
            var deleted = await _service.DeleteAsync(id);
            if (!deleted)
            {
                _logger.LogWarning(
                    "API Error: DELETE /api/consultation/{ConsultationId} — 404 Not Found, ElapsedMs={ElapsedMs}, TraceId={TraceId}",
                    id, sw.ElapsedMilliseconds, HttpContext.TraceIdentifier);
                return NotFound(new { success = false, message = $"Consultation {id} was not found." });
            }

            _logger.LogInformation(
                "API Response: DELETE /api/consultation/{ConsultationId} — 204 No Content, ElapsedMs={ElapsedMs}, TraceId={TraceId}",
                id, sw.ElapsedMilliseconds, HttpContext.TraceIdentifier);
            return NoContent();
        }
        catch (SqlException ex)
        {
            _logger.LogError(ex,
                "API Error: DELETE /api/consultation/{ConsultationId} — database error, ElapsedMs={ElapsedMs}, TraceId={TraceId}",
                id, sw.ElapsedMilliseconds, HttpContext.TraceIdentifier);
            return StatusCode(500, new { success = false, message = "A database error occurred while deleting the consultation." });
        }
    }

    // GET /api/consultation/{id}
    [HttpGet("{id:int}")]
    public async Task<IActionResult> Get(int id)
    {
        var sw = Stopwatch.StartNew();
        _logger.LogInformation(
            "API Request: GET /api/consultation/{ConsultationId} — TraceId={TraceId}", id, HttpContext.TraceIdentifier);
        try
        {
            var result = await _service.GetByIdAsync(id);
            if (result is null)
            {
                _logger.LogWarning(
                    "API Error: GET /api/consultation/{ConsultationId} — 404 Not Found, ElapsedMs={ElapsedMs}, TraceId={TraceId}",
                    id, sw.ElapsedMilliseconds, HttpContext.TraceIdentifier);
                return NotFound(new { success = false, message = $"Consultation {id} was not found." });
            }

            _logger.LogInformation(
                "API Response: GET /api/consultation/{ConsultationId} — 200 OK, ElapsedMs={ElapsedMs}, TraceId={TraceId}",
                id, sw.ElapsedMilliseconds, HttpContext.TraceIdentifier);
            return Ok(result);
        }
        catch (SqlException ex)
        {
            _logger.LogError(ex,
                "API Error: GET /api/consultation/{ConsultationId} — database error, ElapsedMs={ElapsedMs}, TraceId={TraceId}",
                id, sw.ElapsedMilliseconds, HttpContext.TraceIdentifier);
            return StatusCode(500, new { success = false, message = "A database error occurred while retrieving the consultation." });
        }
    }

    // GET /api/consultation/by-visit/{visitId}   (404 = nothing saved yet for this visit)
    [HttpGet("by-visit/{visitId:int}")]
    public async Task<IActionResult> GetByVisit(int visitId)
    {
        var sw = Stopwatch.StartNew();
        _logger.LogInformation(
            "API Request: GET /api/consultation/by-visit/{VisitId} — TraceId={TraceId}", visitId, HttpContext.TraceIdentifier);
        try
        {
            var result = await _service.GetByVisitAsync(visitId);
            if (result is null)
            {
                _logger.LogWarning(
                    "API Error: GET /api/consultation/by-visit/{VisitId} — 404 Not Found, ElapsedMs={ElapsedMs}, TraceId={TraceId}",
                    visitId, sw.ElapsedMilliseconds, HttpContext.TraceIdentifier);
                return NotFound(new { success = false, message = $"No consultation exists for visit {visitId}." });
            }

            _logger.LogInformation(
                "API Response: GET /api/consultation/by-visit/{VisitId} — 200 OK, ConsultationId={ConsultationId}, ElapsedMs={ElapsedMs}, TraceId={TraceId}",
                visitId, result.ConsultationId, sw.ElapsedMilliseconds, HttpContext.TraceIdentifier);
            return Ok(result);
        }
        catch (SqlException ex)
        {
            _logger.LogError(ex,
                "API Error: GET /api/consultation/by-visit/{VisitId} — database error, ElapsedMs={ElapsedMs}, TraceId={TraceId}",
                visitId, sw.ElapsedMilliseconds, HttpContext.TraceIdentifier);
            return StatusCode(500, new { success = false, message = "A database error occurred while retrieving the consultation." });
        }
    }

    // GET /api/consultation/by-patient/{patientId}
    [HttpGet("by-patient/{patientId:int}")]
    public async Task<IActionResult> GetByPatient(int patientId)
    {
        var sw = Stopwatch.StartNew();
        _logger.LogInformation(
            "API Request: GET /api/consultation/by-patient/{PatientId} — TraceId={TraceId}", patientId, HttpContext.TraceIdentifier);
        try
        {
            var result = await _service.GetByPatientAsync(patientId);
            _logger.LogInformation(
                "API Response: GET /api/consultation/by-patient/{PatientId} — 200 OK, Count={Count}, ElapsedMs={ElapsedMs}, TraceId={TraceId}",
                patientId, result.Count(), sw.ElapsedMilliseconds, HttpContext.TraceIdentifier);
            return Ok(result);
        }
        catch (SqlException ex)
        {
            _logger.LogError(ex,
                "API Error: GET /api/consultation/by-patient/{PatientId} — database error, ElapsedMs={ElapsedMs}, TraceId={TraceId}",
                patientId, sw.ElapsedMilliseconds, HttpContext.TraceIdentifier);
            return StatusCode(500, new { success = false, message = "A database error occurred while retrieving the consultations." });
        }
    }
}