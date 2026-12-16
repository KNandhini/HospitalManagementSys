using AutoMapper;
using Healthcare.DTOs.Consultation;
using Healthcare.Repository.Entities;
using Healthcare.Repository.Interfaces;
using Healthcare.Service.Interfaces;
using Microsoft.Data.SqlClient;
using Microsoft.Extensions.Logging;

namespace Healthcare.Service.Services;

public class ConsultationService : IConsultationService
{
    private readonly IConsultationRepository _repo;
    private readonly IMapper _mapper;
    private readonly ILogger<ConsultationService> _logger;

    public ConsultationService(IConsultationRepository repo, IMapper mapper, ILogger<ConsultationService> logger)
    {
        _repo = repo;
        _mapper = mapper;
        _logger = logger;
    }

    public async Task<ConsultationDto> CreateAsync(CreateConsultationDto request, int? createdBy)
    {
        _logger.LogInformation(
            "ConsultationService.CreateAsync — VisitId={VisitId}, PatientId={PatientId}, DoctorId={DoctorId}",
            request.VisitId, request.PatientId, request.DoctorId);
        try
        {
            var created = await _repo.InsertAsync(_mapper.Map<Consultation>(request), createdBy);
            return _mapper.Map<ConsultationDto>(created);
        }
        catch (SqlException ex)
        {
            _logger.LogError(ex, "ConsultationService.CreateAsync — failed for VisitId={VisitId}", request.VisitId);
            throw;
        }
    }

    public async Task<bool> UpdateAsync(int consultationId, UpdateConsultationDto request, int? updatedBy)
    {
        _logger.LogInformation("ConsultationService.UpdateAsync — ConsultationId={ConsultationId}", consultationId);
        try
        {
            var updated = await _repo.UpdateAsync(consultationId, _mapper.Map<Consultation>(request), updatedBy);
            if (!updated)
                _logger.LogWarning("ConsultationService.UpdateAsync — ConsultationId={ConsultationId} not found", consultationId);
            return updated;
        }
        catch (SqlException ex)
        {
            _logger.LogError(ex, "ConsultationService.UpdateAsync — failed for ConsultationId={ConsultationId}", consultationId);
            throw;
        }
    }

    public async Task<bool> DeleteAsync(int consultationId)
    {
        _logger.LogInformation("ConsultationService.DeleteAsync — ConsultationId={ConsultationId}", consultationId);
        try
        {
            var deleted = await _repo.DeleteAsync(consultationId);
            if (!deleted)
                _logger.LogWarning("ConsultationService.DeleteAsync — ConsultationId={ConsultationId} not found", consultationId);
            return deleted;
        }
        catch (SqlException ex)
        {
            _logger.LogError(ex, "ConsultationService.DeleteAsync — failed for ConsultationId={ConsultationId}", consultationId);
            throw;
        }
    }

    public async Task<ConsultationDto?> GetByIdAsync(int consultationId)
    {
        _logger.LogInformation("ConsultationService.GetByIdAsync — ConsultationId={ConsultationId}", consultationId);
        var row = await _repo.GetByIdAsync(consultationId);
        return row is null ? null : _mapper.Map<ConsultationDto>(row);
    }

    public async Task<ConsultationDto?> GetByVisitAsync(int visitId)
    {
        _logger.LogInformation("ConsultationService.GetByVisitAsync — VisitId={VisitId}", visitId);
        var row = await _repo.GetByVisitAsync(visitId);
        return row is null ? null : _mapper.Map<ConsultationDto>(row);
    }

    public async Task<IEnumerable<ConsultationDto>> GetByPatientAsync(int patientId)
    {
        _logger.LogInformation("ConsultationService.GetByPatientAsync — PatientId={PatientId}", patientId);
        return _mapper.Map<IEnumerable<ConsultationDto>>(await _repo.GetByPatientAsync(patientId));
    }
}