namespace Healthcare.Repository.Entities;

public class Investigation
{
    public int InvestigationId { get; set; }
    public int ConsultationId { get; set; }
    public int VisitId { get; set; }
    public int PatientId { get; set; }
    public int DoctorId { get; set; }
    public int TestId { get; set; }

    // from Tbl_TestMaster / category (read only)
    public string? TestCode { get; set; }
    public string? TestName { get; set; }
    public string? CategoryName { get; set; }

    public decimal Price { get; set; }
    public string Status { get; set; } = "Ordered";
    public bool IsTestDone { get; set; }
    public bool? IsTakenInHospital { get; set; }
    public string? ExternalLabName { get; set; }
    public string? Instructions { get; set; }

    public DateTime OrderedDate { get; set; }
    public DateTime? TestDate { get; set; }
    public DateTime? ResultDate { get; set; }
    public string? ResultValue { get; set; }
    public string? ResultNotes { get; set; }
    public string? ReportFilePath { get; set; }

    public int? CreatedBy { get; set; }
    public DateTime CreatedDate { get; set; }
    public int? UpdatedBy { get; set; }
    public DateTime? UpdatedDate { get; set; }
}