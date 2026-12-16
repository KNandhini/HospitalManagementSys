using System.ComponentModel.DataAnnotations;

namespace Healthcare.DTOs.Investigation;

// outgoing
public class InvestigationDto
{
    public int InvestigationId { get; set; }
    public int ConsultationId { get; set; }
    public int VisitId { get; set; }
    public int PatientId { get; set; }
    public int DoctorId { get; set; }
    public int TestId { get; set; }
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

// POST: doctor selects one or more tests in the modal
public class CreateInvestigationDto
{
    [Range(1, int.MaxValue)]
    public int ConsultationId { get; set; }

    [Required, MinLength(1, ErrorMessage = "Select at least one test.")]
    public List<int> TestIds { get; set; } = new();

    [StringLength(300)]
    public string? Instructions { get; set; }
}

// PUT: reception / lab. Send only what changed.
public class UpdateInvestigationDto
{
    [RegularExpression("^(Ordered|SampleCollected|Completed|Cancelled)$",
        ErrorMessage = "Status must be Ordered, SampleCollected, Completed or Cancelled.")]
    public string? Status { get; set; }

    public bool? IsTakenInHospital { get; set; }

    [StringLength(100)] public string? ExternalLabName { get; set; }
    [StringLength(300)] public string? Instructions { get; set; }
    public DateTime? TestDate { get; set; }
    public DateTime? ResultDate { get; set; }
    [StringLength(100)] public string? ResultValue { get; set; }
    [StringLength(500)] public string? ResultNotes { get; set; }
    [StringLength(300)] public string? ReportFilePath { get; set; }
}