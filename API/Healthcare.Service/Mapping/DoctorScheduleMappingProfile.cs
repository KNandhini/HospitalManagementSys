using AutoMapper;
using Healthcare.DTOs.DoctorSchedule;
using Healthcare.Repository.Entities;

namespace Healthcare.Service.Mappings;

public class DoctorScheduleMappingProfile : Profile
{
    public DoctorScheduleMappingProfile()
    {
        // Weekly template
        CreateMap<ConfigSessionDto, DoctorConfiguration>();
        CreateMap<DoctorConfiguration, DoctorConfigurationResponseDto>();

        // Update Schedule popup: each session becomes a row to insert
        CreateMap<ScheduleSessionDto, DoctorSchedule>();

        // Block Calendar: BlockType -> EntryType, TimeFrom/TimeTo -> StartTime/EndTime
        CreateMap<CreateDoctorBlockDto, DoctorSchedule>()
            .ForMember(d => d.EntryType, o => o.MapFrom(s => s.BlockType))
            .ForMember(d => d.StartTime, o => o.MapFrom(s => s.TimeFrom))
            .ForMember(d => d.EndTime, o => o.MapFrom(s => s.TimeTo));

        CreateMap<DoctorBlockResult, DoctorBlockResultDto>();

        // Reads
        CreateMap<DoctorSchedule, DoctorScheduleChangeResponseDto>();
        CreateMap<DoctorDailySchedule, DoctorDailyScheduleDto>();
        CreateMap<AvailableSlot, AvailableSlotDto>();
    }
}