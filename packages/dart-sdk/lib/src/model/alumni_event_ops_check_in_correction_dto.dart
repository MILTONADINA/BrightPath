//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'alumni_event_ops_check_in_correction_dto.g.dart';

/// AlumniEventOpsCheckInCorrectionDto
///
/// Properties:
/// * [intentId] - Logical mutation id (replay returns the committed fact)
/// * [organizationId] - Leaf school (ADR-006)
/// * [occurredAt] - Corrected observation instant (UTC)
/// * [reason] - Why the evidence is corrected
@BuiltValue()
abstract class AlumniEventOpsCheckInCorrectionDto
    implements
        Built<
          AlumniEventOpsCheckInCorrectionDto,
          AlumniEventOpsCheckInCorrectionDtoBuilder
        > {
  /// Logical mutation id (replay returns the committed fact)
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  /// Leaf school (ADR-006)
  @BuiltValueField(wireName: r'organization_id')
  String get organizationId;

  /// Corrected observation instant (UTC)
  @BuiltValueField(wireName: r'occurred_at')
  DateTime get occurredAt;

  /// Why the evidence is corrected
  @BuiltValueField(wireName: r'reason')
  String get reason;

  AlumniEventOpsCheckInCorrectionDto._();

  factory AlumniEventOpsCheckInCorrectionDto([
    void updates(AlumniEventOpsCheckInCorrectionDtoBuilder b),
  ]) = _$AlumniEventOpsCheckInCorrectionDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(AlumniEventOpsCheckInCorrectionDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<AlumniEventOpsCheckInCorrectionDto> get serializer =>
      _$AlumniEventOpsCheckInCorrectionDtoSerializer();
}

class _$AlumniEventOpsCheckInCorrectionDtoSerializer
    implements PrimitiveSerializer<AlumniEventOpsCheckInCorrectionDto> {
  @override
  final Iterable<Type> types = const [
    AlumniEventOpsCheckInCorrectionDto,
    _$AlumniEventOpsCheckInCorrectionDto,
  ];

  @override
  final String wireName = r'AlumniEventOpsCheckInCorrectionDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    AlumniEventOpsCheckInCorrectionDto object, {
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
    yield r'occurred_at';
    yield serializers.serialize(
      object.occurredAt,
      specifiedType: const FullType(DateTime),
    );
    yield r'reason';
    yield serializers.serialize(
      object.reason,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    AlumniEventOpsCheckInCorrectionDto object, {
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
    required AlumniEventOpsCheckInCorrectionDtoBuilder result,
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
        case r'occurred_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(DateTime),
                  )
                  as DateTime;
          result.occurredAt = valueDes;
          break;
        case r'reason':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.reason = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  AlumniEventOpsCheckInCorrectionDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = AlumniEventOpsCheckInCorrectionDtoBuilder();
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
