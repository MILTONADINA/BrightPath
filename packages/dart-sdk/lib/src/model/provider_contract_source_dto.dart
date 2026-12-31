//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/json_object.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'provider_contract_source_dto.g.dart';

/// ProviderContractSourceDto
///
/// Properties:
/// * [intentId] - The caller intent (FR-016)
/// * [sourceRef]
/// * [sourceVersion]
/// * [publicationVersion]
/// * [provenanceRef]
/// * [reason]
/// * [effectiveFrom]
/// * [effectiveTo]
/// * [supersedesId]
/// * [providerOperation]
/// * [callbackClass]
/// * [algorithm]
/// * [replayWindowSeconds]
/// * [payloadMaxBytes]
@BuiltValue()
abstract class ProviderContractSourceDto
    implements
        Built<ProviderContractSourceDto, ProviderContractSourceDtoBuilder> {
  /// The caller intent (FR-016)
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  @BuiltValueField(wireName: r'sourceRef')
  String get sourceRef;

  @BuiltValueField(wireName: r'sourceVersion')
  num get sourceVersion;

  @BuiltValueField(wireName: r'publicationVersion')
  num get publicationVersion;

  @BuiltValueField(wireName: r'provenanceRef')
  String get provenanceRef;

  @BuiltValueField(wireName: r'reason')
  String get reason;

  @BuiltValueField(wireName: r'effectiveFrom')
  DateTime get effectiveFrom;

  @BuiltValueField(wireName: r'effectiveTo')
  DateTime get effectiveTo;

  @BuiltValueField(wireName: r'supersedesId')
  JsonObject? get supersedesId;

  @BuiltValueField(wireName: r'providerOperation')
  String get providerOperation;

  @BuiltValueField(wireName: r'callbackClass')
  ProviderContractSourceDtoCallbackClassEnum get callbackClass;
  // enum callbackClassEnum {  payment,  communication,  };

  @BuiltValueField(wireName: r'algorithm')
  ProviderContractSourceDtoAlgorithmEnum get algorithm;
  // enum algorithmEnum {  hmac-sha256,  };

  @BuiltValueField(wireName: r'replayWindowSeconds')
  num get replayWindowSeconds;

  @BuiltValueField(wireName: r'payloadMaxBytes')
  num get payloadMaxBytes;

  ProviderContractSourceDto._();

  factory ProviderContractSourceDto(
          [void updates(ProviderContractSourceDtoBuilder b)]) =
      _$ProviderContractSourceDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(ProviderContractSourceDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<ProviderContractSourceDto> get serializer =>
      _$ProviderContractSourceDtoSerializer();
}

class _$ProviderContractSourceDtoSerializer
    implements PrimitiveSerializer<ProviderContractSourceDto> {
  @override
  final Iterable<Type> types = const [
    ProviderContractSourceDto,
    _$ProviderContractSourceDto
  ];

  @override
  final String wireName = r'ProviderContractSourceDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    ProviderContractSourceDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'sourceRef';
    yield serializers.serialize(
      object.sourceRef,
      specifiedType: const FullType(String),
    );
    yield r'sourceVersion';
    yield serializers.serialize(
      object.sourceVersion,
      specifiedType: const FullType(num),
    );
    yield r'publicationVersion';
    yield serializers.serialize(
      object.publicationVersion,
      specifiedType: const FullType(num),
    );
    yield r'provenanceRef';
    yield serializers.serialize(
      object.provenanceRef,
      specifiedType: const FullType(String),
    );
    yield r'reason';
    yield serializers.serialize(
      object.reason,
      specifiedType: const FullType(String),
    );
    yield r'effectiveFrom';
    yield serializers.serialize(
      object.effectiveFrom,
      specifiedType: const FullType(DateTime),
    );
    yield r'effectiveTo';
    yield serializers.serialize(
      object.effectiveTo,
      specifiedType: const FullType(DateTime),
    );
    if (object.supersedesId != null) {
      yield r'supersedesId';
      yield serializers.serialize(
        object.supersedesId,
        specifiedType: const FullType.nullable(JsonObject),
      );
    }
    yield r'providerOperation';
    yield serializers.serialize(
      object.providerOperation,
      specifiedType: const FullType(String),
    );
    yield r'callbackClass';
    yield serializers.serialize(
      object.callbackClass,
      specifiedType: const FullType(ProviderContractSourceDtoCallbackClassEnum),
    );
    yield r'algorithm';
    yield serializers.serialize(
      object.algorithm,
      specifiedType: const FullType(ProviderContractSourceDtoAlgorithmEnum),
    );
    yield r'replayWindowSeconds';
    yield serializers.serialize(
      object.replayWindowSeconds,
      specifiedType: const FullType(num),
    );
    yield r'payloadMaxBytes';
    yield serializers.serialize(
      object.payloadMaxBytes,
      specifiedType: const FullType(num),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    ProviderContractSourceDto object, {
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
    required ProviderContractSourceDtoBuilder result,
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
        case r'sourceRef':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.sourceRef = valueDes;
          break;
        case r'sourceVersion':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(num),
          ) as num;
          result.sourceVersion = valueDes;
          break;
        case r'publicationVersion':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(num),
          ) as num;
          result.publicationVersion = valueDes;
          break;
        case r'provenanceRef':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.provenanceRef = valueDes;
          break;
        case r'reason':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.reason = valueDes;
          break;
        case r'effectiveFrom':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(DateTime),
          ) as DateTime;
          result.effectiveFrom = valueDes;
          break;
        case r'effectiveTo':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(DateTime),
          ) as DateTime;
          result.effectiveTo = valueDes;
          break;
        case r'supersedesId':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType.nullable(JsonObject),
          ) as JsonObject?;
          if (valueDes == null) continue;
          result.supersedesId = valueDes;
          break;
        case r'providerOperation':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.providerOperation = valueDes;
          break;
        case r'callbackClass':
          final valueDes = serializers.deserialize(
            value,
            specifiedType:
                const FullType(ProviderContractSourceDtoCallbackClassEnum),
          ) as ProviderContractSourceDtoCallbackClassEnum;
          result.callbackClass = valueDes;
          break;
        case r'algorithm':
          final valueDes = serializers.deserialize(
            value,
            specifiedType:
                const FullType(ProviderContractSourceDtoAlgorithmEnum),
          ) as ProviderContractSourceDtoAlgorithmEnum;
          result.algorithm = valueDes;
          break;
        case r'replayWindowSeconds':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(num),
          ) as num;
          result.replayWindowSeconds = valueDes;
          break;
        case r'payloadMaxBytes':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(num),
          ) as num;
          result.payloadMaxBytes = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  ProviderContractSourceDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = ProviderContractSourceDtoBuilder();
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

class ProviderContractSourceDtoCallbackClassEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'payment')
  static const ProviderContractSourceDtoCallbackClassEnum payment =
      _$providerContractSourceDtoCallbackClassEnum_payment;
  @BuiltValueEnumConst(wireName: r'communication')
  static const ProviderContractSourceDtoCallbackClassEnum communication =
      _$providerContractSourceDtoCallbackClassEnum_communication;

  static Serializer<ProviderContractSourceDtoCallbackClassEnum>
      get serializer => _$providerContractSourceDtoCallbackClassEnumSerializer;

  const ProviderContractSourceDtoCallbackClassEnum._(String name) : super(name);

  static BuiltSet<ProviderContractSourceDtoCallbackClassEnum> get values =>
      _$providerContractSourceDtoCallbackClassEnumValues;
  static ProviderContractSourceDtoCallbackClassEnum valueOf(String name) =>
      _$providerContractSourceDtoCallbackClassEnumValueOf(name);
}

class ProviderContractSourceDtoAlgorithmEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'hmac-sha256')
  static const ProviderContractSourceDtoAlgorithmEnum hmacSha256 =
      _$providerContractSourceDtoAlgorithmEnum_hmacSha256;

  static Serializer<ProviderContractSourceDtoAlgorithmEnum> get serializer =>
      _$providerContractSourceDtoAlgorithmEnumSerializer;

  const ProviderContractSourceDtoAlgorithmEnum._(String name) : super(name);

  static BuiltSet<ProviderContractSourceDtoAlgorithmEnum> get values =>
      _$providerContractSourceDtoAlgorithmEnumValues;
  static ProviderContractSourceDtoAlgorithmEnum valueOf(String name) =>
      _$providerContractSourceDtoAlgorithmEnumValueOf(name);
}
