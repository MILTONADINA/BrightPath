//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'operation_decision_draft_dto.g.dart';

/// OperationDecisionDraftDto
///
/// Properties:
/// * [intentId]
/// * [organizationId]
/// * [operation]
/// * [provider]
/// * [productVersion]
/// * [accountRef] - Reference only, never a secret
/// * [environment]
/// * [country]
/// * [currency]
/// * [evidenceDigest] - SHA-256 of the approval evidence
/// * [validFrom]
/// * [validTo]
@BuiltValue()
abstract class OperationDecisionDraftDto
    implements
        Built<OperationDecisionDraftDto, OperationDecisionDraftDtoBuilder> {
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  @BuiltValueField(wireName: r'organization_id')
  String get organizationId;

  @BuiltValueField(wireName: r'operation')
  OperationDecisionDraftDtoOperationEnum get operation;
  // enum operationEnum {  COLLECTION,  REFUND,  PAYOUT,  MANDATE,  TOKENIZE,  PROMPT,  };

  @BuiltValueField(wireName: r'provider')
  String get provider;

  @BuiltValueField(wireName: r'product_version')
  String get productVersion;

  /// Reference only, never a secret
  @BuiltValueField(wireName: r'account_ref')
  String get accountRef;

  @BuiltValueField(wireName: r'environment')
  OperationDecisionDraftDtoEnvironmentEnum get environment;
  // enum environmentEnum {  SANDBOX,  };

  @BuiltValueField(wireName: r'country')
  String get country;

  @BuiltValueField(wireName: r'currency')
  String? get currency;

  /// SHA-256 of the approval evidence
  @BuiltValueField(wireName: r'evidence_digest')
  String get evidenceDigest;

  @BuiltValueField(wireName: r'valid_from')
  DateTime get validFrom;

  @BuiltValueField(wireName: r'valid_to')
  DateTime get validTo;

  OperationDecisionDraftDto._();

  factory OperationDecisionDraftDto(
          [void updates(OperationDecisionDraftDtoBuilder b)]) =
      _$OperationDecisionDraftDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(OperationDecisionDraftDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<OperationDecisionDraftDto> get serializer =>
      _$OperationDecisionDraftDtoSerializer();
}

class _$OperationDecisionDraftDtoSerializer
    implements PrimitiveSerializer<OperationDecisionDraftDto> {
  @override
  final Iterable<Type> types = const [
    OperationDecisionDraftDto,
    _$OperationDecisionDraftDto
  ];

  @override
  final String wireName = r'OperationDecisionDraftDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    OperationDecisionDraftDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'organization_id';
    yield serializers.serialize(
      object.organizationId,
      specifiedType: const FullType(String),
    );
    yield r'operation';
    yield serializers.serialize(
      object.operation,
      specifiedType: const FullType(OperationDecisionDraftDtoOperationEnum),
    );
    yield r'provider';
    yield serializers.serialize(
      object.provider,
      specifiedType: const FullType(String),
    );
    yield r'product_version';
    yield serializers.serialize(
      object.productVersion,
      specifiedType: const FullType(String),
    );
    yield r'account_ref';
    yield serializers.serialize(
      object.accountRef,
      specifiedType: const FullType(String),
    );
    yield r'environment';
    yield serializers.serialize(
      object.environment,
      specifiedType: const FullType(OperationDecisionDraftDtoEnvironmentEnum),
    );
    yield r'country';
    yield serializers.serialize(
      object.country,
      specifiedType: const FullType(String),
    );
    if (object.currency != null) {
      yield r'currency';
      yield serializers.serialize(
        object.currency,
        specifiedType: const FullType(String),
      );
    }
    yield r'evidence_digest';
    yield serializers.serialize(
      object.evidenceDigest,
      specifiedType: const FullType(String),
    );
    yield r'valid_from';
    yield serializers.serialize(
      object.validFrom,
      specifiedType: const FullType(DateTime),
    );
    yield r'valid_to';
    yield serializers.serialize(
      object.validTo,
      specifiedType: const FullType(DateTime),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    OperationDecisionDraftDto object, {
    FullType specifiedType = FullType.unspecified,
  }) {
    return _serializeProperties(serializers, object,
            specifiedType: specifiedType)
        .toList();
  }

  void _deserializeProperties(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
    required List<Object?> serializedList,
    required OperationDecisionDraftDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'intent_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.intentId = valueDes;
          break;
        case r'organization_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.organizationId = valueDes;
          break;
        case r'operation':
          final valueDes = serializers.deserialize(
            value,
            specifiedType:
                const FullType(OperationDecisionDraftDtoOperationEnum),
          ) as OperationDecisionDraftDtoOperationEnum;
          result.operation = valueDes;
          break;
        case r'provider':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.provider = valueDes;
          break;
        case r'product_version':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.productVersion = valueDes;
          break;
        case r'account_ref':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.accountRef = valueDes;
          break;
        case r'environment':
          final valueDes = serializers.deserialize(
            value,
            specifiedType:
                const FullType(OperationDecisionDraftDtoEnvironmentEnum),
          ) as OperationDecisionDraftDtoEnvironmentEnum;
          result.environment = valueDes;
          break;
        case r'country':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.country = valueDes;
          break;
        case r'currency':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.currency = valueDes;
          break;
        case r'evidence_digest':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.evidenceDigest = valueDes;
          break;
        case r'valid_from':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(DateTime),
          ) as DateTime;
          result.validFrom = valueDes;
          break;
        case r'valid_to':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(DateTime),
          ) as DateTime;
          result.validTo = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  OperationDecisionDraftDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = OperationDecisionDraftDtoBuilder();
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

class OperationDecisionDraftDtoOperationEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'COLLECTION')
  static const OperationDecisionDraftDtoOperationEnum COLLECTION =
      _$operationDecisionDraftDtoOperationEnum_COLLECTION;
  @BuiltValueEnumConst(wireName: r'REFUND')
  static const OperationDecisionDraftDtoOperationEnum REFUND =
      _$operationDecisionDraftDtoOperationEnum_REFUND;
  @BuiltValueEnumConst(wireName: r'PAYOUT')
  static const OperationDecisionDraftDtoOperationEnum PAYOUT =
      _$operationDecisionDraftDtoOperationEnum_PAYOUT;
  @BuiltValueEnumConst(wireName: r'MANDATE')
  static const OperationDecisionDraftDtoOperationEnum MANDATE =
      _$operationDecisionDraftDtoOperationEnum_MANDATE;
  @BuiltValueEnumConst(wireName: r'TOKENIZE')
  static const OperationDecisionDraftDtoOperationEnum TOKENIZE =
      _$operationDecisionDraftDtoOperationEnum_TOKENIZE;
  @BuiltValueEnumConst(wireName: r'PROMPT')
  static const OperationDecisionDraftDtoOperationEnum PROMPT =
      _$operationDecisionDraftDtoOperationEnum_PROMPT;

  static Serializer<OperationDecisionDraftDtoOperationEnum> get serializer =>
      _$operationDecisionDraftDtoOperationEnumSerializer;

  const OperationDecisionDraftDtoOperationEnum._(String name) : super(name);

  static BuiltSet<OperationDecisionDraftDtoOperationEnum> get values =>
      _$operationDecisionDraftDtoOperationEnumValues;
  static OperationDecisionDraftDtoOperationEnum valueOf(String name) =>
      _$operationDecisionDraftDtoOperationEnumValueOf(name);
}

class OperationDecisionDraftDtoEnvironmentEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'SANDBOX')
  static const OperationDecisionDraftDtoEnvironmentEnum SANDBOX =
      _$operationDecisionDraftDtoEnvironmentEnum_SANDBOX;

  static Serializer<OperationDecisionDraftDtoEnvironmentEnum> get serializer =>
      _$operationDecisionDraftDtoEnvironmentEnumSerializer;

  const OperationDecisionDraftDtoEnvironmentEnum._(String name) : super(name);

  static BuiltSet<OperationDecisionDraftDtoEnvironmentEnum> get values =>
      _$operationDecisionDraftDtoEnvironmentEnumValues;
  static OperationDecisionDraftDtoEnvironmentEnum valueOf(String name) =>
      _$operationDecisionDraftDtoEnvironmentEnumValueOf(name);
}
