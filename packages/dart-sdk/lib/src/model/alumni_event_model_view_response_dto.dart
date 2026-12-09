//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/alumni_event_model_version_response_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'alumni_event_model_view_response_dto.g.dart';

/// AlumniEventModelViewResponseDto
///
/// Properties:
/// * [eventId]
/// * [organizationId]
/// * [state] - Event model state (DRAFT or PUBLISHED)
/// * [currentVersion]
/// * [publishedVersion]
/// * [version]
@BuiltValue()
abstract class AlumniEventModelViewResponseDto
    implements
        Built<
          AlumniEventModelViewResponseDto,
          AlumniEventModelViewResponseDtoBuilder
        > {
  @BuiltValueField(wireName: r'event_id')
  String get eventId;

  @BuiltValueField(wireName: r'organization_id')
  String? get organizationId;

  /// Event model state (DRAFT or PUBLISHED)
  @BuiltValueField(wireName: r'state')
  String? get state;

  @BuiltValueField(wireName: r'current_version')
  num? get currentVersion;

  @BuiltValueField(wireName: r'published_version')
  num? get publishedVersion;

  @BuiltValueField(wireName: r'version')
  AlumniEventModelVersionResponseDto? get version;

  AlumniEventModelViewResponseDto._();

  factory AlumniEventModelViewResponseDto([
    void updates(AlumniEventModelViewResponseDtoBuilder b),
  ]) = _$AlumniEventModelViewResponseDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(AlumniEventModelViewResponseDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<AlumniEventModelViewResponseDto> get serializer =>
      _$AlumniEventModelViewResponseDtoSerializer();
}

class _$AlumniEventModelViewResponseDtoSerializer
    implements PrimitiveSerializer<AlumniEventModelViewResponseDto> {
  @override
  final Iterable<Type> types = const [
    AlumniEventModelViewResponseDto,
    _$AlumniEventModelViewResponseDto,
  ];

  @override
  final String wireName = r'AlumniEventModelViewResponseDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    AlumniEventModelViewResponseDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'event_id';
    yield serializers.serialize(
      object.eventId,
      specifiedType: const FullType(String),
    );
    yield r'organization_id';
    yield object.organizationId == null
        ? null
        : serializers.serialize(
            object.organizationId,
            specifiedType: const FullType.nullable(String),
          );
    yield r'state';
    yield object.state == null
        ? null
        : serializers.serialize(
            object.state,
            specifiedType: const FullType.nullable(String),
          );
    yield r'current_version';
    yield object.currentVersion == null
        ? null
        : serializers.serialize(
            object.currentVersion,
            specifiedType: const FullType.nullable(num),
          );
    yield r'published_version';
    yield object.publishedVersion == null
        ? null
        : serializers.serialize(
            object.publishedVersion,
            specifiedType: const FullType.nullable(num),
          );
    yield r'version';
    yield object.version == null
        ? null
        : serializers.serialize(
            object.version,
            specifiedType: const FullType.nullable(
              AlumniEventModelVersionResponseDto,
            ),
          );
  }

  @override
  Object serialize(
    Serializers serializers,
    AlumniEventModelViewResponseDto object, {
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
    required AlumniEventModelViewResponseDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'event_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.eventId = valueDes;
          break;
        case r'organization_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.organizationId = valueDes;
          break;
        case r'state':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.state = valueDes;
          break;
        case r'current_version':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(num),
                  )
                  as num?;
          if (valueDes == null) continue;
          result.currentVersion = valueDes;
          break;
        case r'published_version':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(num),
                  )
                  as num?;
          if (valueDes == null) continue;
          result.publishedVersion = valueDes;
          break;
        case r'version':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(
                      AlumniEventModelVersionResponseDto,
                    ),
                  )
                  as AlumniEventModelVersionResponseDto?;
          if (valueDes == null) continue;
          result.version.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  AlumniEventModelViewResponseDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = AlumniEventModelViewResponseDtoBuilder();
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
