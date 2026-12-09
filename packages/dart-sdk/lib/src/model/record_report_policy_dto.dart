//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'record_report_policy_dto.g.dart';

/// RecordReportPolicyDto
///
/// Properties:
/// * [expectedVersion] - Latest policy version the caller read (0 when none exists); a stale value is refused
/// * [minCohortSize] - Minimum cohort below which a report cell is suppressed
/// * [intentId] - Client idempotency key
@BuiltValue()
abstract class RecordReportPolicyDto
    implements Built<RecordReportPolicyDto, RecordReportPolicyDtoBuilder> {
  /// Latest policy version the caller read (0 when none exists); a stale value is refused
  @BuiltValueField(wireName: r'expected_version')
  num get expectedVersion;

  /// Minimum cohort below which a report cell is suppressed
  @BuiltValueField(wireName: r'min_cohort_size')
  num get minCohortSize;

  /// Client idempotency key
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  RecordReportPolicyDto._();

  factory RecordReportPolicyDto([
    void updates(RecordReportPolicyDtoBuilder b),
  ]) = _$RecordReportPolicyDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(RecordReportPolicyDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<RecordReportPolicyDto> get serializer =>
      _$RecordReportPolicyDtoSerializer();
}

class _$RecordReportPolicyDtoSerializer
    implements PrimitiveSerializer<RecordReportPolicyDto> {
  @override
  final Iterable<Type> types = const [
    RecordReportPolicyDto,
    _$RecordReportPolicyDto,
  ];

  @override
  final String wireName = r'RecordReportPolicyDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    RecordReportPolicyDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'expected_version';
    yield serializers.serialize(
      object.expectedVersion,
      specifiedType: const FullType(num),
    );
    yield r'min_cohort_size';
    yield serializers.serialize(
      object.minCohortSize,
      specifiedType: const FullType(num),
    );
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    RecordReportPolicyDto object, {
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
    required RecordReportPolicyDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'expected_version':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.expectedVersion = valueDes;
          break;
        case r'min_cohort_size':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.minCohortSize = valueDes;
          break;
        case r'intent_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.intentId = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  RecordReportPolicyDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = RecordReportPolicyDtoBuilder();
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
