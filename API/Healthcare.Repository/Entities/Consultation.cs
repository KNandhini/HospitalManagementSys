namespace Healthcare.Repository.Entities;

// One row of tbl_Consultation
public class Consultation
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