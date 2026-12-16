using System.Diagnostics;
using System.Security.Claims;
using Healthcare.DTOs.Investigation;
using Healthcare.Service.Interfaces;
using Microsoft.AspNetCore.Mvc;
using Microsoft.Data.SqlClient;

namespace Healthcare.API.Controllers;

[ApiController, Route("api/[controller]")]
public class InvestigationController : ControllerBase
{
    private readonly IInvestigationService _service;
    private readonly ILogger<InvestigationController> _logger;

    public InvestigationController(IInvestigationService service, ILogger<InvestigationController> logger)
    {
        _service = service;
        _logger = logger;
    }

    // id of the logged-in user (null while authorization is switched off)
    private int? CurrentUserId =>
        int.TryParse(User.FindFirst(ClaimTypes.NameIdentifier)?.Value, out var id) ? id : null;

    // POST /api/investigation   { "consultationId": 1, "testIds": [1,2] }
    [HttpPost]
    //[Authorize(Roles = "Admin,Doctor")]
    public async Task<IActionResult> Create(CreateInvestigationDto request)
    {
        var sw = Stopwatch.StartNew();
        _logger.LogInformation(
            "API Request: POST /api/investigation — ConsultationId={ConsultationId}, TestCount={TestCount}, TraceId={TraceId}",
            request.ConsultationId, request.TestIds.Count, HttpContext.TraceIdentifier);
        try
        {
            var created = await _service.CreateAsync(request, CurrentUserId);
            _logger.LogInformation(
                "API Response: POST /api/investigation — 201 Created, ConsultationId={ConsultationId}, ElapsedMs={ElapsedMs}, TraceId={TraceId}",
                request.ConsultationId, sw.ElapsedMilliseconds, HttpContext.TraceIdentifier);
            return CreatedAtAction(nameof(GetByConsultation), new { consultationId = request.ConsultationId }, created);
        }
        catch (SqlException ex) when (ex.Number is >= 50000 and < 51000)
        {
            // consultation not found / no tests selected
            _logger.LogWarning(
                "API Error: POST /api/investigation — 409 Conflict, Reason={Reason}, ElapsedMs={ElapsedMs}, TraceId={TraceId}",
                ex.Message, sw.ElapsedMilliseconds, HttpContext.TraceIdentifier);
            return Conflict(new { success = false, message = ex.Message });
        }
        catch (SqlException ex)
        {
            _logger.LogError(ex,
                "API Error: POST /api/investigation — database error, ElapsedMs={ElapsedMs}, TraceId={TraceId}",
                sw.ElapsedMilliseconds, HttpContext.TraceIdentifier);
            return StatusCode(500, new { success = false, message = "A database error occurred while saving the investigations." });
        }
    }

    // PUT /api/investigation/{id}
    [HttpPut("{id:int}")]
    //[Authorize(Roles = "Admin,Doctor")]
    public async Task<IActionResult> Update(int id, UpdateInvestigationDto request)
    {
        var sw = Stopwatch.StartNew();
        _logger.LogInformation(
            "API Request: PUT /api/investigation/{InvestigationId} — TraceId={TraceId}", id, HttpContext.TraceIdentifier);
        try
        {
            var updated = await _service.UpdateAsync(id, request, CurrentUserId);
            if (!updated)
            {
                _logger.LogWarning(
                    "API Error: PUT /api/investigation/{InvestigationId} — 404 Not Found, ElapsedMs={ElapsedMs}, TraceId={TraceId}",
                    id, sw.ElapsedMilliseconds, HttpContext.TraceIdentifier);
                return NotFound(new { success = false, message = $"Investigation {id} was not found." });
            }

            _logger.LogInformation(
                "API Response: PUT /api/investigation/{InvestigationId} — 204 No Content, ElapsedMs={ElapsedMs}, TraceId={TraceId}",
                id, sw.ElapsedMilliseconds, HttpContext.TraceIdentifier);
            return NoContent();
        }
        catch (SqlException ex) when (ex.Number is >= 50000 and < 51000)
        {
            // cancelled investigation / invalid status
            _logger.LogWarning(
                "API Error: PUT /api/investigation/{InvestigationId} — 409 Conflict, Reason={Reason}, ElapsedMs={ElapsedMs}, TraceId={TraceId}",
                id, ex.Message, sw.ElapsedMilliseconds, HttpContext.TraceIdentifier);
            return Conflict(new { success = false, message = ex.Message });
        }
        catch (SqlException ex)
        {
            _logger.LogError(ex,
                "API Error: PUT /api/investigation/{InvestigationId} — database error, ElapsedMs={ElapsedMs}, TraceId={TraceId}",
                id, sw.ElapsedMilliseconds, HttpContext.TraceIdentifier);
            return StatusCode(500, new { success = false, message = "A database error occurred while updating the investigation." });
        }
    }

