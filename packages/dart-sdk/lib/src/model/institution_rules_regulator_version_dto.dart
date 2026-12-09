//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/date.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'institution_rules_regulator_version_dto.g.dart';

/// InstitutionRulesRegulatorVersionDto
///
/// Properties:
/// * [organizationId] - Leaf school (ADR-006).
/// * [intentId] - Client intent id (idempotency).
/// * [baseVersionNo] - The latest version number the caller saw (0 for the first version). A stale value answers 409.
/// * [sourceDocumentRef] - Reference to the reviewed source document this version transcribes.
/// * [regulatorName]
/// * [jurisdictionCountry] - ISO 3166-1 alpha-2 code.
/// * [effectiveFrom]
@BuiltValue()
abstract class InstitutionRulesRegulatorVersionDto
    implements
        Built<
          InstitutionRulesRegulatorVersionDto,
          InstitutionRulesRegulatorVersionDtoBuilder
        > {
  /// Leaf school (ADR-006).
  @BuiltValueField(wireName: r'organization_id')
  String get organizationId;

  /// Client intent id (idempotency).
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  /// The latest version number the caller saw (0 for the first version). A stale value answers 409.
  @BuiltValueField(wireName: r'base_version_no')
  num get baseVersionNo;

  /// Reference to the reviewed source document this version transcribes.
  @BuiltValueField(wireName: r'source_document_ref')
  String get sourceDocumentRef;

  @BuiltValueField(wireName: r'regulator_name')
  String get regulatorName;

  /// ISO 3166-1 alpha-2 code.
  @BuiltValueField(wireName: r'jurisdiction_country')
  String get jurisdictionCountry;

  @BuiltValueField(wireName: r'effective_from')
  Date get effectiveFrom;

  InstitutionRulesRegulatorVersionDto._();

  factory InstitutionRulesRegulatorVersionDto([
    void updates(InstitutionRulesRegulatorVersionDtoBuilder b),
  ]) = _$InstitutionRulesRegulatorVersionDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(InstitutionRulesRegulatorVersionDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<InstitutionRulesRegulatorVersionDto> get serializer =>
      _$InstitutionRulesRegulatorVersionDtoSerializer();
}

class _$InstitutionRulesRegulatorVersionDtoSerializer
    implements PrimitiveSerializer<InstitutionRulesRegulatorVersionDto> {
  @override
  final Iterable<Type> types = const [
    InstitutionRulesRegulatorVersionDto,
    _$InstitutionRulesRegulatorVersionDto,
  ];

  @override
  final String wireName = r'InstitutionRulesRegulatorVersionDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    InstitutionRulesRegulatorVersionDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'organization_id';
    yield serializers.serialize(
      object.organizationId,
      specifiedType: const FullType(String),
    );
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'base_version_no';
    yield serializers.serialize(
      object.baseVersionNo,
      specifiedType: const FullType(num),
    );
    yield r'source_document_ref';
    yield serializers.serialize(
      object.sourceDocumentRef,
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
  }

  @override
  Object serialize(
    Serializers serializers,
    InstitutionRulesRegulatorVersionDto object, {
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
    required InstitutionRulesRegulatorVersionDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'organization_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.organizationId = valueDes;
          break;
        case r'intent_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.intentId = valueDes;
          break;
        case r'base_version_no':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.baseVersionNo = valueDes;
          break;
        case r'source_document_ref':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.sourceDocumentRef = valueDes;
          break;
        case r'regulator_name':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.regulatorName = valueDes;
          break;
        case r'jurisdiction_country':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.jurisdictionCountry = valueDes;
          break;
        case r'effective_from':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(Date),
                  )
                  as Date;
          result.effectiveFrom = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  InstitutionRulesRegulatorVersionDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = InstitutionRulesRegulatorVersionDtoBuilder();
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
