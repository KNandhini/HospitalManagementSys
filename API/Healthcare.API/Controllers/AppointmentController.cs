using System.Diagnostics;
using Healthcare.DTOs.Appointment;
using Healthcare.Service.Interfaces;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.Data.SqlClient;

namespace Healthcare.API.Controllers;

[ApiController, Route("api/[controller]")]
public class AppointmentController : ControllerBase
{
    private readonly IAppointmentService _service;
    private readonly ILogger<AppointmentController> _logger;

    public AppointmentController(IAppointmentService service, ILogger<AppointmentController> logger)
    {
        _service = service;
        _logger = logger;
    }

    // ------------------------------------------------------------------
    // GET /api/appointment  — every appointment
    // ------------------------------------------------------------------
    [HttpGet]
    public async Task<IActionResult> GetAll()
    {
        var sw = Stopwatch.StartNew();
        _logger.LogInformation("API Request: GET /api/appointment — TraceId={TraceId}", HttpContext.TraceIdentifier);
        try
        {
            var result = await _service.GetAllAsync();
            _logger.LogInformation(
                "API Response: GET /api/appointment — 200 OK, Count={Count}, ElapsedMs={ElapsedMs}, TraceId={TraceId}",
                result.Count(), sw.ElapsedMilliseconds, HttpContext.TraceIdentifier);
            return Ok(result);
        }
        catch (SqlException ex)
        {
            _logger.LogError(ex,
                "API Error: GET /api/appointment — database error, ElapsedMs={ElapsedMs}, TraceId={TraceId}",
                sw.ElapsedMilliseconds, HttpContext.TraceIdentifier);
            return StatusCode(500, new { success = false, message = "A database error occurred while retrieving appointments." });
        }
    }

    // ------------------------------------------------------------------
    // GET /api/appointment/search?q=&doctorId=&status=&dateFrom=&dateTo=
    // ------------------------------------------------------------------
    [HttpGet("search")]
    public async Task<IActionResult> Search(
        [FromQuery] string? q,
        [FromQuery] int? doctorId,
        [FromQuery] string? status,
        [FromQuery] DateTime? dateFrom,
        [FromQuery] DateTime? dateTo)
    {
        var sw = Stopwatch.StartNew();
        _logger.LogInformation(
            "API Request: GET /api/appointment/search?q={Query}&doctorId={DoctorId}&status={Status}&dateFrom={DateFrom}&dateTo={DateTo} — TraceId={TraceId}",
            q, doctorId, status, dateFrom, dateTo, HttpContext.TraceIdentifier);
        try
        {
            var result = await _service.SearchAsync(new AppointmentSearchRequestDto
            {
                Query = q,
                DoctorId = doctorId,
                Status = status,
                DateFrom = dateFrom,
                DateTo = dateTo
            });
            _logger.LogInformation(
                "API Response: GET /api/appointment/search — 200 OK, Count={Count}, ElapsedMs={ElapsedMs}, TraceId={TraceId}",
                result.Count(), sw.ElapsedMilliseconds, HttpContext.TraceIdentifier);
            return Ok(result);
        }
        catch (SqlException ex)
        {
            _logger.LogError(ex,
                "API Error: GET /api/appointment/search — database error, ElapsedMs={ElapsedMs}, TraceId={TraceId}",
                sw.ElapsedMilliseconds, HttpContext.TraceIdentifier);
            return StatusCode(500, new { success = false, message = "A database error occurred while searching appointments." });
        }
    }

    // ------------------------------------------------------------------
    // Patient search for booking: by phone number or MRN.
    // Returns EVERY match, so one phone number with 2 patients returns 2 rows.
    // GET /api/appointment/patients/search?q=9876543210
    // ------------------------------------------------------------------
    [HttpGet("patients/search")]
    public async Task<IActionResult> SearchPatients([FromQuery] string? q)
    {
        var sw = Stopwatch.StartNew();

        // the phone number / MRN is personal data, so only its length is logged
        _logger.LogInformation(
            "API Request: GET /api/appointment/patients/search — TermLength={Length}, TraceId={TraceId}",
            q?.Trim().Length ?? 0, HttpContext.TraceIdentifier);
        try
        {
            var result = await _service.SearchPatientsAsync(q);
            _logger.LogInformation(
                "API Response: GET /api/appointment/patients/search — 200 OK, Count={Count}, ElapsedMs={ElapsedMs}, TraceId={TraceId}",
                result.Count(), sw.ElapsedMilliseconds, HttpContext.TraceIdentifier);
            return Ok(result);
        }
        catch (SqlException ex)
        {
            _logger.LogError(ex,
                "API Error: GET /api/appointment/patients/search — database error, ElapsedMs={ElapsedMs}, TraceId={TraceId}",
                sw.ElapsedMilliseconds, HttpContext.TraceIdentifier);
            return StatusCode(500, new { success = false, message = "A database error occurred while searching patients." });
        }
    }

