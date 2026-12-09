//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'withdraw_collection_policy_dto.g.dart';

/// WithdrawCollectionPolicyDto
///
/// Properties:
/// * [intentId] - Idempotency key for this withdrawal
/// * [collectionCode]
/// * [policyRef] - Reference to the signed withdrawal record
@BuiltValue()
abstract class WithdrawCollectionPolicyDto
    implements
        Built<WithdrawCollectionPolicyDto, WithdrawCollectionPolicyDtoBuilder> {
  /// Idempotency key for this withdrawal
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  @BuiltValueField(wireName: r'collection_code')
  WithdrawCollectionPolicyDtoCollectionCodeEnum get collectionCode;
  // enum collectionCodeEnum {  participation.indicators,  };

  /// Reference to the signed withdrawal record
  @BuiltValueField(wireName: r'policy_ref')
  String get policyRef;

  WithdrawCollectionPolicyDto._();

  factory WithdrawCollectionPolicyDto([
    void updates(WithdrawCollectionPolicyDtoBuilder b),
  ]) = _$WithdrawCollectionPolicyDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(WithdrawCollectionPolicyDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<WithdrawCollectionPolicyDto> get serializer =>
      _$WithdrawCollectionPolicyDtoSerializer();
}

class _$WithdrawCollectionPolicyDtoSerializer
    implements PrimitiveSerializer<WithdrawCollectionPolicyDto> {
  @override
  final Iterable<Type> types = const [
    WithdrawCollectionPolicyDto,
    _$WithdrawCollectionPolicyDto,
  ];

  @override
  final String wireName = r'WithdrawCollectionPolicyDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    WithdrawCollectionPolicyDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'collection_code';
    yield serializers.serialize(
      object.collectionCode,
      specifiedType: const FullType(
        WithdrawCollectionPolicyDtoCollectionCodeEnum,
      ),
    );
    yield r'policy_ref';
    yield serializers.serialize(
      object.policyRef,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    WithdrawCollectionPolicyDto object, {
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
    required WithdrawCollectionPolicyDtoBuilder result,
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
        case r'collection_code':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      WithdrawCollectionPolicyDtoCollectionCodeEnum,
                    ),
                  )
                  as WithdrawCollectionPolicyDtoCollectionCodeEnum;
          result.collectionCode = valueDes;
          break;
        case r'policy_ref':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.policyRef = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  WithdrawCollectionPolicyDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = WithdrawCollectionPolicyDtoBuilder();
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

class WithdrawCollectionPolicyDtoCollectionCodeEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'participation.indicators')
  static const WithdrawCollectionPolicyDtoCollectionCodeEnum
  participationPeriodIndicators =
      _$withdrawCollectionPolicyDtoCollectionCodeEnum_participationPeriodIndicators;

  static Serializer<WithdrawCollectionPolicyDtoCollectionCodeEnum>
  get serializer => _$withdrawCollectionPolicyDtoCollectionCodeEnumSerializer;

  const WithdrawCollectionPolicyDtoCollectionCodeEnum._(String name)
    : super(name);

  static BuiltSet<WithdrawCollectionPolicyDtoCollectionCodeEnum> get values =>
      _$withdrawCollectionPolicyDtoCollectionCodeEnumValues;
  static WithdrawCollectionPolicyDtoCollectionCodeEnum valueOf(String name) =>
      _$withdrawCollectionPolicyDtoCollectionCodeEnumValueOf(name);
}