    // DELETE /api/investigation/{id}
    // Ordered -> deleted, SampleCollected -> cancelled, Completed -> 409
    [HttpDelete("{id:int}")]
    //[Authorize(Roles = "Admin,Doctor")]
    public async Task<IActionResult> Delete(int id)
    {
        var sw = Stopwatch.StartNew();
        _logger.LogInformation(
            "API Request: DELETE /api/investigation/{InvestigationId} — TraceId={TraceId}", id, HttpContext.TraceIdentifier);
        try
        {
            var action = await _service.DeleteAsync(id, CurrentUserId);
            if (action is null)
            {
                _logger.LogWarning(
                    "API Error: DELETE /api/investigation/{InvestigationId} — 404 Not Found, ElapsedMs={ElapsedMs}, TraceId={TraceId}",
                    id, sw.ElapsedMilliseconds, HttpContext.TraceIdentifier);
                return NotFound(new { success = false, message = $"Investigation {id} was not found." });
            }

            _logger.LogInformation(
                "API Response: DELETE /api/investigation/{InvestigationId} — 200 OK, Action={Action}, ElapsedMs={ElapsedMs}, TraceId={TraceId}",
                id, action, sw.ElapsedMilliseconds, HttpContext.TraceIdentifier);
            return Ok(new { success = true, action });
        }
        catch (SqlException ex) when (ex.Number is >= 50000 and < 51000)
        {
            // completed investigation cannot be deleted
            _logger.LogWarning(
                "API Error: DELETE /api/investigation/{InvestigationId} — 409 Conflict, Reason={Reason}, ElapsedMs={ElapsedMs}, TraceId={TraceId}",
                id, ex.Message, sw.ElapsedMilliseconds, HttpContext.TraceIdentifier);
            return Conflict(new { success = false, message = ex.Message });
        }
        catch (SqlException ex)
        {
            _logger.LogError(ex,
                "API Error: DELETE /api/investigation/{InvestigationId} — database error, ElapsedMs={ElapsedMs}, TraceId={TraceId}",
                id, sw.ElapsedMilliseconds, HttpContext.TraceIdentifier);
            return StatusCode(500, new { success = false, message = "A database error occurred while deleting the investigation." });
        }
    }

    // GET /api/investigation/{id}
    [HttpGet("{id:int}")]
    public async Task<IActionResult> Get(int id)
    {
        var sw = Stopwatch.StartNew();
        _logger.LogInformation(
            "API Request: GET /api/investigation/{InvestigationId} — TraceId={TraceId}", id, HttpContext.TraceIdentifier);
        try
        {
            var result = await _service.GetByIdAsync(id);
            if (result is null)
            {
                _logger.LogWarning(
                    "API Error: GET /api/investigation/{InvestigationId} — 404 Not Found, ElapsedMs={ElapsedMs}, TraceId={TraceId}",
                    id, sw.ElapsedMilliseconds, HttpContext.TraceIdentifier);
                return NotFound(new { success = false, message = $"Investigation {id} was not found." });
            }

            _logger.LogInformation(
                "API Response: GET /api/investigation/{InvestigationId} — 200 OK, ElapsedMs={ElapsedMs}, TraceId={TraceId}",
                id, sw.ElapsedMilliseconds, HttpContext.TraceIdentifier);
            return Ok(result);
        }
        catch (SqlException ex)
        {
            _logger.LogError(ex,
                "API Error: GET /api/investigation/{InvestigationId} — database error, ElapsedMs={ElapsedMs}, TraceId={TraceId}",
                id, sw.ElapsedMilliseconds, HttpContext.TraceIdentifier);
            return StatusCode(500, new { success = false, message = "A database error occurred while retrieving the investigation." });
        }
    }

