namespace Healthcare.Repository.Entities;

// One row returned by sp_Visit_GetById / sp_Visit_Create.
// The visit columns come from dbo.tbl_Visits; the patient and doctor columns are joined in (read-only).
public class Visit
{
    // ── visit ──
    public int VisitId { get; set; }
    public string? VisitNumber { get; set; }
    public int AppointmentId { get; set; }
    public string Status { get; set; } = string.Empty;
    public DateTime VisitDate { get; set; }
    public string? Reason { get; set; }
    public string? Notes { get; set; }

    // ── patient (joined) ──
    public int PatientId { get; set; }
    public string FirstName { get; set; } = string.Empty;
    public string? LastName { get; set; }
    public string? PatientCode { get; set; }     // the patient's MRN
    public string? Gender { get; set; }
    public DateTime? DateOfBirth { get; set; }
    public string? MobileNumber { get; set; }

    // ── doctor (joined) ──
    public int DoctorId { get; set; }
    public string DoctorName { get; set; } = string.Empty;
    public string? DoctorSpecialization { get; set; }

    public DateTime? LastVisitDate { get; set; }
}
public class VisitVitalValue
{
    public int VitalMasterId { get; set; }
    public decimal VitalValue { get; set; }
}
public class VisitVital
{
    public int VitalMasterId { get; set; }
    public string VitalCode { get; set; } = string.Empty;
    public string VitalName { get; set; } = string.Empty;
    public string Unit { get; set; } = string.Empty;
    public byte DecimalPlaces { get; set; }
    public int SortOrder { get; set; }
    public decimal VitalValue { get; set; }
    public DateTime RecordedAt { get; set; }
    public string? RecordedBy { get; set; }
}