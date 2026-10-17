//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'leave_decision_dto.g.dart';

/// LeaveDecisionDto
///
/// Properties:
/// * [expectedVersion] - Request version the decider reviewed
/// * [decision]
/// * [approvedDays] - Days granted by a PARTIAL decision, e.g. \"2.00\"
/// * [reason] - Required for REJECTED and PARTIAL
/// * [intentId] - Client-generated intent id: a retry of the same intent returns the committed result
@BuiltValue()
abstract class LeaveDecisionDto
    implements Built<LeaveDecisionDto, LeaveDecisionDtoBuilder> {
  /// Request version the decider reviewed
  @BuiltValueField(wireName: r'expected_version')
  num get expectedVersion;

  @BuiltValueField(wireName: r'decision')
  LeaveDecisionDtoDecisionEnum get decision;
  // enum decisionEnum {  APPROVED,  PARTIAL,  REJECTED,  };

  /// Days granted by a PARTIAL decision, e.g. \"2.00\"
  @BuiltValueField(wireName: r'approved_days')
  String? get approvedDays;

  /// Required for REJECTED and PARTIAL
  @BuiltValueField(wireName: r'reason')
  String? get reason;

  /// Client-generated intent id: a retry of the same intent returns the committed result
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  LeaveDecisionDto._();

  factory LeaveDecisionDto([void updates(LeaveDecisionDtoBuilder b)]) =
      _$LeaveDecisionDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(LeaveDecisionDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<LeaveDecisionDto> get serializer =>
      _$LeaveDecisionDtoSerializer();
}

class _$LeaveDecisionDtoSerializer
    implements PrimitiveSerializer<LeaveDecisionDto> {
  @override
  final Iterable<Type> types = const [LeaveDecisionDto, _$LeaveDecisionDto];

  @override
  final String wireName = r'LeaveDecisionDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    LeaveDecisionDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'expected_version';
    yield serializers.serialize(
      object.expectedVersion,
      specifiedType: const FullType(num),
    );
    yield r'decision';
    yield serializers.serialize(
      object.decision,
      specifiedType: const FullType(LeaveDecisionDtoDecisionEnum),
    );
    if (object.approvedDays != null) {
      yield r'approved_days';
      yield serializers.serialize(
        object.approvedDays,
        specifiedType: const FullType(String),
      );
    }
    if (object.reason != null) {
      yield r'reason';
      yield serializers.serialize(
        object.reason,
        specifiedType: const FullType(String),
      );
    }
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    LeaveDecisionDto object, {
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
    required LeaveDecisionDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'expected_version':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(num),
          ) as num;
          result.expectedVersion = valueDes;
          break;
        case r'decision':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(LeaveDecisionDtoDecisionEnum),
          ) as LeaveDecisionDtoDecisionEnum;
          result.decision = valueDes;
          break;
        case r'approved_days':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.approvedDays = valueDes;
          break;
        case r'reason':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.reason = valueDes;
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
  LeaveDecisionDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = LeaveDecisionDtoBuilder();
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

class LeaveDecisionDtoDecisionEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'APPROVED')
  static const LeaveDecisionDtoDecisionEnum APPROVED =
      _$leaveDecisionDtoDecisionEnum_APPROVED;
  @BuiltValueEnumConst(wireName: r'PARTIAL')
  static const LeaveDecisionDtoDecisionEnum PARTIAL =
      _$leaveDecisionDtoDecisionEnum_PARTIAL;
  @BuiltValueEnumConst(wireName: r'REJECTED')
  static const LeaveDecisionDtoDecisionEnum REJECTED =
      _$leaveDecisionDtoDecisionEnum_REJECTED;

  static Serializer<LeaveDecisionDtoDecisionEnum> get serializer =>
      _$leaveDecisionDtoDecisionEnumSerializer;

  const LeaveDecisionDtoDecisionEnum._(String name) : super(name);

  static BuiltSet<LeaveDecisionDtoDecisionEnum> get values =>
      _$leaveDecisionDtoDecisionEnumValues;
  static LeaveDecisionDtoDecisionEnum valueOf(String name) =>
      _$leaveDecisionDtoDecisionEnumValueOf(name);
}
