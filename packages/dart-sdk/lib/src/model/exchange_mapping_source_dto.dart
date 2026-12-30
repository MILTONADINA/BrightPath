//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/date.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'exchange_mapping_source_dto.g.dart';

/// ExchangeMappingSourceDto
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
/// * [internalId] - Student or staff record
/// * [externalId]
/// * [mappingEffectiveFrom]
/// * [mappingEffectiveTo]
/// * [verifiedEvidenceRef]
@BuiltValue()
abstract class ExchangeMappingSourceDto
    implements
        Built<ExchangeMappingSourceDto, ExchangeMappingSourceDtoBuilder> {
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

  /// Student or staff record
  @BuiltValueField(wireName: r'internal_id')
  String get internalId;

  @BuiltValueField(wireName: r'external_id')
  String get externalId;

  @BuiltValueField(wireName: r'mapping_effective_from')
  Date get mappingEffectiveFrom;

  @BuiltValueField(wireName: r'mapping_effective_to')
  Date? get mappingEffectiveTo;

  @BuiltValueField(wireName: r'verified_evidence_ref')
  String get verifiedEvidenceRef;

  ExchangeMappingSourceDto._();

  factory ExchangeMappingSourceDto(
          [void updates(ExchangeMappingSourceDtoBuilder b)]) =
      _$ExchangeMappingSourceDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(ExchangeMappingSourceDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<ExchangeMappingSourceDto> get serializer =>
      _$ExchangeMappingSourceDtoSerializer();
}

class _$ExchangeMappingSourceDtoSerializer
    implements PrimitiveSerializer<ExchangeMappingSourceDto> {
  @override
  final Iterable<Type> types = const [
    ExchangeMappingSourceDto,
    _$ExchangeMappingSourceDto
  ];

  @override
  final String wireName = r'ExchangeMappingSourceDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    ExchangeMappingSourceDto object, {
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
    yield r'internal_id';
    yield serializers.serialize(
      object.internalId,
      specifiedType: const FullType(String),
    );
    yield r'external_id';
    yield serializers.serialize(
      object.externalId,
      specifiedType: const FullType(String),
    );
    yield r'mapping_effective_from';
    yield serializers.serialize(
      object.mappingEffectiveFrom,
      specifiedType: const FullType(Date),
    );
    if (object.mappingEffectiveTo != null) {
      yield r'mapping_effective_to';
      yield serializers.serialize(
        object.mappingEffectiveTo,
        specifiedType: const FullType(Date),
      );
    }
    yield r'verified_evidence_ref';
    yield serializers.serialize(
      object.verifiedEvidenceRef,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    ExchangeMappingSourceDto object, {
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
    required ExchangeMappingSourceDtoBuilder result,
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
        case r'internal_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.internalId = valueDes;
          break;
        case r'external_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.externalId = valueDes;
          break;
        case r'mapping_effective_from':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(Date),
          ) as Date;
          result.mappingEffectiveFrom = valueDes;
          break;
        case r'mapping_effective_to':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(Date),
          ) as Date;
          result.mappingEffectiveTo = valueDes;
          break;
        case r'verified_evidence_ref':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.verifiedEvidenceRef = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  ExchangeMappingSourceDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = ExchangeMappingSourceDtoBuilder();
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
