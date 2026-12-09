//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'identity_account_status_transition_dto.g.dart';

/// IdentityAccountStatusTransitionDto
///
/// Properties:
/// * [intentId]
/// * [toStatus]
/// * [reasonCode] - Closed reason code (no free text)
@BuiltValue()
abstract class IdentityAccountStatusTransitionDto
    implements
        Built<
          IdentityAccountStatusTransitionDto,
          IdentityAccountStatusTransitionDtoBuilder
        > {
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  @BuiltValueField(wireName: r'to_status')
  IdentityAccountStatusTransitionDtoToStatusEnum get toStatus;
  // enum toStatusEnum {  pending,  active,  restricted,  compromised,  suspended,  closed,  };

  /// Closed reason code (no free text)
  @BuiltValueField(wireName: r'reason_code')
  String get reasonCode;

  IdentityAccountStatusTransitionDto._();

  factory IdentityAccountStatusTransitionDto([
    void updates(IdentityAccountStatusTransitionDtoBuilder b),
  ]) = _$IdentityAccountStatusTransitionDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(IdentityAccountStatusTransitionDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<IdentityAccountStatusTransitionDto> get serializer =>
      _$IdentityAccountStatusTransitionDtoSerializer();
}

class _$IdentityAccountStatusTransitionDtoSerializer
    implements PrimitiveSerializer<IdentityAccountStatusTransitionDto> {
  @override
  final Iterable<Type> types = const [
    IdentityAccountStatusTransitionDto,
    _$IdentityAccountStatusTransitionDto,
  ];

  @override
  final String wireName = r'IdentityAccountStatusTransitionDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    IdentityAccountStatusTransitionDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'to_status';
    yield serializers.serialize(
      object.toStatus,
      specifiedType: const FullType(
        IdentityAccountStatusTransitionDtoToStatusEnum,
      ),
    );
    yield r'reason_code';
    yield serializers.serialize(
      object.reasonCode,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    IdentityAccountStatusTransitionDto object, {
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
    required IdentityAccountStatusTransitionDtoBuilder result,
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
        case r'to_status':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      IdentityAccountStatusTransitionDtoToStatusEnum,
                    ),
                  )
                  as IdentityAccountStatusTransitionDtoToStatusEnum;
          result.toStatus = valueDes;
          break;
        case r'reason_code':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.reasonCode = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  IdentityAccountStatusTransitionDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = IdentityAccountStatusTransitionDtoBuilder();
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

class IdentityAccountStatusTransitionDtoToStatusEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'pending')
  static const IdentityAccountStatusTransitionDtoToStatusEnum pending =
      _$identityAccountStatusTransitionDtoToStatusEnum_pending;
  @BuiltValueEnumConst(wireName: r'active')
  static const IdentityAccountStatusTransitionDtoToStatusEnum active =
      _$identityAccountStatusTransitionDtoToStatusEnum_active;
  @BuiltValueEnumConst(wireName: r'restricted')
  static const IdentityAccountStatusTransitionDtoToStatusEnum restricted =
      _$identityAccountStatusTransitionDtoToStatusEnum_restricted;
  @BuiltValueEnumConst(wireName: r'compromised')
  static const IdentityAccountStatusTransitionDtoToStatusEnum compromised =
      _$identityAccountStatusTransitionDtoToStatusEnum_compromised;
  @BuiltValueEnumConst(wireName: r'suspended')
  static const IdentityAccountStatusTransitionDtoToStatusEnum suspended =
      _$identityAccountStatusTransitionDtoToStatusEnum_suspended;
  @BuiltValueEnumConst(wireName: r'closed')
  static const IdentityAccountStatusTransitionDtoToStatusEnum closed =
      _$identityAccountStatusTransitionDtoToStatusEnum_closed;

  static Serializer<IdentityAccountStatusTransitionDtoToStatusEnum>
  get serializer => _$identityAccountStatusTransitionDtoToStatusEnumSerializer;

  const IdentityAccountStatusTransitionDtoToStatusEnum._(String name)
    : super(name);

  static BuiltSet<IdentityAccountStatusTransitionDtoToStatusEnum> get values =>
      _$identityAccountStatusTransitionDtoToStatusEnumValues;
  static IdentityAccountStatusTransitionDtoToStatusEnum valueOf(String name) =>
      _$identityAccountStatusTransitionDtoToStatusEnumValueOf(name);
}
