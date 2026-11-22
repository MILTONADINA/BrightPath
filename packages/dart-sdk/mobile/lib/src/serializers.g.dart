// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'serializers.dart';

// **************************************************************************
// BuiltValueGenerator
// **************************************************************************

Serializers _$serializers = (Serializers().toBuilder()
      ..add(AppRole.serializer)
      ..add(BrightPathResponseMeta.serializer)
      ..add(CommitConfiguredSessionDto.serializer)
      ..add(CommitMarkDto.serializer)
      ..add(CommitMarkDtoStatusEnum.serializer)
      ..add(CreateGradeDto.serializer)
      ..add(EventFeedItemDto.serializer)
      ..add(EventFeedItemDtoTypeEnum.serializer)
      ..add(EventFeedResponseDto.serializer)
      ..add(EventsControllerList200Response.serializer)
      ..addBuilderFactory(
          const FullType(BuiltList, const [const FullType(CommitMarkDto)]),
          () => ListBuilder<CommitMarkDto>())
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
