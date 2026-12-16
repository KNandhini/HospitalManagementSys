using AutoMapper;
using Healthcare.DTOs.Investigation;
using Healthcare.Repository.Entities;
using Healthcare.Repository.Interfaces;
using Healthcare.Service.Interfaces;
using Microsoft.Data.SqlClient;
using Microsoft.Extensions.Logging;

namespace Healthcare.Service.Services;

public class InvestigationService : IInvestigationService
{
    private readonly IInvestigationRepository _repo;
    private readonly IMapper _mapper;
    private readonly ILogger<InvestigationService> _logger;

    public InvestigationService(IInvestigationRepository repo, IMapper mapper, ILogger<InvestigationService> logger)
    {
        _repo = repo;
        _mapper = mapper;
        _logger = logger;
    }

    public async Task<IEnumerable<InvestigationDto>> CreateAsync(CreateInvestigationDto request, int? createdBy)
    {
        _logger.LogInformation(
            "InvestigationService.CreateAsync — ConsultationId={ConsultationId}, TestCount={TestCount}",
            request.ConsultationId, request.TestIds.Count);
        try
        {
            var rows = await _repo.InsertAsync(request.ConsultationId, request.TestIds, request.Instructions, createdBy);
            return _mapper.Map<IEnumerable<InvestigationDto>>(rows);
        }
        catch (SqlException ex)
        {
            _logger.LogError(ex, "InvestigationService.CreateAsync — failed for ConsultationId={ConsultationId}", request.ConsultationId);
            throw;
        }
    }

    public async Task<bool> UpdateAsync(int investigationId, UpdateInvestigationDto request, int? updatedBy)
    {
        _logger.LogInformation("InvestigationService.UpdateAsync — InvestigationId={InvestigationId}", investigationId);
        try
        {
            var updated = await _repo.UpdateAsync(investigationId, _mapper.Map<Investigation>(request), updatedBy);
            if (!updated)
                _logger.LogWarning("InvestigationService.UpdateAsync — InvestigationId={InvestigationId} not found", investigationId);
            return updated;
        }
        catch (SqlException ex)
        {
            _logger.LogError(ex, "InvestigationService.UpdateAsync — failed for InvestigationId={InvestigationId}", investigationId);
            throw;
        }
    }

    public async Task<string?> DeleteAsync(int investigationId, int? updatedBy)
    {
        _logger.LogInformation("InvestigationService.DeleteAsync — InvestigationId={InvestigationId}", investigationId);
        try
        {
            var action = await _repo.DeleteAsync(investigationId, updatedBy);
            if (action is null)
                _logger.LogWarning("InvestigationService.DeleteAsync — InvestigationId={InvestigationId} not found", investigationId);
            return action;
        }
        catch (SqlException ex)
        {
            _logger.LogError(ex, "InvestigationService.DeleteAsync — failed for InvestigationId={InvestigationId}", investigationId);
            throw;
        }
    }

    public async Task<InvestigationDto?> GetByIdAsync(int investigationId)
    {
        _logger.LogInformation("InvestigationService.GetByIdAsync — InvestigationId={InvestigationId}", investigationId);
        var row = await _repo.GetByIdAsync(investigationId);
        return row is null ? null : _mapper.Map<InvestigationDto>(row);
    }

    public async Task<IEnumerable<InvestigationDto>> GetByConsultationAsync(int consultationId, bool includeCancelled = false)
    {
        _logger.LogInformation("InvestigationService.GetByConsultationAsync — ConsultationId={ConsultationId}", consultationId);
        return _mapper.Map<IEnumerable<InvestigationDto>>(await _repo.GetByConsultationAsync(consultationId, includeCancelled));
    }

    public async Task<IEnumerable<InvestigationDto>> GetByVisitAsync(int visitId)
    {
        _logger.LogInformation("InvestigationService.GetByVisitAsync — VisitId={VisitId}", visitId);
        return _mapper.Map<IEnumerable<InvestigationDto>>(await _repo.GetByVisitAsync(visitId));
    }

    public async Task<IEnumerable<InvestigationDto>> GetByPatientAsync(int patientId)
    {
        _logger.LogInformation("InvestigationService.GetByPatientAsync — PatientId={PatientId}", patientId);
        return _mapper.Map<IEnumerable<InvestigationDto>>(await _repo.GetByPatientAsync(patientId));
    }
}