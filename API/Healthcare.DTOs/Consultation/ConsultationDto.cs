using System;
using System.ComponentModel.DataAnnotations;

namespace Healthcare.DTOs.Consultation;

public class ConsultationDto
{
    public int ConsultationId { get; set; }
    public int VisitId { get; set; }
    public int PatientId { get; set; }
    public int DoctorId { get; set; }

    public string? ChiefComplaint { get; set; }
    public int? ComplaintDurationValue { get; set; }
    public string? ComplaintDurationUnit { get; set; }
    public string? MedicalHistory { get; set; }

    public string? Diagnosis { get; set; }
    public string? DoctorNotes { get; set; }

    public DateTime? RevisitDate { get; set; }
    public string? FollowUpType { get; set; }
    public string? FollowUpInstructions { get; set; }

    public string Status { get; set; } = "Draft";

    public int? CreatedBy { get; set; }
    public DateTime CreatedDate { get; set; }
    public int? UpdatedBy { get; set; }
    public DateTime? UpdatedDate { get; set; }
}

// body of POST api/consultation
public class CreateConsultationDto
{
    [Range(1, int.MaxValue)] public int VisitId { get; set; }
    [Range(1, int.MaxValue)] public int PatientId { get; set; }
    [Range(1, int.MaxValue)] public int DoctorId { get; set; }

    [StringLength(1000)] public string? ChiefComplaint { get; set; }
    [Range(1, int.MaxValue)] public int? ComplaintDurationValue { get; set; }
    [StringLength(10)] public string? ComplaintDurationUnit { get; set; } = "days";
    [StringLength(2000)] public string? MedicalHistory { get; set; }

    [StringLength(1000)] public string? Diagnosis { get; set; }
    public string? DoctorNotes { get; set; }

    public DateTime? RevisitDate { get; set; }
    [StringLength(50)] public string? FollowUpType { get; set; }
    [StringLength(1000)] public string? FollowUpInstructions { get; set; }

    [RegularExpression("^(Draft|Completed)$", ErrorMessage = "Status must be Draft or Completed.")]
    public string Status { get; set; } = "Draft";
}

// body of PUT api/consultation/{id}  (visit, patient and doctor cannot be changed)
public class UpdateConsultationDto
{
    [StringLength(1000)] public string? ChiefComplaint { get; set; }
    [Range(1, int.MaxValue)] public int? ComplaintDurationValue { get; set; }
    [StringLength(10)] public string? ComplaintDurationUnit { get; set; } = "days";
    [StringLength(2000)] public string? MedicalHistory { get; set; }

    [StringLength(1000)] public string? Diagnosis { get; set; }
    public string? DoctorNotes { get; set; }

    public DateTime? RevisitDate { get; set; }
    [StringLength(50)] public string? FollowUpType { get; set; }
    [StringLength(1000)] public string? FollowUpInstructions { get; set; }

    [RegularExpression("^(Draft|Completed)$", ErrorMessage = "Status must be Draft or Completed.")]
    public string Status { get; set; } = "Draft";
}