//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'alumni_service_contribution_schedule_dto.g.dart';

/// AlumniServiceContributionScheduleDto
///
/// Properties:
/// * [intentId] - Logical mutation id (replay returns the committed fact)
/// * [organizationId] - Leaf school (ADR-006) of the contribution
/// * [scheduledAt] - Agreed session instant (UTC, ISO 8601)
@BuiltValue()
abstract class AlumniServiceContributionScheduleDto
    implements
        Built<
          AlumniServiceContributionScheduleDto,
          AlumniServiceContributionScheduleDtoBuilder
        > {
  /// Logical mutation id (replay returns the committed fact)
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  /// Leaf school (ADR-006) of the contribution
  @BuiltValueField(wireName: r'organization_id')
  String get organizationId;

  /// Agreed session instant (UTC, ISO 8601)
  @BuiltValueField(wireName: r'scheduled_at')
  DateTime get scheduledAt;

  AlumniServiceContributionScheduleDto._();

  factory AlumniServiceContributionScheduleDto([
    void updates(AlumniServiceContributionScheduleDtoBuilder b),
  ]) = _$AlumniServiceContributionScheduleDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(AlumniServiceContributionScheduleDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<AlumniServiceContributionScheduleDto> get serializer =>
      _$AlumniServiceContributionScheduleDtoSerializer();
}

class _$AlumniServiceContributionScheduleDtoSerializer
    implements PrimitiveSerializer<AlumniServiceContributionScheduleDto> {
  @override
  final Iterable<Type> types = const [
    AlumniServiceContributionScheduleDto,
    _$AlumniServiceContributionScheduleDto,
  ];

  @override
  final String wireName = r'AlumniServiceContributionScheduleDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    AlumniServiceContributionScheduleDto object, {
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
    yield r'scheduled_at';
    yield serializers.serialize(
      object.scheduledAt,
      specifiedType: const FullType(DateTime),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    AlumniServiceContributionScheduleDto object, {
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
    required AlumniServiceContributionScheduleDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'intent_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.intentId = valueDes;
          break;
        case r'organization_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.organizationId = valueDes;
          break;
        case r'scheduled_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(DateTime),
                  )
                  as DateTime;
          result.scheduledAt = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  AlumniServiceContributionScheduleDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = AlumniServiceContributionScheduleDtoBuilder();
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
