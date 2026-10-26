using AutoMapper;
using Healthcare.DTOs.VitalMaster;
using Healthcare.Repository.Entities;
using Healthcare.Repository.Interfaces;
using Healthcare.Service.Interfaces;
using Microsoft.Data.SqlClient;
using Microsoft.Extensions.Logging;

namespace Healthcare.Service.Services;

public class VitalMasterService : IVitalMasterService
{
    private readonly IVitalMasterRepository _repo;
    private readonly IMapper _mapper;
    private readonly ILogger<VitalMasterService> _logger;

    public VitalMasterService(IVitalMasterRepository repo, IMapper mapper, ILogger<VitalMasterService> logger)
    {
        _repo = repo;
        _mapper = mapper;
        _logger = logger;
    }

    public async Task<IEnumerable<VitalMasterDto>> GetAllAsync(bool activeOnly)
    {
        _logger.LogInformation("VitalMasterService.GetAllAsync — ActiveOnly={ActiveOnly}", activeOnly);
        var rows = await _repo.GetAllAsync(activeOnly);
        return _mapper.Map<IEnumerable<VitalMasterDto>>(rows);
    }

    public async Task<VitalMasterDto> CreateAsync(SaveVitalMasterDto request)
    {
        _logger.LogInformation("VitalMasterService.CreateAsync — starting create. VitalCode={VitalCode}", request.VitalCode);

        var entity = _mapper.Map<VitalMaster>(request);

        try
        {
            entity.VitalMasterId = await _repo.CreateAsync(entity);
            _logger.LogInformation("VitalMasterService.CreateAsync — success. VitalMasterId={VitalMasterId}", entity.VitalMasterId);
            return _mapper.Map<VitalMasterDto>(entity);
        }
        catch (SqlException ex)
        {
            _logger.LogError(ex, "VitalMasterService.CreateAsync — failed to create vital sign. VitalCode={VitalCode}", request.VitalCode);
            throw;
        }
    }

    public async Task<bool> UpdateAsync(int vitalMasterId, SaveVitalMasterDto request)
    {
        _logger.LogInformation("VitalMasterService.UpdateAsync — starting update. VitalMasterId={VitalMasterId}", vitalMasterId);

        var entity = _mapper.Map<VitalMaster>(request);
        entity.VitalMasterId = vitalMasterId;

        try
        {
            var success = await _repo.UpdateAsync(entity);
            if (!success)
                _logger.LogWarning("VitalMasterService.UpdateAsync — VitalMasterId={VitalMasterId} not found, no update applied", vitalMasterId);
            else
                _logger.LogInformation("VitalMasterService.UpdateAsync — success. VitalMasterId={VitalMasterId}", vitalMasterId);
            return success;
        }
        catch (SqlException ex)
        {
            _logger.LogError(ex, "VitalMasterService.UpdateAsync — failed to update VitalMasterId={VitalMasterId}", vitalMasterId);
            throw;
        }
    }

    public async Task<bool> DeleteAsync(int vitalMasterId)
    {
        _logger.LogInformation("VitalMasterService.DeleteAsync — deleting VitalMasterId={VitalMasterId}", vitalMasterId);

        try
        {
            var success = await _repo.DeleteAsync(vitalMasterId);
            if (!success)
                _logger.LogWarning("VitalMasterService.DeleteAsync — VitalMasterId={VitalMasterId} not found", vitalMasterId);
            return success;
        }
        catch (SqlException ex)
        {
            _logger.LogError(ex, "VitalMasterService.DeleteAsync — failed to delete VitalMasterId={VitalMasterId}", vitalMasterId);
            throw;
        }
    }
}