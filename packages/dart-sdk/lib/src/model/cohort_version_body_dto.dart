//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'cohort_version_body_dto.g.dart';

/// CohortVersionBodyDto
///
/// Properties:
/// * [intentId] - Client intent id; a retry with the same id is idempotent
/// * [organizationId] - School (organization) the cohort belongs to
/// * [calendarVersionId] - Published calendar version (the single academic period)
/// * [name] - Cohort name
/// * [levelCode] - Level code (letters, digits, _ or -)
/// * [capacity] - Seat capacity
@BuiltValue()
abstract class CohortVersionBodyDto
    implements Built<CohortVersionBodyDto, CohortVersionBodyDtoBuilder> {
  /// Client intent id; a retry with the same id is idempotent
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  /// School (organization) the cohort belongs to
  @BuiltValueField(wireName: r'organization_id')
  String get organizationId;

  /// Published calendar version (the single academic period)
  @BuiltValueField(wireName: r'calendar_version_id')
  String get calendarVersionId;

  /// Cohort name
  @BuiltValueField(wireName: r'name')
  String get name;

  /// Level code (letters, digits, _ or -)
  @BuiltValueField(wireName: r'level_code')
  String get levelCode;

  /// Seat capacity
  @BuiltValueField(wireName: r'capacity')
  num get capacity;

  CohortVersionBodyDto._();

  factory CohortVersionBodyDto([void updates(CohortVersionBodyDtoBuilder b)]) =
      _$CohortVersionBodyDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(CohortVersionBodyDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<CohortVersionBodyDto> get serializer =>
      _$CohortVersionBodyDtoSerializer();
}

class _$CohortVersionBodyDtoSerializer
    implements PrimitiveSerializer<CohortVersionBodyDto> {
  @override
  final Iterable<Type> types = const [
    CohortVersionBodyDto,
    _$CohortVersionBodyDto,
  ];

  @override
  final String wireName = r'CohortVersionBodyDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    CohortVersionBodyDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'organization_id';
    yield serializers.serialize(
      object.organizationId,
      specifiedType: const FullType(String),
    );
    yield r'calendar_version_id';
    yield serializers.serialize(
      object.calendarVersionId,
      specifiedType: const FullType(String),
    );
    yield r'name';
    yield serializers.serialize(
      object.name,
      specifiedType: const FullType(String),
    );
    yield r'level_code';
    yield serializers.serialize(
      object.levelCode,
      specifiedType: const FullType(String),
    );
    yield r'capacity';
    yield serializers.serialize(
      object.capacity,
      specifiedType: const FullType(num),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    CohortVersionBodyDto object, {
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
    required CohortVersionBodyDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'intent_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.intentId = valueDes;
          break;
        case r'organization_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.organizationId = valueDes;
          break;
        case r'calendar_version_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.calendarVersionId = valueDes;
          break;
        case r'name':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.name = valueDes;
          break;
        case r'level_code':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.levelCode = valueDes;
          break;
        case r'capacity':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(num),
          ) as num;
          result.capacity = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  CohortVersionBodyDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = CohortVersionBodyDtoBuilder();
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
