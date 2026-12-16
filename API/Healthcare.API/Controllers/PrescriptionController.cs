using System.Diagnostics;
using System.Security.Claims;
using Healthcare.DTOs.Prescription;
using Healthcare.Service.Interfaces;
using Microsoft.AspNetCore.Mvc;
using Microsoft.Data.SqlClient;

namespace Healthcare.API.Controllers;

[ApiController, Route("api/[controller]")]
public class PrescriptionController : ControllerBase
{
    private readonly IPrescriptionService _service;
    private readonly ILogger<PrescriptionController> _logger;

    public PrescriptionController(IPrescriptionService service, ILogger<PrescriptionController> logger)
    {
        _service = service;
        _logger = logger;
    }

    // id of the logged-in user (null while authorization is switched off)
    private int? CurrentUserId =>
        int.TryParse(User.FindFirst(ClaimTypes.NameIdentifier)?.Value, out var id) ? id : null;

    // POST /api/prescription
    [HttpPost]
    //[Authorize(Roles = "Admin,Doctor")]
    public async Task<IActionResult> Create(CreatePrescriptionDto request)
    {
        var sw = Stopwatch.StartNew();
        _logger.LogInformation(
            "API Request: POST /api/prescription — VisitId={VisitId}, ConsultationId={ConsultationId}, MedicineId={MedicineId}, TraceId={TraceId}",
            request.VisitId, request.ConsultationId, request.MedicineId, HttpContext.TraceIdentifier);
        try
        {
            var created = await _service.CreateAsync(request, CurrentUserId);
            _logger.LogInformation(
                "API Response: POST /api/prescription — 201 Created, PrescriptionId={PrescriptionId}, ElapsedMs={ElapsedMs}, TraceId={TraceId}",
                created.PrescriptionId, sw.ElapsedMilliseconds, HttpContext.TraceIdentifier);
            return CreatedAtAction(nameof(Get), new { id = created.PrescriptionId }, created);
        }
        catch (SqlException ex) when (ex.Number is >= 50000 and < 51000)
        {
            // patient / doctor / medicine / consultation not found
            _logger.LogWarning(
                "API Error: POST /api/prescription — 409 Conflict, Reason={Reason}, ElapsedMs={ElapsedMs}, TraceId={TraceId}",
                ex.Message, sw.ElapsedMilliseconds, HttpContext.TraceIdentifier);
            return Conflict(new { success = false, message = ex.Message });
        }
        catch (SqlException ex)
        {
            _logger.LogError(ex,
                "API Error: POST /api/prescription — database error, ElapsedMs={ElapsedMs}, TraceId={TraceId}",
                sw.ElapsedMilliseconds, HttpContext.TraceIdentifier);
            return StatusCode(500, new { success = false, message = "A database error occurred while saving the prescription." });
        }
    }

    // PUT /api/prescription/{id}
    [HttpPut("{id:int}")]
    //[Authorize(Roles = "Admin,Doctor")]
    public async Task<IActionResult> Update(int id, UpdatePrescriptionDto request)
    {
        var sw = Stopwatch.StartNew();
        _logger.LogInformation(
            "API Request: PUT /api/prescription/{PrescriptionId} — TraceId={TraceId}", id, HttpContext.TraceIdentifier);
        try
        {
            var updated = await _service.UpdateAsync(id, request, CurrentUserId);
            if (!updated)
            {
                _logger.LogWarning(
                    "API Error: PUT /api/prescription/{PrescriptionId} — 404 Not Found, ElapsedMs={ElapsedMs}, TraceId={TraceId}",
                    id, sw.ElapsedMilliseconds, HttpContext.TraceIdentifier);
                return NotFound(new { success = false, message = $"Prescription {id} was not found." });
            }

            _logger.LogInformation(
                "API Response: PUT /api/prescription/{PrescriptionId} — 204 No Content, ElapsedMs={ElapsedMs}, TraceId={TraceId}",
                id, sw.ElapsedMilliseconds, HttpContext.TraceIdentifier);
            return NoContent();
        }
        catch (SqlException ex) when (ex.Number is >= 50000 and < 51000)
        {
            _logger.LogWarning(
                "API Error: PUT /api/prescription/{PrescriptionId} — 409 Conflict, Reason={Reason}, ElapsedMs={ElapsedMs}, TraceId={TraceId}",
                id, ex.Message, sw.ElapsedMilliseconds, HttpContext.TraceIdentifier);
            return Conflict(new { success = false, message = ex.Message });
        }
        catch (SqlException ex)
        {
            _logger.LogError(ex,
                "API Error: PUT /api/prescription/{PrescriptionId} — database error, ElapsedMs={ElapsedMs}, TraceId={TraceId}",
                id, sw.ElapsedMilliseconds, HttpContext.TraceIdentifier);
            return StatusCode(500, new { success = false, message = "A database error occurred while updating the prescription." });
        }
    }

