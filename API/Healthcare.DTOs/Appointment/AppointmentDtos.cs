namespace Healthcare.DTOs.Appointment;

public class AppointmentSearchRequestDto
{
    public string? Query { get; set; }          // patient name, MRN or doctor name
    public int? DoctorId { get; set; }
    public string? Status { get; set; }         // Scheduled, Completed, Cancelled...
    public DateTime? DateFrom { get; set; }
    public DateTime? DateTo { get; set; }
}

public class AppointmentSearchResultDto
{
    public int AppointmentId { get; set; }
    public int PatientId { get; set; }
    public string PatientName { get; set; } = string.Empty;
    public string? MRN { get; set; }
    public int DoctorId { get; set; }
    public string DoctorName { get; set; } = string.Empty;
    public DateTime AppointmentDate { get; set; }
    public TimeSpan AppointmentTime { get; set; }
    public string Status { get; set; } = string.Empty;
    public string? Reason { get; set; }
}

public class PatientSearchResultDto
{
    public int PatientId { get; set; }
    public string FirstName { get; set; } = string.Empty;
    public string? LastName { get; set; }
    public string? MobileNumber { get; set; }
    public string? MRN { get; set; }
    public string? Gender { get; set; }
    public DateTime? DateOfBirth { get; set; }
}


public class CreateAppointmentDto
{
    public int PatientId { get; set; }
    public int DoctorId { get; set; }
    public DateTime AppointmentDate { get; set; }
    public string? Reason { get; set; }
}

public class AppointmentResponseDto
{
    public int AppointmentId { get; set; }
    public int PatientId { get; set; }
    public int DoctorId { get; set; }
    public DateTime AppointmentDate { get; set; }
    public string Status { get; set; } = string.Empty;
    public string? Reason { get; set; }
}
public class RescheduleAppointmentDto
{
    public DateTime AppointmentDate { get; set; }   // date + time together, e.g. 2026-10-14T10:30:00
    public string? Reason { get; set; }
}