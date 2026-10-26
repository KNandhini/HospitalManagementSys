using AutoMapper;
using Healthcare.DTOs.VitalMaster;
using Healthcare.Repository.Entities;

namespace Healthcare.Service.Mapping;

public class VitalMasterMappingProfile : Profile
{
    public VitalMasterMappingProfile()
    {
        // ── Create / Update: incoming DTO -> entity ──
        CreateMap<SaveVitalMasterDto, VitalMaster>()
            .ForMember(d => d.VitalMasterId, opt => opt.Ignore())   // set by the database / the route
            .ForMember(d => d.CreatedAt, opt => opt.Ignore())
            .ForMember(d => d.UpdatedAt, opt => opt.Ignore());

        // ── Entity -> outgoing response DTO ──
        CreateMap<VitalMaster, VitalMasterDto>();
    }
}