    // GET /api/investigation/by-consultation/{consultationId}?includeCancelled=false
    [HttpGet("by-consultation/{consultationId:int}")]
    public async Task<IActionResult> GetByConsultation(int consultationId, [FromQuery] bool includeCancelled = false)
    {
        var sw = Stopwatch.StartNew();
        _logger.LogInformation(
            "API Request: GET /api/investigation/by-consultation/{ConsultationId} — TraceId={TraceId}", consultationId, HttpContext.TraceIdentifier);
        try
        {
            var result = await _service.GetByConsultationAsync(consultationId, includeCancelled);
            _logger.LogInformation(
                "API Response: GET /api/investigation/by-consultation/{ConsultationId} — 200 OK, Count={Count}, ElapsedMs={ElapsedMs}, TraceId={TraceId}",
                consultationId, result.Count(), sw.ElapsedMilliseconds, HttpContext.TraceIdentifier);
            return Ok(result);
        }
        catch (SqlException ex)
        {
            _logger.LogError(ex,
                "API Error: GET /api/investigation/by-consultation/{ConsultationId} — database error, ElapsedMs={ElapsedMs}, TraceId={TraceId}",
                consultationId, sw.ElapsedMilliseconds, HttpContext.TraceIdentifier);
            return StatusCode(500, new { success = false, message = "A database error occurred while retrieving the investigations." });
        }
    }

    // GET /api/investigation/by-visit/{visitId}
    [HttpGet("by-visit/{visitId:int}")]
    public async Task<IActionResult> GetByVisit(int visitId)
    {
        var sw = Stopwatch.StartNew();
        _logger.LogInformation(
            "API Request: GET /api/investigation/by-visit/{VisitId} — TraceId={TraceId}", visitId, HttpContext.TraceIdentifier);
        try
        {
            var result = await _service.GetByVisitAsync(visitId);
            _logger.LogInformation(
                "API Response: GET /api/investigation/by-visit/{VisitId} — 200 OK, Count={Count}, ElapsedMs={ElapsedMs}, TraceId={TraceId}",
                visitId, result.Count(), sw.ElapsedMilliseconds, HttpContext.TraceIdentifier);
            return Ok(result);
        }
        catch (SqlException ex)
        {
            _logger.LogError(ex,
                "API Error: GET /api/investigation/by-visit/{VisitId} — database error, ElapsedMs={ElapsedMs}, TraceId={TraceId}",
                visitId, sw.ElapsedMilliseconds, HttpContext.TraceIdentifier);
            return StatusCode(500, new { success = false, message = "A database error occurred while retrieving the investigations." });
        }
    }

    // GET /api/investigation/by-patient/{patientId}
    [HttpGet("by-patient/{patientId:int}")]
    public async Task<IActionResult> GetByPatient(int patientId)
    {
        var sw = Stopwatch.StartNew();
        _logger.LogInformation(
            "API Request: GET /api/investigation/by-patient/{PatientId} — TraceId={TraceId}", patientId, HttpContext.TraceIdentifier);
        try
        {
            var result = await _service.GetByPatientAsync(patientId);
            _logger.LogInformation(
                "API Response: GET /api/investigation/by-patient/{PatientId} — 200 OK, Count={Count}, ElapsedMs={ElapsedMs}, TraceId={TraceId}",
                patientId, result.Count(), sw.ElapsedMilliseconds, HttpContext.TraceIdentifier);
            return Ok(result);
        }
        catch (SqlException ex)
        {
            _logger.LogError(ex,
                "API Error: GET /api/investigation/by-patient/{PatientId} — database error, ElapsedMs={ElapsedMs}, TraceId={TraceId}",
                patientId, sw.ElapsedMilliseconds, HttpContext.TraceIdentifier);
            return StatusCode(500, new { success = false, message = "A database error occurred while retrieving the investigations." });
        }
    }
}