    // ------------------------------------------------------------------
    // GET /api/appointment/{id}
    // ------------------------------------------------------------------
    [HttpGet("{id:int}")]
    public async Task<IActionResult> Get(int id)
    {
        var sw = Stopwatch.StartNew();
        _logger.LogInformation(
            "API Request: GET /api/appointment/{AppointmentId} — TraceId={TraceId}", id, HttpContext.TraceIdentifier);
        try
        {
            var result = await _service.GetByIdAsync(id);
            if (result is null)
            {
                _logger.LogWarning(
                    "API Error: GET /api/appointment/{AppointmentId} — 404 Not Found, ElapsedMs={ElapsedMs}, TraceId={TraceId}",
                    id, sw.ElapsedMilliseconds, HttpContext.TraceIdentifier);
                return NotFound(new { success = false, message = $"Appointment {id} was not found." });
            }

            _logger.LogInformation(
                "API Response: GET /api/appointment/{AppointmentId} — 200 OK, ElapsedMs={ElapsedMs}, TraceId={TraceId}",
                id, sw.ElapsedMilliseconds, HttpContext.TraceIdentifier);
            return Ok(result);
        }
        catch (SqlException ex)
        {
            _logger.LogError(ex,
                "API Error: GET /api/appointment/{AppointmentId} — database error, ElapsedMs={ElapsedMs}, TraceId={TraceId}",
                id, sw.ElapsedMilliseconds, HttpContext.TraceIdentifier);
            return StatusCode(500, new { success = false, message = "A database error occurred while retrieving the appointment." });
        }
    }

    // ------------------------------------------------------------------
    // GET /api/appointment/patient/{patientId}
    // ------------------------------------------------------------------
    [HttpGet("patient/{patientId:int}")]
    public async Task<IActionResult> ByPatient(int patientId)
    {
        var sw = Stopwatch.StartNew();
        _logger.LogInformation(
            "API Request: GET /api/appointment/patient/{PatientId} — TraceId={TraceId}", patientId, HttpContext.TraceIdentifier);
        try
        {
            var result = await _service.GetByPatientAsync(patientId);
            _logger.LogInformation(
                "API Response: GET /api/appointment/patient/{PatientId} — 200 OK, Count={Count}, ElapsedMs={ElapsedMs}, TraceId={TraceId}",
                patientId, result.Count(), sw.ElapsedMilliseconds, HttpContext.TraceIdentifier);
            return Ok(result);
        }
        catch (SqlException ex)
        {
            _logger.LogError(ex,
                "API Error: GET /api/appointment/patient/{PatientId} — database error, ElapsedMs={ElapsedMs}, TraceId={TraceId}",
                patientId, sw.ElapsedMilliseconds, HttpContext.TraceIdentifier);
            return StatusCode(500, new { success = false, message = "A database error occurred while retrieving the patient's appointments." });
        }
    }

    // ------------------------------------------------------------------
    // POST /api/appointment  — book an appointment
    // ------------------------------------------------------------------
    [HttpPost]
    public async Task<IActionResult> Create(CreateAppointmentDto request)
    {
        var sw = Stopwatch.StartNew();
        _logger.LogInformation(
            "API Request: POST /api/appointment — PatientId={PatientId}, DoctorId={DoctorId}, AppointmentDate={AppointmentDate}, TraceId={TraceId}",
            request.PatientId, request.DoctorId, request.AppointmentDate, HttpContext.TraceIdentifier);
        try
        {
            var id = await _service.CreateAsync(request);
            _logger.LogInformation(
                "API Response: POST /api/appointment — 201 Created, AppointmentId={AppointmentId}, ElapsedMs={ElapsedMs}, TraceId={TraceId}",
                id, sw.ElapsedMilliseconds, HttpContext.TraceIdentifier);
            return CreatedAtAction(nameof(Get), new { id }, new { AppointmentId = id });
        }
        catch (SqlException ex) when (ex.Number is >= 50000 and < 51000)
        {
            // business rule raised by the procedure (for example: the slot is already booked)
            _logger.LogWarning(
                "API Error: POST /api/appointment — 409 Conflict, Reason={Reason}, ElapsedMs={ElapsedMs}, TraceId={TraceId}",
                ex.Message, sw.ElapsedMilliseconds, HttpContext.TraceIdentifier);
            return Conflict(new { success = false, message = ex.Message });
        }
        catch (SqlException ex)
        {
            _logger.LogError(ex,
                "API Error: POST /api/appointment — database error, DoctorId={DoctorId}, ElapsedMs={ElapsedMs}, TraceId={TraceId}",
                request.DoctorId, sw.ElapsedMilliseconds, HttpContext.TraceIdentifier);
            return StatusCode(500, new { success = false, message = "A database error occurred while creating the appointment." });
        }
    }

