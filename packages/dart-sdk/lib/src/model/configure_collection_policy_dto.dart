//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'configure_collection_policy_dto.g.dart';

/// ConfigureCollectionPolicyDto
///
/// Properties:
/// * [intentId] - Idempotency key for this version
/// * [collectionCode]
/// * [policyRef] - Reference to the signed school policy version
@BuiltValue()
abstract class ConfigureCollectionPolicyDto
    implements
        Built<
          ConfigureCollectionPolicyDto,
          ConfigureCollectionPolicyDtoBuilder
        > {
  /// Idempotency key for this version
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  @BuiltValueField(wireName: r'collection_code')
  ConfigureCollectionPolicyDtoCollectionCodeEnum get collectionCode;
  // enum collectionCodeEnum {  participation.indicators,  };

  /// Reference to the signed school policy version
  @BuiltValueField(wireName: r'policy_ref')
  String get policyRef;

  ConfigureCollectionPolicyDto._();

  factory ConfigureCollectionPolicyDto([
    void updates(ConfigureCollectionPolicyDtoBuilder b),
  ]) = _$ConfigureCollectionPolicyDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(ConfigureCollectionPolicyDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<ConfigureCollectionPolicyDto> get serializer =>
      _$ConfigureCollectionPolicyDtoSerializer();
}

class _$ConfigureCollectionPolicyDtoSerializer
    implements PrimitiveSerializer<ConfigureCollectionPolicyDto> {
  @override
  final Iterable<Type> types = const [
    ConfigureCollectionPolicyDto,
    _$ConfigureCollectionPolicyDto,
  ];

  @override
  final String wireName = r'ConfigureCollectionPolicyDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    ConfigureCollectionPolicyDto object, {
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
        ConfigureCollectionPolicyDtoCollectionCodeEnum,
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
    ConfigureCollectionPolicyDto object, {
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
    required ConfigureCollectionPolicyDtoBuilder result,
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
                      ConfigureCollectionPolicyDtoCollectionCodeEnum,
                    ),
                  )
                  as ConfigureCollectionPolicyDtoCollectionCodeEnum;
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
  ConfigureCollectionPolicyDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = ConfigureCollectionPolicyDtoBuilder();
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

class ConfigureCollectionPolicyDtoCollectionCodeEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'participation.indicators')
  static const ConfigureCollectionPolicyDtoCollectionCodeEnum
  participationPeriodIndicators =
      _$configureCollectionPolicyDtoCollectionCodeEnum_participationPeriodIndicators;

  static Serializer<ConfigureCollectionPolicyDtoCollectionCodeEnum>
  get serializer => _$configureCollectionPolicyDtoCollectionCodeEnumSerializer;

  const ConfigureCollectionPolicyDtoCollectionCodeEnum._(String name)
    : super(name);

  static BuiltSet<ConfigureCollectionPolicyDtoCollectionCodeEnum> get values =>
      _$configureCollectionPolicyDtoCollectionCodeEnumValues;
  static ConfigureCollectionPolicyDtoCollectionCodeEnum valueOf(String name) =>
      _$configureCollectionPolicyDtoCollectionCodeEnumValueOf(name);
}
