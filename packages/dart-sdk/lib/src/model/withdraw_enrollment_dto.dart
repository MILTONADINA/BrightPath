//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/date.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'withdraw_enrollment_dto.g.dart';

/// WithdrawEnrollmentDto
///
/// Properties:
/// * [reason] - Reason for withdrawal
/// * [effectiveDate] - Date the withdrawal takes effect (YYYY-MM-DD, tenant-local calendar day). Defaults to today. Must not be after today.
@BuiltValue()
abstract class WithdrawEnrollmentDto
    implements Built<WithdrawEnrollmentDto, WithdrawEnrollmentDtoBuilder> {
  /// Reason for withdrawal
  @BuiltValueField(wireName: r'reason')
  String get reason;

  /// Date the withdrawal takes effect (YYYY-MM-DD, tenant-local calendar day). Defaults to today. Must not be after today.
  @BuiltValueField(wireName: r'effective_date')
  Date? get effectiveDate;

  WithdrawEnrollmentDto._();

  factory WithdrawEnrollmentDto([
    void updates(WithdrawEnrollmentDtoBuilder b),
  ]) = _$WithdrawEnrollmentDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(WithdrawEnrollmentDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<WithdrawEnrollmentDto> get serializer =>
      _$WithdrawEnrollmentDtoSerializer();
}

class _$WithdrawEnrollmentDtoSerializer
    implements PrimitiveSerializer<WithdrawEnrollmentDto> {
  @override
  final Iterable<Type> types = const [
    WithdrawEnrollmentDto,
    _$WithdrawEnrollmentDto,
  ];

  @override
  final String wireName = r'WithdrawEnrollmentDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    WithdrawEnrollmentDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'reason';
    yield serializers.serialize(
      object.reason,
      specifiedType: const FullType(String),
    );
    if (object.effectiveDate != null) {
      yield r'effective_date';
      yield serializers.serialize(
        object.effectiveDate,
        specifiedType: const FullType(Date),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    WithdrawEnrollmentDto object, {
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
    required WithdrawEnrollmentDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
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
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  WithdrawEnrollmentDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = WithdrawEnrollmentDtoBuilder();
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
