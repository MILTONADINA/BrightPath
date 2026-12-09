//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'record_registration_decision_dto.g.dart';

/// RecordRegistrationDecisionDto
///
/// Properties:
/// * [toStatus] - Target decision state
/// * [reason] - Reason recorded with the decision
/// * [intentId] - Client idempotency key; a replay returns the original decision
@BuiltValue()
abstract class RecordRegistrationDecisionDto
    implements
        Built<
          RecordRegistrationDecisionDto,
          RecordRegistrationDecisionDtoBuilder
        > {
  /// Target decision state
  @BuiltValueField(wireName: r'to_status')
  RecordRegistrationDecisionDtoToStatusEnum get toStatus;
  // enum toStatusEnum {  approved,  denied,  cancelled,  expired,  corrected,  };

  /// Reason recorded with the decision
  @BuiltValueField(wireName: r'reason')
  String get reason;

  /// Client idempotency key; a replay returns the original decision
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  RecordRegistrationDecisionDto._();

  factory RecordRegistrationDecisionDto([
    void updates(RecordRegistrationDecisionDtoBuilder b),
  ]) = _$RecordRegistrationDecisionDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(RecordRegistrationDecisionDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<RecordRegistrationDecisionDto> get serializer =>
      _$RecordRegistrationDecisionDtoSerializer();
}

class _$RecordRegistrationDecisionDtoSerializer
    implements PrimitiveSerializer<RecordRegistrationDecisionDto> {
  @override
  final Iterable<Type> types = const [
    RecordRegistrationDecisionDto,
    _$RecordRegistrationDecisionDto,
  ];

  @override
  final String wireName = r'RecordRegistrationDecisionDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    RecordRegistrationDecisionDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'to_status';
    yield serializers.serialize(
      object.toStatus,
      specifiedType: const FullType(RecordRegistrationDecisionDtoToStatusEnum),
    );
    yield r'reason';
    yield serializers.serialize(
      object.reason,
      specifiedType: const FullType(String),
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
    RecordRegistrationDecisionDto object, {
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
    required RecordRegistrationDecisionDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'to_status':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      RecordRegistrationDecisionDtoToStatusEnum,
                    ),
                  )
                  as RecordRegistrationDecisionDtoToStatusEnum;
          result.toStatus = valueDes;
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
  RecordRegistrationDecisionDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = RecordRegistrationDecisionDtoBuilder();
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

class RecordRegistrationDecisionDtoToStatusEnum extends EnumClass {
  /// Target decision state
  @BuiltValueEnumConst(wireName: r'approved')
  static const RecordRegistrationDecisionDtoToStatusEnum approved =
      _$recordRegistrationDecisionDtoToStatusEnum_approved;

  /// Target decision state
  @BuiltValueEnumConst(wireName: r'denied')
  static const RecordRegistrationDecisionDtoToStatusEnum denied =
      _$recordRegistrationDecisionDtoToStatusEnum_denied;

  /// Target decision state
  @BuiltValueEnumConst(wireName: r'cancelled')
  static const RecordRegistrationDecisionDtoToStatusEnum cancelled =
      _$recordRegistrationDecisionDtoToStatusEnum_cancelled;

  /// Target decision state
  @BuiltValueEnumConst(wireName: r'expired')
  static const RecordRegistrationDecisionDtoToStatusEnum expired =
      _$recordRegistrationDecisionDtoToStatusEnum_expired;

  /// Target decision state
  @BuiltValueEnumConst(wireName: r'corrected')
  static const RecordRegistrationDecisionDtoToStatusEnum corrected =
      _$recordRegistrationDecisionDtoToStatusEnum_corrected;

  static Serializer<RecordRegistrationDecisionDtoToStatusEnum> get serializer =>
      _$recordRegistrationDecisionDtoToStatusEnumSerializer;

  const RecordRegistrationDecisionDtoToStatusEnum._(String name) : super(name);

  static BuiltSet<RecordRegistrationDecisionDtoToStatusEnum> get values =>
      _$recordRegistrationDecisionDtoToStatusEnumValues;
  static RecordRegistrationDecisionDtoToStatusEnum valueOf(String name) =>
      _$recordRegistrationDecisionDtoToStatusEnumValueOf(name);
}
