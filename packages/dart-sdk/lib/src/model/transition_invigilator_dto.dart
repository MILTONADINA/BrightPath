//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'transition_invigilator_dto.g.dart';

/// TransitionInvigilatorDto
///
/// Properties:
/// * [expectedVersion] - Base lifecycle version read by the caller
/// * [toStatus] - Target lifecycle state
/// * [reason] - Reason for the transition
/// * [intentId] - Client idempotency key
@BuiltValue()
abstract class TransitionInvigilatorDto
    implements
        Built<TransitionInvigilatorDto, TransitionInvigilatorDtoBuilder> {
  /// Base lifecycle version read by the caller
  @BuiltValueField(wireName: r'expected_version')
  num get expectedVersion;

  /// Target lifecycle state
  @BuiltValueField(wireName: r'to_status')
  TransitionInvigilatorDtoToStatusEnum get toStatus;
  // enum toStatusEnum {  assigned,  confirmed,  declined,  cancelled,  };

  /// Reason for the transition
  @BuiltValueField(wireName: r'reason')
  String get reason;

  /// Client idempotency key
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  TransitionInvigilatorDto._();

  factory TransitionInvigilatorDto([
    void updates(TransitionInvigilatorDtoBuilder b),
  ]) = _$TransitionInvigilatorDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(TransitionInvigilatorDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<TransitionInvigilatorDto> get serializer =>
      _$TransitionInvigilatorDtoSerializer();
}

class _$TransitionInvigilatorDtoSerializer
    implements PrimitiveSerializer<TransitionInvigilatorDto> {
  @override
  final Iterable<Type> types = const [
    TransitionInvigilatorDto,
    _$TransitionInvigilatorDto,
  ];

  @override
  final String wireName = r'TransitionInvigilatorDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    TransitionInvigilatorDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'expected_version';
    yield serializers.serialize(
      object.expectedVersion,
      specifiedType: const FullType(num),
    );
    yield r'to_status';
    yield serializers.serialize(
      object.toStatus,
      specifiedType: const FullType(TransitionInvigilatorDtoToStatusEnum),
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
    TransitionInvigilatorDto object, {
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
    required TransitionInvigilatorDtoBuilder result,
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
        case r'to_status':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      TransitionInvigilatorDtoToStatusEnum,
                    ),
                  )
                  as TransitionInvigilatorDtoToStatusEnum;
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
  TransitionInvigilatorDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = TransitionInvigilatorDtoBuilder();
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

class TransitionInvigilatorDtoToStatusEnum extends EnumClass {
  /// Target lifecycle state
  @BuiltValueEnumConst(wireName: r'assigned')
  static const TransitionInvigilatorDtoToStatusEnum assigned =
      _$transitionInvigilatorDtoToStatusEnum_assigned;

  /// Target lifecycle state
  @BuiltValueEnumConst(wireName: r'confirmed')
  static const TransitionInvigilatorDtoToStatusEnum confirmed =
      _$transitionInvigilatorDtoToStatusEnum_confirmed;

  /// Target lifecycle state
  @BuiltValueEnumConst(wireName: r'declined')
  static const TransitionInvigilatorDtoToStatusEnum declined =
      _$transitionInvigilatorDtoToStatusEnum_declined;

  /// Target lifecycle state
  @BuiltValueEnumConst(wireName: r'cancelled')
  static const TransitionInvigilatorDtoToStatusEnum cancelled =
      _$transitionInvigilatorDtoToStatusEnum_cancelled;

  static Serializer<TransitionInvigilatorDtoToStatusEnum> get serializer =>
      _$transitionInvigilatorDtoToStatusEnumSerializer;

  const TransitionInvigilatorDtoToStatusEnum._(String name) : super(name);

  static BuiltSet<TransitionInvigilatorDtoToStatusEnum> get values =>
      _$transitionInvigilatorDtoToStatusEnumValues;
  static TransitionInvigilatorDtoToStatusEnum valueOf(String name) =>
      _$transitionInvigilatorDtoToStatusEnumValueOf(name);
}
