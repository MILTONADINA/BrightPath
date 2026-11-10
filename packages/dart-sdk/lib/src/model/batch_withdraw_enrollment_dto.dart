//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/date.dart';
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'batch_withdraw_enrollment_dto.g.dart';

/// BatchWithdrawEnrollmentDto
///
/// Properties:
/// * [enrollmentIds] - List of enrollment IDs to withdraw
/// * [reason] - Reason for withdrawal
/// * [effectiveDate] - Date the withdrawals take effect (YYYY-MM-DD, tenant-local calendar day). Required for every item; there is no server default. Must not be after today.
/// * [intentId] - Client intent id for this batch (UUID v4). Recorded on every withdrawal audit fact.
@BuiltValue()
abstract class BatchWithdrawEnrollmentDto
    implements
        Built<BatchWithdrawEnrollmentDto, BatchWithdrawEnrollmentDtoBuilder> {
  /// List of enrollment IDs to withdraw
  @BuiltValueField(wireName: r'enrollmentIds')
  BuiltList<String> get enrollmentIds;

  /// Reason for withdrawal
  @BuiltValueField(wireName: r'reason')
  String get reason;

  /// Date the withdrawals take effect (YYYY-MM-DD, tenant-local calendar day). Required for every item; there is no server default. Must not be after today.
  @BuiltValueField(wireName: r'effective_date')
  Date get effectiveDate;

  /// Client intent id for this batch (UUID v4). Recorded on every withdrawal audit fact.
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  BatchWithdrawEnrollmentDto._();

  factory BatchWithdrawEnrollmentDto([
    void updates(BatchWithdrawEnrollmentDtoBuilder b),
  ]) = _$BatchWithdrawEnrollmentDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(BatchWithdrawEnrollmentDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<BatchWithdrawEnrollmentDto> get serializer =>
      _$BatchWithdrawEnrollmentDtoSerializer();
}

class _$BatchWithdrawEnrollmentDtoSerializer
    implements PrimitiveSerializer<BatchWithdrawEnrollmentDto> {
  @override
  final Iterable<Type> types = const [
    BatchWithdrawEnrollmentDto,
    _$BatchWithdrawEnrollmentDto,
  ];

  @override
  final String wireName = r'BatchWithdrawEnrollmentDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    BatchWithdrawEnrollmentDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'enrollmentIds';
    yield serializers.serialize(
      object.enrollmentIds,
      specifiedType: const FullType(BuiltList, [FullType(String)]),
    );
    yield r'reason';
    yield serializers.serialize(
      object.reason,
      specifiedType: const FullType(String),
    );
    yield r'effective_date';
    yield serializers.serialize(
      object.effectiveDate,
      specifiedType: const FullType(Date),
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
    BatchWithdrawEnrollmentDto object, {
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
    required BatchWithdrawEnrollmentDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'enrollmentIds':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(BuiltList, [FullType(String)]),
          ) as BuiltList<String>;
          result.enrollmentIds.replace(valueDes);
          break;
        case r'reason':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.reason = valueDes;
          break;
        case r'effective_date':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(Date),
          ) as Date;
          result.effectiveDate = valueDes;
          break;
        case r'intent_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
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
  BatchWithdrawEnrollmentDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = BatchWithdrawEnrollmentDtoBuilder();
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
