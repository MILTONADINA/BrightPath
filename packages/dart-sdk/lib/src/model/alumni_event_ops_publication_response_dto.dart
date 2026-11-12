//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'alumni_event_ops_publication_response_dto.g.dart';

/// AlumniEventOpsPublicationResponseDto
///
/// Properties:
/// * [publicationId]
/// * [eventId]
/// * [eventVersion]
/// * [state]
/// * [audienceSize] - Server-derived recipients queued for invitation
/// * [capacity] - Registration capacity from the approved event version
/// * [windowStart]
/// * [windowEnd]
/// * [publishedAt]
@BuiltValue()
abstract class AlumniEventOpsPublicationResponseDto
    implements
        Built<
          AlumniEventOpsPublicationResponseDto,
          AlumniEventOpsPublicationResponseDtoBuilder
        > {
  @BuiltValueField(wireName: r'publication_id')
  String get publicationId;

  @BuiltValueField(wireName: r'event_id')
  String get eventId;

  @BuiltValueField(wireName: r'event_version')
  num get eventVersion;

  @BuiltValueField(wireName: r'state')
  AlumniEventOpsPublicationResponseDtoStateEnum get state;
  // enum stateEnum {  PUBLISHED,  SUPERSEDED,  };

  /// Server-derived recipients queued for invitation
  @BuiltValueField(wireName: r'audience_size')
  num get audienceSize;

  /// Registration capacity from the approved event version
  @BuiltValueField(wireName: r'capacity')
  num get capacity;

  @BuiltValueField(wireName: r'window_start')
  DateTime get windowStart;

  @BuiltValueField(wireName: r'window_end')
  DateTime get windowEnd;

  @BuiltValueField(wireName: r'published_at')
  DateTime get publishedAt;

  AlumniEventOpsPublicationResponseDto._();

  factory AlumniEventOpsPublicationResponseDto([
    void updates(AlumniEventOpsPublicationResponseDtoBuilder b),
  ]) = _$AlumniEventOpsPublicationResponseDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(AlumniEventOpsPublicationResponseDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<AlumniEventOpsPublicationResponseDto> get serializer =>
      _$AlumniEventOpsPublicationResponseDtoSerializer();
}

class _$AlumniEventOpsPublicationResponseDtoSerializer
    implements PrimitiveSerializer<AlumniEventOpsPublicationResponseDto> {
  @override
  final Iterable<Type> types = const [
    AlumniEventOpsPublicationResponseDto,
    _$AlumniEventOpsPublicationResponseDto,
  ];

  @override
  final String wireName = r'AlumniEventOpsPublicationResponseDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    AlumniEventOpsPublicationResponseDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'publication_id';
    yield serializers.serialize(
      object.publicationId,
      specifiedType: const FullType(String),
    );
    yield r'event_id';
    yield serializers.serialize(
      object.eventId,
      specifiedType: const FullType(String),
    );
    yield r'event_version';
    yield serializers.serialize(
      object.eventVersion,
      specifiedType: const FullType(num),
    );
    yield r'state';
    yield serializers.serialize(
      object.state,
      specifiedType: const FullType(
        AlumniEventOpsPublicationResponseDtoStateEnum,
      ),
    );
    yield r'audience_size';
    yield serializers.serialize(
      object.audienceSize,
      specifiedType: const FullType(num),
    );
    yield r'capacity';
    yield serializers.serialize(
      object.capacity,
      specifiedType: const FullType(num),
    );
    yield r'window_start';
    yield serializers.serialize(
      object.windowStart,
      specifiedType: const FullType(DateTime),
    );
    yield r'window_end';
    yield serializers.serialize(
      object.windowEnd,
      specifiedType: const FullType(DateTime),
    );
    yield r'published_at';
    yield serializers.serialize(
      object.publishedAt,
      specifiedType: const FullType(DateTime),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    AlumniEventOpsPublicationResponseDto object, {
    FullType specifiedType = FullType.unspecified,
  }) {
    return _serializeProperties(
      serializers,
      object,
      specifiedType: specifiedType,
    ).toList();
  }

  void _deserializeProperties(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
    required List<Object?> serializedList,
    required AlumniEventOpsPublicationResponseDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'publication_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.publicationId = valueDes;
          break;
        case r'event_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.eventId = valueDes;
          break;
        case r'event_version':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(num),
          ) as num;
          result.eventVersion = valueDes;
          break;
        case r'state':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(
              AlumniEventOpsPublicationResponseDtoStateEnum,
            ),
          ) as AlumniEventOpsPublicationResponseDtoStateEnum;
          result.state = valueDes;
          break;
        case r'audience_size':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(num),
          ) as num;
          result.audienceSize = valueDes;
          break;
        case r'capacity':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(num),
          ) as num;
          result.capacity = valueDes;
          break;
        case r'window_start':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(DateTime),
          ) as DateTime;
          result.windowStart = valueDes;
          break;
        case r'window_end':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(DateTime),
          ) as DateTime;
          result.windowEnd = valueDes;
          break;
        case r'published_at':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(DateTime),
          ) as DateTime;
          result.publishedAt = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  AlumniEventOpsPublicationResponseDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = AlumniEventOpsPublicationResponseDtoBuilder();
    final serializedList = (serialized as Iterable<Object?>).toList();
    final unhandled = <Object?>[];
    _deserializeProperties(
      serializers,
      serialized,
      specifiedType: specifiedType,
      serializedList: serializedList,
      unhandled: unhandled,
      result: result,
    );
    return result.build();
  }
}

class AlumniEventOpsPublicationResponseDtoStateEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'PUBLISHED')
  static const AlumniEventOpsPublicationResponseDtoStateEnum PUBLISHED =
      _$alumniEventOpsPublicationResponseDtoStateEnum_PUBLISHED;
  @BuiltValueEnumConst(wireName: r'SUPERSEDED')
  static const AlumniEventOpsPublicationResponseDtoStateEnum SUPERSEDED =
      _$alumniEventOpsPublicationResponseDtoStateEnum_SUPERSEDED;

  static Serializer<AlumniEventOpsPublicationResponseDtoStateEnum>
  get serializer => _$alumniEventOpsPublicationResponseDtoStateEnumSerializer;

  const AlumniEventOpsPublicationResponseDtoStateEnum._(String name)
    : super(name);

  static BuiltSet<AlumniEventOpsPublicationResponseDtoStateEnum> get values =>
      _$alumniEventOpsPublicationResponseDtoStateEnumValues;
  static AlumniEventOpsPublicationResponseDtoStateEnum valueOf(String name) =>
      _$alumniEventOpsPublicationResponseDtoStateEnumValueOf(name);
}