    // ------------------------------------------------------------------
    // POST /api/appointment/{id}/cancel
    // ------------------------------------------------------------------
    [HttpPost("{id:int}/cancel")]
    //[Authorize(Roles = "Admin,Doctor")]
    public async Task<IActionResult> Cancel(int id)
    {
        var sw = Stopwatch.StartNew();
        _logger.LogInformation(
            "API Request: POST /api/appointment/{AppointmentId}/cancel — TraceId={TraceId}",
            id, HttpContext.TraceIdentifier);
        try
        {
            var success = await _service.CancelAsync(id);
            if (!success)
            {
                _logger.LogWarning(
                    "API Error: POST /api/appointment/{AppointmentId}/cancel — 404 Not Found, ElapsedMs={ElapsedMs}, TraceId={TraceId}",
                    id, sw.ElapsedMilliseconds, HttpContext.TraceIdentifier);
                return NotFound(new { success = false, message = $"Appointment {id} was not found." });
            }

            _logger.LogInformation(
                "API Response: POST /api/appointment/{AppointmentId}/cancel — 204 No Content, ElapsedMs={ElapsedMs}, TraceId={TraceId}",
                id, sw.ElapsedMilliseconds, HttpContext.TraceIdentifier);
            return NoContent();
        }
        catch (SqlException ex)
        {
            _logger.LogError(ex,
                "API Error: POST /api/appointment/{AppointmentId}/cancel — database error, ElapsedMs={ElapsedMs}, TraceId={TraceId}",
                id, sw.ElapsedMilliseconds, HttpContext.TraceIdentifier);
            return StatusCode(500, new { success = false, message = "A database error occurred while cancelling the appointment." });
        }
    }

    // ------------------------------------------------------------------
    // PUT /api/appointment/{id}/reschedule  — body: { appointmentDate, reason }
    // ------------------------------------------------------------------
    [HttpPut("{id:int}/reschedule")]
    //[Authorize(Roles = "Admin,Doctor")]
    public async Task<IActionResult> Reschedule(int id, RescheduleAppointmentDto request)
    {
        var sw = Stopwatch.StartNew();
        _logger.LogInformation(
            "API Request: PUT /api/appointment/{AppointmentId}/reschedule — NewDate={NewDate}, TraceId={TraceId}",
            id, request.AppointmentDate, HttpContext.TraceIdentifier);
        try
        {
            var success = await _service.RescheduleAsync(id, request);
            if (!success)
            {
                _logger.LogWarning(
                    "API Error: PUT /api/appointment/{AppointmentId}/reschedule — 404 Not Found, ElapsedMs={ElapsedMs}, TraceId={TraceId}",
                    id, sw.ElapsedMilliseconds, HttpContext.TraceIdentifier);
                return NotFound(new { success = false, message = $"Appointment {id} was not found." });
            }

            _logger.LogInformation(
                "API Response: PUT /api/appointment/{AppointmentId}/reschedule — 204 No Content, ElapsedMs={ElapsedMs}, TraceId={TraceId}",
                id, sw.ElapsedMilliseconds, HttpContext.TraceIdentifier);
            return NoContent();
        }
        catch (SqlException ex) when (ex.Number is >= 50000 and < 51000)
        {
            // business rule raised by sp_Appointment_Reschedule (slot taken, appointment not editable, past time)
            _logger.LogWarning(
                "API Error: PUT /api/appointment/{AppointmentId}/reschedule — 409 Conflict, Reason={Reason}, ElapsedMs={ElapsedMs}, TraceId={TraceId}",
                id, ex.Message, sw.ElapsedMilliseconds, HttpContext.TraceIdentifier);
            return Conflict(new { success = false, message = ex.Message });
        }
        catch (SqlException ex)
        {
            _logger.LogError(ex,
                "API Error: PUT /api/appointment/{AppointmentId}/reschedule — database error, ElapsedMs={ElapsedMs}, TraceId={TraceId}",
                id, sw.ElapsedMilliseconds, HttpContext.TraceIdentifier);
            return StatusCode(500, new { success = false, message = "A database error occurred while rescheduling the appointment." });
        }
    }
}