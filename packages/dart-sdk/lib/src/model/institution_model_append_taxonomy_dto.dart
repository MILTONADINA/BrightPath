//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'institution_model_append_taxonomy_dto.g.dart';

/// InstitutionModelAppendTaxonomyDto
///
/// Properties:
/// * [intentId]
/// * [baseVersionNo] - Version this change was based on (optimistic).
/// * [institutionType]
/// * [localLabel]
@BuiltValue()
abstract class InstitutionModelAppendTaxonomyDto
    implements
        Built<
          InstitutionModelAppendTaxonomyDto,
          InstitutionModelAppendTaxonomyDtoBuilder
        > {
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  /// Version this change was based on (optimistic).
  @BuiltValueField(wireName: r'base_version_no')
  num get baseVersionNo;

  @BuiltValueField(wireName: r'institution_type')
  InstitutionModelAppendTaxonomyDtoInstitutionTypeEnum get institutionType;
  // enum institutionTypeEnum {  PRE_PRIMARY,  PRIMARY,  SECONDARY,  COLLEGE,  POLYTECHNIC,  TVET,  UNIVERSITY,  };

  @BuiltValueField(wireName: r'local_label')
  String? get localLabel;

  InstitutionModelAppendTaxonomyDto._();

  factory InstitutionModelAppendTaxonomyDto([
    void updates(InstitutionModelAppendTaxonomyDtoBuilder b),
  ]) = _$InstitutionModelAppendTaxonomyDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(InstitutionModelAppendTaxonomyDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<InstitutionModelAppendTaxonomyDto> get serializer =>
      _$InstitutionModelAppendTaxonomyDtoSerializer();
}

class _$InstitutionModelAppendTaxonomyDtoSerializer
    implements PrimitiveSerializer<InstitutionModelAppendTaxonomyDto> {
  @override
  final Iterable<Type> types = const [
    InstitutionModelAppendTaxonomyDto,
    _$InstitutionModelAppendTaxonomyDto,
  ];

  @override
  final String wireName = r'InstitutionModelAppendTaxonomyDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    InstitutionModelAppendTaxonomyDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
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
    yield r'institution_type';
    yield serializers.serialize(
      object.institutionType,
      specifiedType: const FullType(
        InstitutionModelAppendTaxonomyDtoInstitutionTypeEnum,
      ),
    );
    if (object.localLabel != null) {
      yield r'local_label';
      yield serializers.serialize(
        object.localLabel,
        specifiedType: const FullType.nullable(String),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    InstitutionModelAppendTaxonomyDto object, {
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
    required InstitutionModelAppendTaxonomyDtoBuilder result,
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
        case r'base_version_no':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.baseVersionNo = valueDes;
          break;
        case r'institution_type':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      InstitutionModelAppendTaxonomyDtoInstitutionTypeEnum,
                    ),
                  )
                  as InstitutionModelAppendTaxonomyDtoInstitutionTypeEnum;
          result.institutionType = valueDes;
          break;
        case r'local_label':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.localLabel = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  InstitutionModelAppendTaxonomyDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = InstitutionModelAppendTaxonomyDtoBuilder();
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

class InstitutionModelAppendTaxonomyDtoInstitutionTypeEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'PRE_PRIMARY')
  static const InstitutionModelAppendTaxonomyDtoInstitutionTypeEnum
  PRE_PRIMARY =
      _$institutionModelAppendTaxonomyDtoInstitutionTypeEnum_PRE_PRIMARY;
  @BuiltValueEnumConst(wireName: r'PRIMARY')
  static const InstitutionModelAppendTaxonomyDtoInstitutionTypeEnum PRIMARY =
      _$institutionModelAppendTaxonomyDtoInstitutionTypeEnum_PRIMARY;
  @BuiltValueEnumConst(wireName: r'SECONDARY')
  static const InstitutionModelAppendTaxonomyDtoInstitutionTypeEnum SECONDARY =
      _$institutionModelAppendTaxonomyDtoInstitutionTypeEnum_SECONDARY;
  @BuiltValueEnumConst(wireName: r'COLLEGE')
  static const InstitutionModelAppendTaxonomyDtoInstitutionTypeEnum COLLEGE =
      _$institutionModelAppendTaxonomyDtoInstitutionTypeEnum_COLLEGE;
  @BuiltValueEnumConst(wireName: r'POLYTECHNIC')
  static const InstitutionModelAppendTaxonomyDtoInstitutionTypeEnum
  POLYTECHNIC =
      _$institutionModelAppendTaxonomyDtoInstitutionTypeEnum_POLYTECHNIC;
  @BuiltValueEnumConst(wireName: r'TVET')
  static const InstitutionModelAppendTaxonomyDtoInstitutionTypeEnum TVET =
      _$institutionModelAppendTaxonomyDtoInstitutionTypeEnum_TVET;
  @BuiltValueEnumConst(wireName: r'UNIVERSITY')
  static const InstitutionModelAppendTaxonomyDtoInstitutionTypeEnum UNIVERSITY =
      _$institutionModelAppendTaxonomyDtoInstitutionTypeEnum_UNIVERSITY;

  static Serializer<InstitutionModelAppendTaxonomyDtoInstitutionTypeEnum>
  get serializer =>
      _$institutionModelAppendTaxonomyDtoInstitutionTypeEnumSerializer;

  const InstitutionModelAppendTaxonomyDtoInstitutionTypeEnum._(String name)
    : super(name);

  static BuiltSet<InstitutionModelAppendTaxonomyDtoInstitutionTypeEnum>
  get values => _$institutionModelAppendTaxonomyDtoInstitutionTypeEnumValues;
  static InstitutionModelAppendTaxonomyDtoInstitutionTypeEnum valueOf(
    String name,
  ) => _$institutionModelAppendTaxonomyDtoInstitutionTypeEnumValueOf(name);
}
