// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'serializers.dart';

// **************************************************************************
// BuiltValueGenerator
// **************************************************************************

Serializers _$serializers = (Serializers().toBuilder()
      ..add(AppRole.serializer)
      ..add(AttendanceCommitReadControllerCommitted200Response.serializer)
      ..add(AttendanceCommitViewDto.serializer)
      ..add(AttendanceCommitViewDtoStatusEnum.serializer)
      ..add(AttendanceConfiguredCommitControllerCommit201Response.serializer)
      ..add(BrightPathResponseMeta.serializer)
      ..add(CommitConfiguredSessionDto.serializer)
      ..add(CommitMarkDto.serializer)
      ..add(CommitMarkDtoStatusEnum.serializer)
      ..add(CommittedActorDto.serializer)
      ..add(CommittedMarkHistoryEntryDto.serializer)
      ..add(CommittedMarkHistoryEntryDtoStatusEnum.serializer)
      ..add(CommittedMarkVersionDto.serializer)
      ..add(CommittedMarkVersionDtoCommittedStatusEnum.serializer)
      ..add(CommittedMarkVersionDtoCurrentStatusEnum.serializer)
      ..add(CommittedMarkVersionPageDto.serializer)
      ..add(CommittedMarkVersionPageDtoPaginationEnum.serializer)
      ..add(CommittedMarkVersionPageDtoPagingModeEnum.serializer)
      ..add(CommittedSessionViewDto.serializer)
      ..add(CommittedSessionViewDtoPaginationEnum.serializer)
      ..add(CommittedSessionViewDtoStatusEnum.serializer)
      ..add(CreateGradeDto.serializer)
      ..add(EventFeedItemDto.serializer)
      ..add(EventFeedItemDtoTypeEnum.serializer)
      ..add(EventFeedResponseDto.serializer)
      ..add(EventFeedResponseDtoPaginationEnum.serializer)
      ..add(EventsControllerList200Response.serializer)
      ..add(NativeBindDto.serializer)
      ..add(NativeBindDtoProtocolVersionEnum.serializer)
      ..add(NativeBindResponseDto.serializer)
      ..add(NativeCaptureLeaseDto.serializer)
      ..add(NativeCaptureLeaseDtoStateEnum.serializer)
      ..add(NativeLogoutDto.serializer)
      ..add(NativeRevocationDto.serializer)
      ..add(NativeRevocationResponseDto.serializer)
      ..add(NativeRevocationResponseDtoProviderRevocationEnum.serializer)
      ..add(NativeRevocationResponseDtoStatusEnum.serializer)
      ..add(NativeSessionControllerBind200Response.serializer)
      ..add(NativeSessionControllerLogout200Response.serializer)
      ..add(PageMetaDto.serializer)
      ..addBuilderFactory(
          const FullType(BuiltList, const [const FullType(CommitMarkDto)]),
          () => ListBuilder<CommitMarkDto>())
      ..addBuilderFactory(
          const FullType(
              BuiltList, const [const FullType(CommittedMarkHistoryEntryDto)]),
          () => ListBuilder<CommittedMarkHistoryEntryDto>())
      ..addBuilderFactory(
          const FullType(
              BuiltList, const [const FullType(CommittedMarkVersionDto)]),
          () => ListBuilder<CommittedMarkVersionDto>())
      ..addBuilderFactory(
          const FullType(BuiltList, const [const FullType(EventFeedItemDto)]),
          () => ListBuilder<EventFeedItemDto>())
      ..addBuilderFactory(
          const FullType(BuiltMap, const [
            const FullType(String),
            const FullType.nullable(JsonObject)
          ]),
          () => MapBuilder<String, JsonObject?>()))
    .build();

// ignore_for_file: deprecated_member_use_from_same_package,type=lint
