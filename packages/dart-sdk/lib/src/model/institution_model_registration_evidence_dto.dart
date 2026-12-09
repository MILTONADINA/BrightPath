//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'institution_model_registration_evidence_dto.g.dart';

/// InstitutionModelRegistrationEvidenceDto
///
/// Properties:
/// * [intentId] - Client intent id (idempotency).
/// * [checklistItemId]
/// * [evidenceSource]
/// * [evidenceRef] - Typed evidence reference.
/// * [supersedesBindingId] - Correction: the current binding this one supersedes.
@BuiltValue()
abstract class InstitutionModelRegistrationEvidenceDto
    implements
        Built<
          InstitutionModelRegistrationEvidenceDto,
          InstitutionModelRegistrationEvidenceDtoBuilder
        > {
  /// Client intent id (idempotency).
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  @BuiltValueField(wireName: r'checklist_item_id')
  String get checklistItemId;

  @BuiltValueField(wireName: r'evidence_source')
  InstitutionModelRegistrationEvidenceDtoEvidenceSourceEnum get evidenceSource;
  // enum evidenceSourceEnum {  institution_record,  uploaded_document,  placement_dates,  };

  /// Typed evidence reference.
  @BuiltValueField(wireName: r'evidence_ref')
  String get evidenceRef;

  /// Correction: the current binding this one supersedes.
  @BuiltValueField(wireName: r'supersedes_binding_id')
  String? get supersedesBindingId;

  InstitutionModelRegistrationEvidenceDto._();

  factory InstitutionModelRegistrationEvidenceDto([
    void updates(InstitutionModelRegistrationEvidenceDtoBuilder b),
  ]) = _$InstitutionModelRegistrationEvidenceDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(InstitutionModelRegistrationEvidenceDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<InstitutionModelRegistrationEvidenceDto> get serializer =>
      _$InstitutionModelRegistrationEvidenceDtoSerializer();
}

class _$InstitutionModelRegistrationEvidenceDtoSerializer
    implements PrimitiveSerializer<InstitutionModelRegistrationEvidenceDto> {
  @override
  final Iterable<Type> types = const [
    InstitutionModelRegistrationEvidenceDto,
    _$InstitutionModelRegistrationEvidenceDto,
  ];

  @override
  final String wireName = r'InstitutionModelRegistrationEvidenceDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    InstitutionModelRegistrationEvidenceDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'checklist_item_id';
    yield serializers.serialize(
      object.checklistItemId,
      specifiedType: const FullType(String),
    );
    yield r'evidence_source';
    yield serializers.serialize(
      object.evidenceSource,
      specifiedType: const FullType(
        InstitutionModelRegistrationEvidenceDtoEvidenceSourceEnum,
      ),
    );
    yield r'evidence_ref';
    yield serializers.serialize(
      object.evidenceRef,
      specifiedType: const FullType(String),
    );
    if (object.supersedesBindingId != null) {
      yield r'supersedes_binding_id';
      yield serializers.serialize(
        object.supersedesBindingId,
        specifiedType: const FullType.nullable(String),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    InstitutionModelRegistrationEvidenceDto object, {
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
    required InstitutionModelRegistrationEvidenceDtoBuilder result,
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
        case r'checklist_item_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.checklistItemId = valueDes;
          break;
        case r'evidence_source':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      InstitutionModelRegistrationEvidenceDtoEvidenceSourceEnum,
                    ),
                  )
                  as InstitutionModelRegistrationEvidenceDtoEvidenceSourceEnum;
          result.evidenceSource = valueDes;
          break;
        case r'evidence_ref':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.evidenceRef = valueDes;
          break;
        case r'supersedes_binding_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.supersedesBindingId = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  InstitutionModelRegistrationEvidenceDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = InstitutionModelRegistrationEvidenceDtoBuilder();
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

class InstitutionModelRegistrationEvidenceDtoEvidenceSourceEnum
    extends EnumClass {
  @BuiltValueEnumConst(wireName: r'institution_record')
  static const InstitutionModelRegistrationEvidenceDtoEvidenceSourceEnum
  institutionRecord =
      _$institutionModelRegistrationEvidenceDtoEvidenceSourceEnum_institutionRecord;
  @BuiltValueEnumConst(wireName: r'uploaded_document')
  static const InstitutionModelRegistrationEvidenceDtoEvidenceSourceEnum
  uploadedDocument =
      _$institutionModelRegistrationEvidenceDtoEvidenceSourceEnum_uploadedDocument;
  @BuiltValueEnumConst(wireName: r'placement_dates')
  static const InstitutionModelRegistrationEvidenceDtoEvidenceSourceEnum
  placementDates =
      _$institutionModelRegistrationEvidenceDtoEvidenceSourceEnum_placementDates;

  static Serializer<InstitutionModelRegistrationEvidenceDtoEvidenceSourceEnum>
  get serializer =>
      _$institutionModelRegistrationEvidenceDtoEvidenceSourceEnumSerializer;

  const InstitutionModelRegistrationEvidenceDtoEvidenceSourceEnum._(String name)
    : super(name);

  static BuiltSet<InstitutionModelRegistrationEvidenceDtoEvidenceSourceEnum>
  get values =>
      _$institutionModelRegistrationEvidenceDtoEvidenceSourceEnumValues;
  static InstitutionModelRegistrationEvidenceDtoEvidenceSourceEnum valueOf(
    String name,
  ) => _$institutionModelRegistrationEvidenceDtoEvidenceSourceEnumValueOf(name);
}
