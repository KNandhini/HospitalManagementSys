using System;
using System.ComponentModel.DataAnnotations;

namespace Healthcare.DTOs.Prescription;

public class PrescriptionDto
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

// body of POST api/prescription
public class CreatePrescriptionDto
{
    [Range(1, int.MaxValue)] public int VisitId { get; set; }
    [Range(1, int.MaxValue)] public int PatientId { get; set; }
    [Range(1, int.MaxValue)] public int DoctorId { get; set; }
    [Range(1, int.MaxValue)] public int MedicineId { get; set; }

    [StringLength(50)] public string? Dosage { get; set; }
    [StringLength(30)] public string? Route { get; set; } = "Oral";
    [StringLength(50)] public string? Frequency { get; set; }
    [StringLength(50)] public string? FoodInstruction { get; set; }
    [StringLength(50)] public string? Duration { get; set; }
    [Range(1, int.MaxValue)] public int? Quantity { get; set; }
    [StringLength(500)] public string? SpecialInstructions { get; set; }
    public int? ConsultationId { get; set; }
}

// body of PUT api/prescription/{id}  (patient, doctor and visit cannot be changed)
public class UpdatePrescriptionDto
{
    [Range(1, int.MaxValue)] public int MedicineId { get; set; }

    [StringLength(50)] public string? Dosage { get; set; }
    [StringLength(30)] public string? Route { get; set; } = "Oral";
    [StringLength(50)] public string? Frequency { get; set; }
    [StringLength(50)] public string? FoodInstruction { get; set; }
    [StringLength(50)] public string? Duration { get; set; }
    [Range(1, int.MaxValue)] public int? Quantity { get; set; }
    [StringLength(500)] public string? SpecialInstructions { get; set; }
    public int? ConsultationId { get; set; }
}