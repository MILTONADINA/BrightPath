//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/date.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'alumni_event_model_list_item_response_dto.g.dart';

/// AlumniEventModelListItemResponseDto
///
/// Properties:
/// * [id]
/// * [organizationId]
/// * [modelState]
/// * [currentVersion]
/// * [publishedVersion]
/// * [eventName]
/// * [eventDate] - School-local event date
@BuiltValue()
abstract class AlumniEventModelListItemResponseDto
    implements
        Built<
          AlumniEventModelListItemResponseDto,
          AlumniEventModelListItemResponseDtoBuilder
        > {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'organization_id')
  String? get organizationId;

  @BuiltValueField(wireName: r'model_state')
  String? get modelState;

  @BuiltValueField(wireName: r'current_version')
  num? get currentVersion;

  @BuiltValueField(wireName: r'published_version')
  num? get publishedVersion;

  @BuiltValueField(wireName: r'event_name')
  String get eventName;

  /// School-local event date
  @BuiltValueField(wireName: r'event_date')
  Date get eventDate;

  AlumniEventModelListItemResponseDto._();

  factory AlumniEventModelListItemResponseDto([
    void updates(AlumniEventModelListItemResponseDtoBuilder b),
  ]) = _$AlumniEventModelListItemResponseDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(AlumniEventModelListItemResponseDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<AlumniEventModelListItemResponseDto> get serializer =>
      _$AlumniEventModelListItemResponseDtoSerializer();
}

class _$AlumniEventModelListItemResponseDtoSerializer
    implements PrimitiveSerializer<AlumniEventModelListItemResponseDto> {
  @override
  final Iterable<Type> types = const [
    AlumniEventModelListItemResponseDto,
    _$AlumniEventModelListItemResponseDto,
  ];

  @override
  final String wireName = r'AlumniEventModelListItemResponseDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    AlumniEventModelListItemResponseDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    yield r'organization_id';
    yield object.organizationId == null
        ? null
        : serializers.serialize(
            object.organizationId,
            specifiedType: const FullType.nullable(String),
          );
    yield r'model_state';
    yield object.modelState == null
        ? null
        : serializers.serialize(
            object.modelState,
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
    yield r'event_name';
    yield serializers.serialize(
      object.eventName,
      specifiedType: const FullType(String),
    );
    yield r'event_date';
    yield serializers.serialize(
      object.eventDate,
      specifiedType: const FullType(Date),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    AlumniEventModelListItemResponseDto object, {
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
    required AlumniEventModelListItemResponseDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.id = valueDes;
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
        case r'model_state':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.modelState = valueDes;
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
        case r'event_name':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.eventName = valueDes;
          break;
        case r'event_date':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(Date),
                  )
                  as Date;
          result.eventDate = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  AlumniEventModelListItemResponseDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = AlumniEventModelListItemResponseDtoBuilder();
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
