using AutoMapper;
using Healthcare.DTOs.Visit;
using Healthcare.Repository.Entities;

namespace Healthcare.Service.Mapping;

public class VisitMappingProfile : Profile
{
    public VisitMappingProfile()
    {
        // ── Entity -> outgoing DTOs ──

        // returned after a visit is created (only the id and the readable number)
        CreateMap<Visit, VisitCreatedDto>()
            .ForMember(d => d.VisitNumber, opt => opt.MapFrom(s => s.VisitNumber ?? string.Empty));

        // full report row: visit + patient + doctor
        CreateMap<Visit, VisitDetailDto>();

        // latest reading of one vital sign
        CreateMap<VisitVital, VisitVitalDto>();

        // ── Incoming DTO -> entity ──

        // { vitalMasterId, value }  ->  { VitalMasterId, VitalValue }
        CreateMap<VitalEntryDto, VisitVitalValue>()
            .ForMember(d => d.VitalValue, opt => opt.MapFrom(s => s.Value));
    }
}