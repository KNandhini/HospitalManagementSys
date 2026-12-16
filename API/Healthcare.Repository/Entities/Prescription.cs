namespace Healthcare.Repository.Entities;

// One row of tbl_Prescription (+ MedicineName joined from the medicine master)
public class Prescription
{
    public int PrescriptionId { get; set; }
    public int VisitId { get; set; }
    public int PatientId { get; set; }
    public int DoctorId { get; set; }
    public int MedicineId { get; set; }
    public string? MedicineName { get; set; }

    public string? Dosage { get; set; }
    public string? Route { get; set; }
    public string? Frequency { get; set; }
    public string? FoodInstruction { get; set; }
    public string? Duration { get; set; }
    public int? Quantity { get; set; }
    public string? SpecialInstructions { get; set; }

    public int? CreatedBy { get; set; }
    public DateTime CreatedDate { get; set; }
    public int? UpdatedBy { get; set; }
    public DateTime? UpdatedDate { get; set; }
    public int? ConsultationId { get; set; }
}