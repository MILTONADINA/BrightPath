//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'exchange_platform_publication_dto.g.dart';

/// ExchangePlatformPublicationDto
///
/// Properties:
/// * [sourceRef]
/// * [sourceVersion]
/// * [family]
@BuiltValue()
abstract class ExchangePlatformPublicationDto
    implements
        Built<ExchangePlatformPublicationDto,
            ExchangePlatformPublicationDtoBuilder> {
  @BuiltValueField(wireName: r'source_ref')
  String get sourceRef;

  @BuiltValueField(wireName: r'source_version')
  num get sourceVersion;

  @BuiltValueField(wireName: r'family')
  ExchangePlatformPublicationDtoFamilyEnum get family;
  // enum familyEnum {  exchange_connections,  exchange_schema_versions,  };

  ExchangePlatformPublicationDto._();

  factory ExchangePlatformPublicationDto(
          [void updates(ExchangePlatformPublicationDtoBuilder b)]) =
      _$ExchangePlatformPublicationDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(ExchangePlatformPublicationDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<ExchangePlatformPublicationDto> get serializer =>
      _$ExchangePlatformPublicationDtoSerializer();
}

class _$ExchangePlatformPublicationDtoSerializer
    implements PrimitiveSerializer<ExchangePlatformPublicationDto> {
  @override
  final Iterable<Type> types = const [
    ExchangePlatformPublicationDto,
    _$ExchangePlatformPublicationDto
  ];

  @override
  final String wireName = r'ExchangePlatformPublicationDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    ExchangePlatformPublicationDto object, {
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
    yield r'family';
    yield serializers.serialize(
      object.family,
      specifiedType: const FullType(ExchangePlatformPublicationDtoFamilyEnum),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    ExchangePlatformPublicationDto object, {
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
    required ExchangePlatformPublicationDtoBuilder result,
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
        case r'family':
          final valueDes = serializers.deserialize(
            value,
            specifiedType:
                const FullType(ExchangePlatformPublicationDtoFamilyEnum),
          ) as ExchangePlatformPublicationDtoFamilyEnum;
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
  ExchangePlatformPublicationDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = ExchangePlatformPublicationDtoBuilder();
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

class ExchangePlatformPublicationDtoFamilyEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'exchange_connections')
  static const ExchangePlatformPublicationDtoFamilyEnum exchangeConnections =
      _$exchangePlatformPublicationDtoFamilyEnum_exchangeConnections;
  @BuiltValueEnumConst(wireName: r'exchange_schema_versions')
  static const ExchangePlatformPublicationDtoFamilyEnum exchangeSchemaVersions =
      _$exchangePlatformPublicationDtoFamilyEnum_exchangeSchemaVersions;

  static Serializer<ExchangePlatformPublicationDtoFamilyEnum> get serializer =>
      _$exchangePlatformPublicationDtoFamilyEnumSerializer;

  const ExchangePlatformPublicationDtoFamilyEnum._(String name) : super(name);

  static BuiltSet<ExchangePlatformPublicationDtoFamilyEnum> get values =>
      _$exchangePlatformPublicationDtoFamilyEnumValues;
  static ExchangePlatformPublicationDtoFamilyEnum valueOf(String name) =>
      _$exchangePlatformPublicationDtoFamilyEnumValueOf(name);
}
