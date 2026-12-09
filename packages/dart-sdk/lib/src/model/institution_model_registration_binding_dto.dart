//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'institution_model_registration_binding_dto.g.dart';

/// InstitutionModelRegistrationBindingDto
///
/// Properties:
/// * [id]
/// * [checklistItemId]
/// * [evidenceSource]
/// * [verificationState]
/// * [supersedesId]
/// * [expiresAt]
@BuiltValue()
abstract class InstitutionModelRegistrationBindingDto
    implements
        Built<
          InstitutionModelRegistrationBindingDto,
          InstitutionModelRegistrationBindingDtoBuilder
        > {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'checklist_item_id')
  String get checklistItemId;

  @BuiltValueField(wireName: r'evidence_source')
  InstitutionModelRegistrationBindingDtoEvidenceSourceEnum get evidenceSource;
  // enum evidenceSourceEnum {  institution_record,  uploaded_document,  placement_dates,  };

  @BuiltValueField(wireName: r'verification_state')
  InstitutionModelRegistrationBindingDtoVerificationStateEnum
  get verificationState;
  // enum verificationStateEnum {  verified,  pending,  expired,  disputed,  unverified,  };

  @BuiltValueField(wireName: r'supersedes_id')
  String? get supersedesId;

  @BuiltValueField(wireName: r'expires_at')
  DateTime? get expiresAt;

  InstitutionModelRegistrationBindingDto._();

  factory InstitutionModelRegistrationBindingDto([
    void updates(InstitutionModelRegistrationBindingDtoBuilder b),
  ]) = _$InstitutionModelRegistrationBindingDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(InstitutionModelRegistrationBindingDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<InstitutionModelRegistrationBindingDto> get serializer =>
      _$InstitutionModelRegistrationBindingDtoSerializer();
}

class _$InstitutionModelRegistrationBindingDtoSerializer
    implements PrimitiveSerializer<InstitutionModelRegistrationBindingDto> {
  @override
  final Iterable<Type> types = const [
    InstitutionModelRegistrationBindingDto,
    _$InstitutionModelRegistrationBindingDto,
  ];

  @override
  final String wireName = r'InstitutionModelRegistrationBindingDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    InstitutionModelRegistrationBindingDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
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
        InstitutionModelRegistrationBindingDtoEvidenceSourceEnum,
      ),
    );
    yield r'verification_state';
    yield serializers.serialize(
      object.verificationState,
      specifiedType: const FullType(
        InstitutionModelRegistrationBindingDtoVerificationStateEnum,
      ),
    );
    yield r'supersedes_id';
    yield object.supersedesId == null
        ? null
        : serializers.serialize(
            object.supersedesId,
            specifiedType: const FullType.nullable(String),
          );
    yield r'expires_at';
    yield object.expiresAt == null
        ? null
        : serializers.serialize(
            object.expiresAt,
            specifiedType: const FullType.nullable(DateTime),
          );
  }

  @override
  Object serialize(
    Serializers serializers,
    InstitutionModelRegistrationBindingDto object, {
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
    required InstitutionModelRegistrationBindingDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.id = valueDes;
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
                      InstitutionModelRegistrationBindingDtoEvidenceSourceEnum,
                    ),
                  )
                  as InstitutionModelRegistrationBindingDtoEvidenceSourceEnum;
          result.evidenceSource = valueDes;
          break;
        case r'verification_state':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      InstitutionModelRegistrationBindingDtoVerificationStateEnum,
                    ),
                  )
                  as InstitutionModelRegistrationBindingDtoVerificationStateEnum;
          result.verificationState = valueDes;
          break;
        case r'supersedes_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.supersedesId = valueDes;
          break;
        case r'expires_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(DateTime),
                  )
                  as DateTime?;
          if (valueDes == null) continue;
          result.expiresAt = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  InstitutionModelRegistrationBindingDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = InstitutionModelRegistrationBindingDtoBuilder();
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

class InstitutionModelRegistrationBindingDtoEvidenceSourceEnum
    extends EnumClass {
  @BuiltValueEnumConst(wireName: r'institution_record')
  static const InstitutionModelRegistrationBindingDtoEvidenceSourceEnum
  institutionRecord =
      _$institutionModelRegistrationBindingDtoEvidenceSourceEnum_institutionRecord;
  @BuiltValueEnumConst(wireName: r'uploaded_document')
  static const InstitutionModelRegistrationBindingDtoEvidenceSourceEnum
  uploadedDocument =
      _$institutionModelRegistrationBindingDtoEvidenceSourceEnum_uploadedDocument;
  @BuiltValueEnumConst(wireName: r'placement_dates')
  static const InstitutionModelRegistrationBindingDtoEvidenceSourceEnum
  placementDates =
      _$institutionModelRegistrationBindingDtoEvidenceSourceEnum_placementDates;

  static Serializer<InstitutionModelRegistrationBindingDtoEvidenceSourceEnum>
  get serializer =>
      _$institutionModelRegistrationBindingDtoEvidenceSourceEnumSerializer;

  const InstitutionModelRegistrationBindingDtoEvidenceSourceEnum._(String name)
    : super(name);

  static BuiltSet<InstitutionModelRegistrationBindingDtoEvidenceSourceEnum>
  get values =>
      _$institutionModelRegistrationBindingDtoEvidenceSourceEnumValues;
  static InstitutionModelRegistrationBindingDtoEvidenceSourceEnum valueOf(
    String name,
  ) => _$institutionModelRegistrationBindingDtoEvidenceSourceEnumValueOf(name);
}

class InstitutionModelRegistrationBindingDtoVerificationStateEnum
    extends EnumClass {
  @BuiltValueEnumConst(wireName: r'verified')
  static const InstitutionModelRegistrationBindingDtoVerificationStateEnum
  verified =
      _$institutionModelRegistrationBindingDtoVerificationStateEnum_verified;
  @BuiltValueEnumConst(wireName: r'pending')
  static const InstitutionModelRegistrationBindingDtoVerificationStateEnum
  pending =
      _$institutionModelRegistrationBindingDtoVerificationStateEnum_pending;
  @BuiltValueEnumConst(wireName: r'expired')
  static const InstitutionModelRegistrationBindingDtoVerificationStateEnum
  expired =
      _$institutionModelRegistrationBindingDtoVerificationStateEnum_expired;
  @BuiltValueEnumConst(wireName: r'disputed')
  static const InstitutionModelRegistrationBindingDtoVerificationStateEnum
  disputed =
      _$institutionModelRegistrationBindingDtoVerificationStateEnum_disputed;
  @BuiltValueEnumConst(wireName: r'unverified')
  static const InstitutionModelRegistrationBindingDtoVerificationStateEnum
  unverified =
      _$institutionModelRegistrationBindingDtoVerificationStateEnum_unverified;

  static Serializer<InstitutionModelRegistrationBindingDtoVerificationStateEnum>
  get serializer =>
      _$institutionModelRegistrationBindingDtoVerificationStateEnumSerializer;

  const InstitutionModelRegistrationBindingDtoVerificationStateEnum._(
    String name,
  ) : super(name);

  static BuiltSet<InstitutionModelRegistrationBindingDtoVerificationStateEnum>
  get values =>
      _$institutionModelRegistrationBindingDtoVerificationStateEnumValues;
  static InstitutionModelRegistrationBindingDtoVerificationStateEnum valueOf(
    String name,
  ) => _$institutionModelRegistrationBindingDtoVerificationStateEnumValueOf(
    name,
  );
}
