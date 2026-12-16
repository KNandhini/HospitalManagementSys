using AutoMapper;
using Healthcare.DTOs.Prescription;
using Healthcare.Repository.Entities;
using Healthcare.Repository.Interfaces;
using Healthcare.Service.Interfaces;
using Microsoft.Data.SqlClient;
using Microsoft.Extensions.Logging;

namespace Healthcare.Service.Services;

public class PrescriptionService : IPrescriptionService
{
    private readonly IPrescriptionRepository _repo;
    private readonly IMapper _mapper;
    private readonly ILogger<PrescriptionService> _logger;

    public PrescriptionService(IPrescriptionRepository repo, IMapper mapper, ILogger<PrescriptionService> logger)
    {
        _repo = repo;
        _mapper = mapper;
        _logger = logger;
    }

    public async Task<PrescriptionDto> CreateAsync(CreatePrescriptionDto request, int? createdBy)
    {
        _logger.LogInformation(
            "PrescriptionService.CreateAsync — VisitId={VisitId}, ConsultationId={ConsultationId}, PatientId={PatientId}, DoctorId={DoctorId}, MedicineId={MedicineId}",
            request.VisitId, request.ConsultationId, request.PatientId, request.DoctorId, request.MedicineId);
        try
        {
            var created = await _repo.InsertAsync(_mapper.Map<Prescription>(request), createdBy);
            return _mapper.Map<PrescriptionDto>(created);
        }
        catch (SqlException ex)
        {
            _logger.LogError(ex, "PrescriptionService.CreateAsync — failed for VisitId={VisitId}", request.VisitId);
            throw;
        }
    }

    public async Task<bool> UpdateAsync(int prescriptionId, UpdatePrescriptionDto request, int? updatedBy)
    {
        _logger.LogInformation("PrescriptionService.UpdateAsync — PrescriptionId={PrescriptionId}", prescriptionId);
        try
        {
            var updated = await _repo.UpdateAsync(prescriptionId, _mapper.Map<Prescription>(request), updatedBy);
            if (!updated)
                _logger.LogWarning("PrescriptionService.UpdateAsync — PrescriptionId={PrescriptionId} not found", prescriptionId);
            return updated;
        }
        catch (SqlException ex)
        {
            _logger.LogError(ex, "PrescriptionService.UpdateAsync — failed for PrescriptionId={PrescriptionId}", prescriptionId);
            throw;
        }
    }

    public async Task<bool> DeleteAsync(int prescriptionId)
    {
        _logger.LogInformation("PrescriptionService.DeleteAsync — PrescriptionId={PrescriptionId}", prescriptionId);
        try
        {
            var deleted = await _repo.DeleteAsync(prescriptionId);
            if (!deleted)
                _logger.LogWarning("PrescriptionService.DeleteAsync — PrescriptionId={PrescriptionId} not found", prescriptionId);
            return deleted;
        }
        catch (SqlException ex)
        {
            _logger.LogError(ex, "PrescriptionService.DeleteAsync — failed for PrescriptionId={PrescriptionId}", prescriptionId);
            throw;
        }
    }

    public async Task<PrescriptionDto?> GetByIdAsync(int prescriptionId)
    {
        _logger.LogInformation("PrescriptionService.GetByIdAsync — PrescriptionId={PrescriptionId}", prescriptionId);
        var row = await _repo.GetByIdAsync(prescriptionId);
        return row is null ? null : _mapper.Map<PrescriptionDto>(row);
    }

    public async Task<IEnumerable<PrescriptionDto>> GetByVisitAsync(int visitId)
    {
        _logger.LogInformation("PrescriptionService.GetByVisitAsync — VisitId={VisitId}", visitId);
        return _mapper.Map<IEnumerable<PrescriptionDto>>(await _repo.GetByVisitAsync(visitId));
    }

    // NEW
    public async Task<IEnumerable<PrescriptionDto>> GetByConsultationAsync(int consultationId)
    {
        _logger.LogInformation("PrescriptionService.GetByConsultationAsync — ConsultationId={ConsultationId}", consultationId);
        return _mapper.Map<IEnumerable<PrescriptionDto>>(await _repo.GetByConsultationAsync(consultationId));
    }

    public async Task<IEnumerable<PrescriptionDto>> GetByPatientAsync(int patientId)
    {
        _logger.LogInformation("PrescriptionService.GetByPatientAsync — PatientId={PatientId}", patientId);
        return _mapper.Map<IEnumerable<PrescriptionDto>>(await _repo.GetByPatientAsync(patientId));
    }
}