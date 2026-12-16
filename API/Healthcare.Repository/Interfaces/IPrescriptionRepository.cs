using Healthcare.Repository.Entities;

namespace Healthcare.Repository.Interfaces;

public interface IPrescriptionRepository
{
    Task<Prescription> InsertAsync(Prescription p, int? createdBy);
    Task<bool> UpdateAsync(int prescriptionId, Prescription p, int? updatedBy);
    Task<bool> DeleteAsync(int prescriptionId);
    Task<Prescription?> GetByIdAsync(int prescriptionId);
    Task<IEnumerable<Prescription>> GetByVisitAsync(int visitId);
    Task<IEnumerable<Prescription>> GetByConsultationAsync(int consultationId);   // NEW
    Task<IEnumerable<Prescription>> GetByPatientAsync(int patientId);
}