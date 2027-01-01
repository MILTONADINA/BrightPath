//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/date.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'institution_rules_regulator_version_response_dto.g.dart';

/// InstitutionRulesRegulatorVersionResponseDto
///
/// Properties:
/// * [id]
/// * [organizationId]
/// * [versionNo]
/// * [supersedesId]
/// * [sourceDocumentRef]
/// * [createdAt]
/// * [replayed] - True when the intent replayed a stored version.
/// * [regulatorId]
/// * [regulatorName]
/// * [jurisdictionCountry]
/// * [effectiveFrom]
/// * [sourceDocumentDate] - Date of the source document, as the school recorded it.
@BuiltValue()
abstract class InstitutionRulesRegulatorVersionResponseDto
    implements
        Built<InstitutionRulesRegulatorVersionResponseDto,
            InstitutionRulesRegulatorVersionResponseDtoBuilder> {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'organization_id')
  String get organizationId;

  @BuiltValueField(wireName: r'version_no')
  num get versionNo;

  @BuiltValueField(wireName: r'supersedes_id')
  String? get supersedesId;

  @BuiltValueField(wireName: r'source_document_ref')
  String get sourceDocumentRef;

  @BuiltValueField(wireName: r'created_at')
  DateTime get createdAt;

  /// True when the intent replayed a stored version.
  @BuiltValueField(wireName: r'replayed')
  bool get replayed;

  @BuiltValueField(wireName: r'regulator_id')
  String get regulatorId;

  @BuiltValueField(wireName: r'regulator_name')
  String get regulatorName;

  @BuiltValueField(wireName: r'jurisdiction_country')
  String get jurisdictionCountry;

  @BuiltValueField(wireName: r'effective_from')
  Date get effectiveFrom;

  /// Date of the source document, as the school recorded it.
  @BuiltValueField(wireName: r'source_document_date')
  Date? get sourceDocumentDate;

  InstitutionRulesRegulatorVersionResponseDto._();

  factory InstitutionRulesRegulatorVersionResponseDto(
          [void updates(
              InstitutionRulesRegulatorVersionResponseDtoBuilder b)]) =
      _$InstitutionRulesRegulatorVersionResponseDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(InstitutionRulesRegulatorVersionResponseDtoBuilder b) =>
      b;

  @BuiltValueSerializer(custom: true)
  static Serializer<InstitutionRulesRegulatorVersionResponseDto>
      get serializer =>
          _$InstitutionRulesRegulatorVersionResponseDtoSerializer();
}

class _$InstitutionRulesRegulatorVersionResponseDtoSerializer
    implements
        PrimitiveSerializer<InstitutionRulesRegulatorVersionResponseDto> {
  @override
  final Iterable<Type> types = const [
    InstitutionRulesRegulatorVersionResponseDto,
    _$InstitutionRulesRegulatorVersionResponseDto
  ];

  @override
  final String wireName = r'InstitutionRulesRegulatorVersionResponseDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    InstitutionRulesRegulatorVersionResponseDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    yield r'organization_id';
    yield serializers.serialize(
      object.organizationId,
      specifiedType: const FullType(String),
    );
    yield r'version_no';
    yield serializers.serialize(
      object.versionNo,
      specifiedType: const FullType(num),
    );
    yield r'supersedes_id';
    yield object.supersedesId == null
        ? null
        : serializers.serialize(
            object.supersedesId,
            specifiedType: const FullType.nullable(String),
          );
    yield r'source_document_ref';
    yield serializers.serialize(
      object.sourceDocumentRef,
      specifiedType: const FullType(String),
    );
    yield r'created_at';
    yield serializers.serialize(
      object.createdAt,
      specifiedType: const FullType(DateTime),
    );
    yield r'replayed';
    yield serializers.serialize(
      object.replayed,
      specifiedType: const FullType(bool),
    );
    yield r'regulator_id';
    yield serializers.serialize(
      object.regulatorId,
      specifiedType: const FullType(String),
    );
    yield r'regulator_name';
    yield serializers.serialize(
      object.regulatorName,
      specifiedType: const FullType(String),
    );
    yield r'jurisdiction_country';
    yield serializers.serialize(
      object.jurisdictionCountry,
      specifiedType: const FullType(String),
    );
    yield r'effective_from';
    yield serializers.serialize(
      object.effectiveFrom,
      specifiedType: const FullType(Date),
    );
    if (object.sourceDocumentDate != null) {
      yield r'source_document_date';
      yield serializers.serialize(
        object.sourceDocumentDate,
        specifiedType: const FullType.nullable(Date),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    InstitutionRulesRegulatorVersionResponseDto object, {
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
    required InstitutionRulesRegulatorVersionResponseDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.id = valueDes;
          break;
        case r'organization_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.organizationId = valueDes;
          break;
        case r'version_no':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(num),
          ) as num;
          result.versionNo = valueDes;
          break;
        case r'supersedes_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType.nullable(String),
          ) as String?;
          if (valueDes == null) continue;
          result.supersedesId = valueDes;
          break;
        case r'source_document_ref':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.sourceDocumentRef = valueDes;
          break;
        case r'created_at':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(DateTime),
          ) as DateTime;
          result.createdAt = valueDes;
          break;
        case r'replayed':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(bool),
          ) as bool;
          result.replayed = valueDes;
          break;
        case r'regulator_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.regulatorId = valueDes;
          break;
        case r'regulator_name':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.regulatorName = valueDes;
          break;
        case r'jurisdiction_country':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.jurisdictionCountry = valueDes;
          break;
        case r'effective_from':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(Date),
          ) as Date;
          result.effectiveFrom = valueDes;
          break;
        case r'source_document_date':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType.nullable(Date),
          ) as Date?;
          if (valueDes == null) continue;
          result.sourceDocumentDate = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  InstitutionRulesRegulatorVersionResponseDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = InstitutionRulesRegulatorVersionResponseDtoBuilder();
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