    // DELETE /api/prescription/{id}
    [HttpDelete("{id:int}")]
    //[Authorize(Roles = "Admin,Doctor")]
    public async Task<IActionResult> Delete(int id)
    {
        var sw = Stopwatch.StartNew();
        _logger.LogInformation(
            "API Request: DELETE /api/prescription/{PrescriptionId} — TraceId={TraceId}", id, HttpContext.TraceIdentifier);
        try
        {
            var deleted = await _service.DeleteAsync(id);
            if (!deleted)
            {
                _logger.LogWarning(
                    "API Error: DELETE /api/prescription/{PrescriptionId} — 404 Not Found, ElapsedMs={ElapsedMs}, TraceId={TraceId}",
                    id, sw.ElapsedMilliseconds, HttpContext.TraceIdentifier);
                return NotFound(new { success = false, message = $"Prescription {id} was not found." });
            }

            _logger.LogInformation(
                "API Response: DELETE /api/prescription/{PrescriptionId} — 204 No Content, ElapsedMs={ElapsedMs}, TraceId={TraceId}",
                id, sw.ElapsedMilliseconds, HttpContext.TraceIdentifier);
            return NoContent();
        }
        catch (SqlException ex)
        {
            _logger.LogError(ex,
                "API Error: DELETE /api/prescription/{PrescriptionId} — database error, ElapsedMs={ElapsedMs}, TraceId={TraceId}",
                id, sw.ElapsedMilliseconds, HttpContext.TraceIdentifier);
            return StatusCode(500, new { success = false, message = "A database error occurred while deleting the prescription." });
        }
    }

    // GET /api/prescription/{id}
    [HttpGet("{id:int}")]
    public async Task<IActionResult> Get(int id)
    {
        var sw = Stopwatch.StartNew();
        _logger.LogInformation(
            "API Request: GET /api/prescription/{PrescriptionId} — TraceId={TraceId}", id, HttpContext.TraceIdentifier);
        try
        {
            var result = await _service.GetByIdAsync(id);
            if (result is null)
            {
                _logger.LogWarning(
                    "API Error: GET /api/prescription/{PrescriptionId} — 404 Not Found, ElapsedMs={ElapsedMs}, TraceId={TraceId}",
                    id, sw.ElapsedMilliseconds, HttpContext.TraceIdentifier);
                return NotFound(new { success = false, message = $"Prescription {id} was not found." });
            }

            _logger.LogInformation(
                "API Response: GET /api/prescription/{PrescriptionId} — 200 OK, ElapsedMs={ElapsedMs}, TraceId={TraceId}",
                id, sw.ElapsedMilliseconds, HttpContext.TraceIdentifier);
            return Ok(result);
        }
        catch (SqlException ex)
        {
            _logger.LogError(ex,
                "API Error: GET /api/prescription/{PrescriptionId} — database error, ElapsedMs={ElapsedMs}, TraceId={TraceId}",
                id, sw.ElapsedMilliseconds, HttpContext.TraceIdentifier);
            return StatusCode(500, new { success = false, message = "A database error occurred while retrieving the prescription." });
        }
    }

