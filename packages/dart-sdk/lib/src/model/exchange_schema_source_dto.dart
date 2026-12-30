//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/date.dart';
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'exchange_schema_source_dto.g.dart';

/// ExchangeSchemaSourceDto
///
/// Properties:
/// * [sourceRef]
/// * [sourceVersion]
/// * [publicationVersion]
/// * [supersedesId]
/// * [effectiveFrom] - Source validity start
/// * [effectiveTo] - Source validity end
/// * [provenanceRef]
/// * [reason]
/// * [connection]
/// * [connectionPublicationId]
/// * [version]
/// * [schemaEffectiveFrom]
/// * [schemaEffectiveTo]
/// * [legalOwner]
/// * [certificationStatus]
@BuiltValue()
abstract class ExchangeSchemaSourceDto
    implements Built<ExchangeSchemaSourceDto, ExchangeSchemaSourceDtoBuilder> {
  @BuiltValueField(wireName: r'source_ref')
  String get sourceRef;

  @BuiltValueField(wireName: r'source_version')
  num get sourceVersion;

  @BuiltValueField(wireName: r'publication_version')
  num get publicationVersion;

  @BuiltValueField(wireName: r'supersedes_id')
  String? get supersedesId;

  /// Source validity start
  @BuiltValueField(wireName: r'effective_from')
  DateTime get effectiveFrom;

  /// Source validity end
  @BuiltValueField(wireName: r'effective_to')
  DateTime get effectiveTo;

  @BuiltValueField(wireName: r'provenance_ref')
  String get provenanceRef;

  @BuiltValueField(wireName: r'reason')
  String get reason;

  @BuiltValueField(wireName: r'connection')
  String get connection;

  @BuiltValueField(wireName: r'connection_publication_id')
  String get connectionPublicationId;

  @BuiltValueField(wireName: r'version')
  String get version;

  @BuiltValueField(wireName: r'schema_effective_from')
  Date get schemaEffectiveFrom;

  @BuiltValueField(wireName: r'schema_effective_to')
  Date? get schemaEffectiveTo;

  @BuiltValueField(wireName: r'legal_owner')
  String get legalOwner;

  @BuiltValueField(wireName: r'certification_status')
  ExchangeSchemaSourceDtoCertificationStatusEnum get certificationStatus;
  // enum certificationStatusEnum {  sandbox,  certified,  };

  ExchangeSchemaSourceDto._();

  factory ExchangeSchemaSourceDto(
          [void updates(ExchangeSchemaSourceDtoBuilder b)]) =
      _$ExchangeSchemaSourceDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(ExchangeSchemaSourceDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<ExchangeSchemaSourceDto> get serializer =>
      _$ExchangeSchemaSourceDtoSerializer();
}

class _$ExchangeSchemaSourceDtoSerializer
    implements PrimitiveSerializer<ExchangeSchemaSourceDto> {
  @override
  final Iterable<Type> types = const [
    ExchangeSchemaSourceDto,
    _$ExchangeSchemaSourceDto
  ];

  @override
  final String wireName = r'ExchangeSchemaSourceDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    ExchangeSchemaSourceDto object, {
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
    yield r'publication_version';
    yield serializers.serialize(
      object.publicationVersion,
      specifiedType: const FullType(num),
    );
    if (object.supersedesId != null) {
      yield r'supersedes_id';
      yield serializers.serialize(
        object.supersedesId,
        specifiedType: const FullType(String),
      );
    }
    yield r'effective_from';
    yield serializers.serialize(
      object.effectiveFrom,
      specifiedType: const FullType(DateTime),
    );
    yield r'effective_to';
    yield serializers.serialize(
      object.effectiveTo,
      specifiedType: const FullType(DateTime),
    );
    yield r'provenance_ref';
    yield serializers.serialize(
      object.provenanceRef,
      specifiedType: const FullType(String),
    );
    yield r'reason';
    yield serializers.serialize(
      object.reason,
      specifiedType: const FullType(String),
    );
    yield r'connection';
    yield serializers.serialize(
      object.connection,
      specifiedType: const FullType(String),
    );
    yield r'connection_publication_id';
    yield serializers.serialize(
      object.connectionPublicationId,
      specifiedType: const FullType(String),
    );
    yield r'version';
    yield serializers.serialize(
      object.version,
      specifiedType: const FullType(String),
    );
    yield r'schema_effective_from';
    yield serializers.serialize(
      object.schemaEffectiveFrom,
      specifiedType: const FullType(Date),
    );
    if (object.schemaEffectiveTo != null) {
      yield r'schema_effective_to';
      yield serializers.serialize(
        object.schemaEffectiveTo,
        specifiedType: const FullType(Date),
      );
    }
    yield r'legal_owner';
    yield serializers.serialize(
      object.legalOwner,
      specifiedType: const FullType(String),
    );
    yield r'certification_status';
    yield serializers.serialize(
      object.certificationStatus,
      specifiedType:
          const FullType(ExchangeSchemaSourceDtoCertificationStatusEnum),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    ExchangeSchemaSourceDto object, {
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
    required ExchangeSchemaSourceDtoBuilder result,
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
        case r'publication_version':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(num),
          ) as num;
          result.publicationVersion = valueDes;
          break;
        case r'supersedes_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.supersedesId = valueDes;
          break;
        case r'effective_from':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(DateTime),
          ) as DateTime;
          result.effectiveFrom = valueDes;
          break;
        case r'effective_to':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(DateTime),
          ) as DateTime;
          result.effectiveTo = valueDes;
          break;
        case r'provenance_ref':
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
        case r'connection':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.connection = valueDes;
          break;
        case r'connection_publication_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.connectionPublicationId = valueDes;
          break;
        case r'version':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.version = valueDes;
          break;
        case r'schema_effective_from':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(Date),
          ) as Date;
          result.schemaEffectiveFrom = valueDes;
          break;
        case r'schema_effective_to':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(Date),
          ) as Date;
          result.schemaEffectiveTo = valueDes;
          break;
        case r'legal_owner':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.legalOwner = valueDes;
          break;
        case r'certification_status':
          final valueDes = serializers.deserialize(
            value,
            specifiedType:
                const FullType(ExchangeSchemaSourceDtoCertificationStatusEnum),
          ) as ExchangeSchemaSourceDtoCertificationStatusEnum;
          result.certificationStatus = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  ExchangeSchemaSourceDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = ExchangeSchemaSourceDtoBuilder();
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

class ExchangeSchemaSourceDtoCertificationStatusEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'sandbox')
  static const ExchangeSchemaSourceDtoCertificationStatusEnum sandbox =
      _$exchangeSchemaSourceDtoCertificationStatusEnum_sandbox;
  @BuiltValueEnumConst(wireName: r'certified')
  static const ExchangeSchemaSourceDtoCertificationStatusEnum certified =
      _$exchangeSchemaSourceDtoCertificationStatusEnum_certified;

  static Serializer<ExchangeSchemaSourceDtoCertificationStatusEnum>
      get serializer =>
          _$exchangeSchemaSourceDtoCertificationStatusEnumSerializer;

  const ExchangeSchemaSourceDtoCertificationStatusEnum._(String name)
      : super(name);

  static BuiltSet<ExchangeSchemaSourceDtoCertificationStatusEnum> get values =>
      _$exchangeSchemaSourceDtoCertificationStatusEnumValues;
  static ExchangeSchemaSourceDtoCertificationStatusEnum valueOf(String name) =>
      _$exchangeSchemaSourceDtoCertificationStatusEnumValueOf(name);
}
