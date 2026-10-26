using System.ComponentModel.DataAnnotations;

namespace Healthcare.DTOs.Visit;

public class CreateVisitDto
{
    [Range(1, int.MaxValue)]
    public int AppointmentId { get; set; }
}

public class VisitCreatedDto
{
    public int VisitId { get; set; }
    public string VisitNumber { get; set; } = string.Empty;
}

// One flat row: visit + patient + doctor.
// Column aliases in sp_Visit_GetById match these property names.
// Vital signs are loaded separately from api/visit/{id}/vitals.
public class VisitDetailDto
{
    public int VisitId { get; set; }
    public string? VisitNumber { get; set; }
    public int AppointmentId { get; set; }
    public string Status { get; set; } = string.Empty;
    public DateTime VisitDate { get; set; }
    public string? Reason { get; set; }
    public string? Notes { get; set; }

    public int PatientId { get; set; }
    public string FirstName { get; set; } = string.Empty;
    public string? LastName { get; set; }
    public string? PatientCode { get; set; }     // the patient's MRN
    public string? Gender { get; set; }
    public DateTime? DateOfBirth { get; set; }
    public string? MobileNumber { get; set; }

    public int DoctorId { get; set; }
    public string DoctorName { get; set; } = string.Empty;
    public string? DoctorSpecialization { get; set; }

    public DateTime? LastVisitDate { get; set; }
}

// the latest reading of one vital sign for a visit
public class VisitVitalDto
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

public class VitalEntryDto
{
    [Range(1, int.MaxValue)] public int VitalMasterId { get; set; }
    public decimal Value { get; set; }
}

// body of PUT api/visit/{id}/vitals:  { "vitals": [ { "vitalMasterId": 1, "value": 98.6 } ] }
public class SaveVisitVitalsDto
{
    [Required, MinLength(1)] public List<VitalEntryDto> Vitals { get; set; } = new();
}