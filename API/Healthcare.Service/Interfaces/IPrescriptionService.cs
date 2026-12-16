using Healthcare.DTOs.Prescription;

namespace Healthcare.Service.Interfaces;

public interface IPrescriptionService
{
    Task<PrescriptionDto> CreateAsync(CreatePrescriptionDto request, int? createdBy);
    Task<bool> UpdateAsync(int prescriptionId, UpdatePrescriptionDto request, int? updatedBy);
    Task<bool> DeleteAsync(int prescriptionId);
    Task<PrescriptionDto?> GetByIdAsync(int prescriptionId);
    Task<IEnumerable<PrescriptionDto>> GetByVisitAsync(int visitId);
    Task<IEnumerable<PrescriptionDto>> GetByConsultationAsync(int consultationId);   // NEW
    Task<IEnumerable<PrescriptionDto>> GetByPatientAsync(int patientId);
}