namespace Healthcare.Repository.Entities;

public class Appointment
{
    public int AppointmentId { get; set; }
    public int PatientId { get; set; }
    public int DoctorId { get; set; }
    public DateTime AppointmentDate { get; set; }
    public TimeSpan AppointmentTime { get; set; }
    public string Status { get; set; } = "Scheduled";
    public string? Reason { get; set; }

    // Filled by the search / get procedures (joined columns)
    public string? PatientName { get; set; }
    public string? MRN { get; set; }
    public string? DoctorName { get; set; }
}