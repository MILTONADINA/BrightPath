//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'leave_balance_response_dto.g.dart';

/// LeaveBalanceResponseDto
///
/// Properties:
/// * [staffId]
/// * [leaveType]
/// * [totalDays]
/// * [usedDays]
/// * [remainingDays] - The exact SUM of the ledger
/// * [policyConfirmed] - False when only a legacy opening supplied it (not confirmed by policy)
@BuiltValue()
abstract class LeaveBalanceResponseDto
    implements Built<LeaveBalanceResponseDto, LeaveBalanceResponseDtoBuilder> {
  @BuiltValueField(wireName: r'staff_id')
  String get staffId;

  @BuiltValueField(wireName: r'leave_type')
  String get leaveType;

  @BuiltValueField(wireName: r'total_days')
  String get totalDays;

  @BuiltValueField(wireName: r'used_days')
  String get usedDays;

  /// The exact SUM of the ledger
  @BuiltValueField(wireName: r'remaining_days')
  String get remainingDays;

  /// False when only a legacy opening supplied it (not confirmed by policy)
  @BuiltValueField(wireName: r'policy_confirmed')
  bool get policyConfirmed;

  LeaveBalanceResponseDto._();

  factory LeaveBalanceResponseDto([
    void updates(LeaveBalanceResponseDtoBuilder b),
  ]) = _$LeaveBalanceResponseDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(LeaveBalanceResponseDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<LeaveBalanceResponseDto> get serializer =>
      _$LeaveBalanceResponseDtoSerializer();
}

class _$LeaveBalanceResponseDtoSerializer
    implements PrimitiveSerializer<LeaveBalanceResponseDto> {
  @override
  final Iterable<Type> types = const [
    LeaveBalanceResponseDto,
    _$LeaveBalanceResponseDto,
  ];

  @override
  final String wireName = r'LeaveBalanceResponseDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    LeaveBalanceResponseDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'staff_id';
    yield serializers.serialize(
      object.staffId,
      specifiedType: const FullType(String),
    );
    yield r'leave_type';
    yield serializers.serialize(
      object.leaveType,
      specifiedType: const FullType(String),
    );
    yield r'total_days';
    yield serializers.serialize(
      object.totalDays,
      specifiedType: const FullType(String),
    );
    yield r'used_days';
    yield serializers.serialize(
      object.usedDays,
      specifiedType: const FullType(String),
    );
    yield r'remaining_days';
    yield serializers.serialize(
      object.remainingDays,
      specifiedType: const FullType(String),
    );
    yield r'policy_confirmed';
    yield serializers.serialize(
      object.policyConfirmed,
      specifiedType: const FullType(bool),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    LeaveBalanceResponseDto object, {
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
    required LeaveBalanceResponseDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'staff_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.staffId = valueDes;
          break;
        case r'leave_type':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.leaveType = valueDes;
          break;
        case r'total_days':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.totalDays = valueDes;
          break;
        case r'used_days':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.usedDays = valueDes;
          break;
        case r'remaining_days':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.remainingDays = valueDes;
          break;
        case r'policy_confirmed':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(bool),
          ) as bool;
          result.policyConfirmed = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  LeaveBalanceResponseDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = LeaveBalanceResponseDtoBuilder();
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
