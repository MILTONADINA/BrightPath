//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'exchange_platform_decision_dto.g.dart';

/// ExchangePlatformDecisionDto
///
/// Properties:
/// * [sourceRef]
/// * [sourceVersion]
/// * [decision]
/// * [reviewRef]
/// * [reason]
/// * [family]
@BuiltValue()
abstract class ExchangePlatformDecisionDto
    implements
        Built<ExchangePlatformDecisionDto, ExchangePlatformDecisionDtoBuilder> {
  @BuiltValueField(wireName: r'source_ref')
  String get sourceRef;

  @BuiltValueField(wireName: r'source_version')
  num get sourceVersion;

  @BuiltValueField(wireName: r'decision')
  ExchangePlatformDecisionDtoDecisionEnum get decision;
  // enum decisionEnum {  reviewed,  revoked,  };

  @BuiltValueField(wireName: r'review_ref')
  String get reviewRef;

  @BuiltValueField(wireName: r'reason')
  String get reason;

  @BuiltValueField(wireName: r'family')
  ExchangePlatformDecisionDtoFamilyEnum get family;
  // enum familyEnum {  exchange_connections,  exchange_schema_versions,  };

  ExchangePlatformDecisionDto._();

  factory ExchangePlatformDecisionDto(
          [void updates(ExchangePlatformDecisionDtoBuilder b)]) =
      _$ExchangePlatformDecisionDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(ExchangePlatformDecisionDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<ExchangePlatformDecisionDto> get serializer =>
      _$ExchangePlatformDecisionDtoSerializer();
}

class _$ExchangePlatformDecisionDtoSerializer
    implements PrimitiveSerializer<ExchangePlatformDecisionDto> {
  @override
  final Iterable<Type> types = const [
    ExchangePlatformDecisionDto,
    _$ExchangePlatformDecisionDto
  ];

  @override
  final String wireName = r'ExchangePlatformDecisionDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    ExchangePlatformDecisionDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'source_ref';
    yield serializers.serialize(
      object.sourceRef,
      specifiedType: const FullType(String),
    );
    yield r'source_version';
    yield serializers.serialize(
      object.sourceVersion,
      specifiedType: const FullType(num),
    );
    yield r'decision';
    yield serializers.serialize(
      object.decision,
      specifiedType: const FullType(ExchangePlatformDecisionDtoDecisionEnum),
    );
    yield r'review_ref';
    yield serializers.serialize(
      object.reviewRef,
      specifiedType: const FullType(String),
    );
    yield r'reason';
    yield serializers.serialize(
      object.reason,
      specifiedType: const FullType(String),
    );
    yield r'family';
    yield serializers.serialize(
      object.family,
      specifiedType: const FullType(ExchangePlatformDecisionDtoFamilyEnum),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    ExchangePlatformDecisionDto object, {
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
    required ExchangePlatformDecisionDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'source_ref':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.sourceRef = valueDes;
          break;
        case r'source_version':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(num),
          ) as num;
          result.sourceVersion = valueDes;
          break;
        case r'decision':
          final valueDes = serializers.deserialize(
            value,
            specifiedType:
                const FullType(ExchangePlatformDecisionDtoDecisionEnum),
          ) as ExchangePlatformDecisionDtoDecisionEnum;
          result.decision = valueDes;
          break;
        case r'review_ref':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.reviewRef = valueDes;
          break;
        case r'reason':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.reason = valueDes;
          break;
        case r'family':
          final valueDes = serializers.deserialize(
            value,
            specifiedType:
                const FullType(ExchangePlatformDecisionDtoFamilyEnum),
          ) as ExchangePlatformDecisionDtoFamilyEnum;
          result.family = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  ExchangePlatformDecisionDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = ExchangePlatformDecisionDtoBuilder();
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

class ExchangePlatformDecisionDtoDecisionEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'reviewed')
  static const ExchangePlatformDecisionDtoDecisionEnum reviewed =
      _$exchangePlatformDecisionDtoDecisionEnum_reviewed;
  @BuiltValueEnumConst(wireName: r'revoked')
  static const ExchangePlatformDecisionDtoDecisionEnum revoked =
      _$exchangePlatformDecisionDtoDecisionEnum_revoked;

  static Serializer<ExchangePlatformDecisionDtoDecisionEnum> get serializer =>
      _$exchangePlatformDecisionDtoDecisionEnumSerializer;

  const ExchangePlatformDecisionDtoDecisionEnum._(String name) : super(name);

  static BuiltSet<ExchangePlatformDecisionDtoDecisionEnum> get values =>
      _$exchangePlatformDecisionDtoDecisionEnumValues;
  static ExchangePlatformDecisionDtoDecisionEnum valueOf(String name) =>
      _$exchangePlatformDecisionDtoDecisionEnumValueOf(name);
}

class ExchangePlatformDecisionDtoFamilyEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'exchange_connections')
  static const ExchangePlatformDecisionDtoFamilyEnum exchangeConnections =
      _$exchangePlatformDecisionDtoFamilyEnum_exchangeConnections;
  @BuiltValueEnumConst(wireName: r'exchange_schema_versions')
  static const ExchangePlatformDecisionDtoFamilyEnum exchangeSchemaVersions =
      _$exchangePlatformDecisionDtoFamilyEnum_exchangeSchemaVersions;

  static Serializer<ExchangePlatformDecisionDtoFamilyEnum> get serializer =>
      _$exchangePlatformDecisionDtoFamilyEnumSerializer;

  const ExchangePlatformDecisionDtoFamilyEnum._(String name) : super(name);

  static BuiltSet<ExchangePlatformDecisionDtoFamilyEnum> get values =>
      _$exchangePlatformDecisionDtoFamilyEnumValues;
  static ExchangePlatformDecisionDtoFamilyEnum valueOf(String name) =>
      _$exchangePlatformDecisionDtoFamilyEnumValueOf(name);
}