    // GET /api/prescription/by-visit/{visitId}
    [HttpGet("by-visit/{visitId:int}")]
    public async Task<IActionResult> GetByVisit(int visitId)
    {
        var sw = Stopwatch.StartNew();
        _logger.LogInformation(
            "API Request: GET /api/prescription/by-visit/{VisitId} — TraceId={TraceId}", visitId, HttpContext.TraceIdentifier);
        try
        {
            var result = await _service.GetByVisitAsync(visitId);
            _logger.LogInformation(
                "API Response: GET /api/prescription/by-visit/{VisitId} — 200 OK, Count={Count}, ElapsedMs={ElapsedMs}, TraceId={TraceId}",
                visitId, result.Count(), sw.ElapsedMilliseconds, HttpContext.TraceIdentifier);
            return Ok(result);
        }
        catch (SqlException ex)
        {
            _logger.LogError(ex,
                "API Error: GET /api/prescription/by-visit/{VisitId} — database error, ElapsedMs={ElapsedMs}, TraceId={TraceId}",
                visitId, sw.ElapsedMilliseconds, HttpContext.TraceIdentifier);
            return StatusCode(500, new { success = false, message = "A database error occurred while retrieving the prescriptions." });
        }
    }

    // GET /api/prescription/by-consultation/{consultationId}   (NEW)
    [HttpGet("by-consultation/{consultationId:int}")]
    public async Task<IActionResult> GetByConsultation(int consultationId)
    {
        var sw = Stopwatch.StartNew();
        _logger.LogInformation(
            "API Request: GET /api/prescription/by-consultation/{ConsultationId} — TraceId={TraceId}", consultationId, HttpContext.TraceIdentifier);
        try
        {
            var result = await _service.GetByConsultationAsync(consultationId);
            _logger.LogInformation(
                "API Response: GET /api/prescription/by-consultation/{ConsultationId} — 200 OK, Count={Count}, ElapsedMs={ElapsedMs}, TraceId={TraceId}",
                consultationId, result.Count(), sw.ElapsedMilliseconds, HttpContext.TraceIdentifier);
            return Ok(result);
        }
        catch (SqlException ex)
        {
            _logger.LogError(ex,
                "API Error: GET /api/prescription/by-consultation/{ConsultationId} — database error, ElapsedMs={ElapsedMs}, TraceId={TraceId}",
                consultationId, sw.ElapsedMilliseconds, HttpContext.TraceIdentifier);
            return StatusCode(500, new { success = false, message = "A database error occurred while retrieving the prescriptions." });
        }
    }

    // GET /api/prescription/by-patient/{patientId}
    [HttpGet("by-patient/{patientId:int}")]
    public async Task<IActionResult> GetByPatient(int patientId)
    {
        var sw = Stopwatch.StartNew();
        _logger.LogInformation(
            "API Request: GET /api/prescription/by-patient/{PatientId} — TraceId={TraceId}", patientId, HttpContext.TraceIdentifier);
        try
        {
            var result = await _service.GetByPatientAsync(patientId);
            _logger.LogInformation(
                "API Response: GET /api/prescription/by-patient/{PatientId} — 200 OK, Count={Count}, ElapsedMs={ElapsedMs}, TraceId={TraceId}",
                patientId, result.Count(), sw.ElapsedMilliseconds, HttpContext.TraceIdentifier);
            return Ok(result);
        }
        catch (SqlException ex)
        {
            _logger.LogError(ex,
                "API Error: GET /api/prescription/by-patient/{PatientId} — database error, ElapsedMs={ElapsedMs}, TraceId={TraceId}",
                patientId, sw.ElapsedMilliseconds, HttpContext.TraceIdentifier);
            return StatusCode(500, new { success = false, message = "A database error occurred while retrieving the prescriptions." });
        }
    }
}