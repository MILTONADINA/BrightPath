//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'alumni_story_subject_authority_dto.g.dart';

/// AlumniStorySubjectAuthorityDto
///
/// Properties:
/// * [intentId]
/// * [basis]
/// * [receiptRef] - Consent or legal-basis receipt reference
/// * [approvedFields]
@BuiltValue()
abstract class AlumniStorySubjectAuthorityDto
    implements
        Built<
          AlumniStorySubjectAuthorityDto,
          AlumniStorySubjectAuthorityDtoBuilder
        > {
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  @BuiltValueField(wireName: r'basis')
  AlumniStorySubjectAuthorityDtoBasisEnum get basis;
  // enum basisEnum {  SUBJECT_CONSENT,  LAWFUL_BASIS,  };

  /// Consent or legal-basis receipt reference
  @BuiltValueField(wireName: r'receipt_ref')
  String get receiptRef;

  @BuiltValueField(wireName: r'approved_fields')
  BuiltList<AlumniStorySubjectAuthorityDtoApprovedFieldsEnum>
  get approvedFields;
  // enum approvedFieldsEnum {  NAME,  GRADUATION_YEAR,  PROGRAMME,  HEADLINE,  BODY,  };

  AlumniStorySubjectAuthorityDto._();

  factory AlumniStorySubjectAuthorityDto([
    void updates(AlumniStorySubjectAuthorityDtoBuilder b),
  ]) = _$AlumniStorySubjectAuthorityDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(AlumniStorySubjectAuthorityDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<AlumniStorySubjectAuthorityDto> get serializer =>
      _$AlumniStorySubjectAuthorityDtoSerializer();
}

class _$AlumniStorySubjectAuthorityDtoSerializer
    implements PrimitiveSerializer<AlumniStorySubjectAuthorityDto> {
  @override
  final Iterable<Type> types = const [
    AlumniStorySubjectAuthorityDto,
    _$AlumniStorySubjectAuthorityDto,
  ];

  @override
  final String wireName = r'AlumniStorySubjectAuthorityDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    AlumniStorySubjectAuthorityDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'basis';
    yield serializers.serialize(
      object.basis,
      specifiedType: const FullType(AlumniStorySubjectAuthorityDtoBasisEnum),
    );
    yield r'receipt_ref';
    yield serializers.serialize(
      object.receiptRef,
      specifiedType: const FullType(String),
    );
    yield r'approved_fields';
    yield serializers.serialize(
      object.approvedFields,
      specifiedType: const FullType(BuiltList, [
        FullType(AlumniStorySubjectAuthorityDtoApprovedFieldsEnum),
      ]),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    AlumniStorySubjectAuthorityDto object, {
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
    required AlumniStorySubjectAuthorityDtoBuilder result,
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
        case r'basis':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      AlumniStorySubjectAuthorityDtoBasisEnum,
                    ),
                  )
                  as AlumniStorySubjectAuthorityDtoBasisEnum;
          result.basis = valueDes;
          break;
        case r'receipt_ref':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.receiptRef = valueDes;
          break;
        case r'approved_fields':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(
                        AlumniStorySubjectAuthorityDtoApprovedFieldsEnum,
                      ),
                    ]),
                  )
                  as BuiltList<
                    AlumniStorySubjectAuthorityDtoApprovedFieldsEnum
                  >;
          result.approvedFields.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  AlumniStorySubjectAuthorityDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = AlumniStorySubjectAuthorityDtoBuilder();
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

class AlumniStorySubjectAuthorityDtoBasisEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'SUBJECT_CONSENT')
  static const AlumniStorySubjectAuthorityDtoBasisEnum SUBJECT_CONSENT =
      _$alumniStorySubjectAuthorityDtoBasisEnum_SUBJECT_CONSENT;
  @BuiltValueEnumConst(wireName: r'LAWFUL_BASIS')
  static const AlumniStorySubjectAuthorityDtoBasisEnum LAWFUL_BASIS =
      _$alumniStorySubjectAuthorityDtoBasisEnum_LAWFUL_BASIS;

  static Serializer<AlumniStorySubjectAuthorityDtoBasisEnum> get serializer =>
      _$alumniStorySubjectAuthorityDtoBasisEnumSerializer;

  const AlumniStorySubjectAuthorityDtoBasisEnum._(String name) : super(name);

  static BuiltSet<AlumniStorySubjectAuthorityDtoBasisEnum> get values =>
      _$alumniStorySubjectAuthorityDtoBasisEnumValues;
  static AlumniStorySubjectAuthorityDtoBasisEnum valueOf(String name) =>
      _$alumniStorySubjectAuthorityDtoBasisEnumValueOf(name);
}

class AlumniStorySubjectAuthorityDtoApprovedFieldsEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'NAME')
  static const AlumniStorySubjectAuthorityDtoApprovedFieldsEnum NAME =
      _$alumniStorySubjectAuthorityDtoApprovedFieldsEnum_NAME;
  @BuiltValueEnumConst(wireName: r'GRADUATION_YEAR')
  static const AlumniStorySubjectAuthorityDtoApprovedFieldsEnum
  GRADUATION_YEAR =
      _$alumniStorySubjectAuthorityDtoApprovedFieldsEnum_GRADUATION_YEAR;
  @BuiltValueEnumConst(wireName: r'PROGRAMME')
  static const AlumniStorySubjectAuthorityDtoApprovedFieldsEnum PROGRAMME =
      _$alumniStorySubjectAuthorityDtoApprovedFieldsEnum_PROGRAMME;
  @BuiltValueEnumConst(wireName: r'HEADLINE')
  static const AlumniStorySubjectAuthorityDtoApprovedFieldsEnum HEADLINE =
      _$alumniStorySubjectAuthorityDtoApprovedFieldsEnum_HEADLINE;
  @BuiltValueEnumConst(wireName: r'BODY')
  static const AlumniStorySubjectAuthorityDtoApprovedFieldsEnum BODY =
      _$alumniStorySubjectAuthorityDtoApprovedFieldsEnum_BODY;

  static Serializer<AlumniStorySubjectAuthorityDtoApprovedFieldsEnum>
  get serializer =>
      _$alumniStorySubjectAuthorityDtoApprovedFieldsEnumSerializer;

  const AlumniStorySubjectAuthorityDtoApprovedFieldsEnum._(String name)
    : super(name);

  static BuiltSet<AlumniStorySubjectAuthorityDtoApprovedFieldsEnum>
  get values => _$alumniStorySubjectAuthorityDtoApprovedFieldsEnumValues;
  static AlumniStorySubjectAuthorityDtoApprovedFieldsEnum valueOf(
    String name,
  ) => _$alumniStorySubjectAuthorityDtoApprovedFieldsEnumValueOf(name);
}
