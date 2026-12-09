//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'security_keys_evidence_item_dto.g.dart';

/// SecurityKeysEvidenceItemDto
///
/// Properties:
/// * [kind]
/// * [result]
/// * [populationCount]
/// * [capturedAt]
@BuiltValue()
abstract class SecurityKeysEvidenceItemDto
    implements
        Built<SecurityKeysEvidenceItemDto, SecurityKeysEvidenceItemDtoBuilder> {
  @BuiltValueField(wireName: r'kind')
  SecurityKeysEvidenceItemDtoKindEnum get kind;
  // enum kindEnum {  SCAN,  PROVENANCE,  HEADERS,  SBOM,  DEPLOYMENT,  };

  @BuiltValueField(wireName: r'result')
  SecurityKeysEvidenceItemDtoResultEnum get result;
  // enum resultEnum {  PASS,  FAIL,  };

  @BuiltValueField(wireName: r'population_count')
  num get populationCount;

  @BuiltValueField(wireName: r'captured_at')
  String get capturedAt;

  SecurityKeysEvidenceItemDto._();

  factory SecurityKeysEvidenceItemDto([
    void updates(SecurityKeysEvidenceItemDtoBuilder b),
  ]) = _$SecurityKeysEvidenceItemDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(SecurityKeysEvidenceItemDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<SecurityKeysEvidenceItemDto> get serializer =>
      _$SecurityKeysEvidenceItemDtoSerializer();
}

class _$SecurityKeysEvidenceItemDtoSerializer
    implements PrimitiveSerializer<SecurityKeysEvidenceItemDto> {
  @override
  final Iterable<Type> types = const [
    SecurityKeysEvidenceItemDto,
    _$SecurityKeysEvidenceItemDto,
  ];

  @override
  final String wireName = r'SecurityKeysEvidenceItemDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    SecurityKeysEvidenceItemDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'kind';
    yield serializers.serialize(
      object.kind,
      specifiedType: const FullType(SecurityKeysEvidenceItemDtoKindEnum),
    );
    yield r'result';
    yield serializers.serialize(
      object.result,
      specifiedType: const FullType(SecurityKeysEvidenceItemDtoResultEnum),
    );
    yield r'population_count';
    yield serializers.serialize(
      object.populationCount,
      specifiedType: const FullType(num),
    );
    yield r'captured_at';
    yield serializers.serialize(
      object.capturedAt,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    SecurityKeysEvidenceItemDto object, {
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
    required SecurityKeysEvidenceItemDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'kind':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      SecurityKeysEvidenceItemDtoKindEnum,
                    ),
                  )
                  as SecurityKeysEvidenceItemDtoKindEnum;
          result.kind = valueDes;
          break;
        case r'result':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      SecurityKeysEvidenceItemDtoResultEnum,
                    ),
                  )
                  as SecurityKeysEvidenceItemDtoResultEnum;
          result.result = valueDes;
          break;
        case r'population_count':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.populationCount = valueDes;
          break;
        case r'captured_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.capturedAt = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  SecurityKeysEvidenceItemDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = SecurityKeysEvidenceItemDtoBuilder();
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

class SecurityKeysEvidenceItemDtoKindEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'SCAN')
  static const SecurityKeysEvidenceItemDtoKindEnum SCAN =
      _$securityKeysEvidenceItemDtoKindEnum_SCAN;
  @BuiltValueEnumConst(wireName: r'PROVENANCE')
  static const SecurityKeysEvidenceItemDtoKindEnum PROVENANCE =
      _$securityKeysEvidenceItemDtoKindEnum_PROVENANCE;
  @BuiltValueEnumConst(wireName: r'HEADERS')
  static const SecurityKeysEvidenceItemDtoKindEnum HEADERS =
      _$securityKeysEvidenceItemDtoKindEnum_HEADERS;
  @BuiltValueEnumConst(wireName: r'SBOM')
  static const SecurityKeysEvidenceItemDtoKindEnum SBOM =
      _$securityKeysEvidenceItemDtoKindEnum_SBOM;
  @BuiltValueEnumConst(wireName: r'DEPLOYMENT')
  static const SecurityKeysEvidenceItemDtoKindEnum DEPLOYMENT =
      _$securityKeysEvidenceItemDtoKindEnum_DEPLOYMENT;

  static Serializer<SecurityKeysEvidenceItemDtoKindEnum> get serializer =>
      _$securityKeysEvidenceItemDtoKindEnumSerializer;

  const SecurityKeysEvidenceItemDtoKindEnum._(String name) : super(name);

  static BuiltSet<SecurityKeysEvidenceItemDtoKindEnum> get values =>
      _$securityKeysEvidenceItemDtoKindEnumValues;
  static SecurityKeysEvidenceItemDtoKindEnum valueOf(String name) =>
      _$securityKeysEvidenceItemDtoKindEnumValueOf(name);
}

class SecurityKeysEvidenceItemDtoResultEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'PASS')
  static const SecurityKeysEvidenceItemDtoResultEnum PASS =
      _$securityKeysEvidenceItemDtoResultEnum_PASS;
  @BuiltValueEnumConst(wireName: r'FAIL')
  static const SecurityKeysEvidenceItemDtoResultEnum FAIL =
      _$securityKeysEvidenceItemDtoResultEnum_FAIL;

  static Serializer<SecurityKeysEvidenceItemDtoResultEnum> get serializer =>
      _$securityKeysEvidenceItemDtoResultEnumSerializer;

  const SecurityKeysEvidenceItemDtoResultEnum._(String name) : super(name);

  static BuiltSet<SecurityKeysEvidenceItemDtoResultEnum> get values =>
      _$securityKeysEvidenceItemDtoResultEnumValues;
  static SecurityKeysEvidenceItemDtoResultEnum valueOf(String name) =>
      _$securityKeysEvidenceItemDtoResultEnumValueOf(name);
}
