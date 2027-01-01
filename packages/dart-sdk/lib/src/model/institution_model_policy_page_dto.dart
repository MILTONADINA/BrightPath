//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/institution_model_policy_version_response_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'institution_model_policy_page_dto.g.dart';

/// InstitutionModelPolicyPageDto
///
/// Properties:
/// * [items]
/// * [nextBeforeVersionNo]
/// * [pagination]
@BuiltValue()
abstract class InstitutionModelPolicyPageDto
    implements
        Built<InstitutionModelPolicyPageDto,
            InstitutionModelPolicyPageDtoBuilder> {
  @BuiltValueField(wireName: r'items')
  BuiltList<InstitutionModelPolicyVersionResponseDto> get items;

  @BuiltValueField(wireName: r'next_before_version_no')
  num? get nextBeforeVersionNo;

  @BuiltValueField(wireName: r'pagination')
  InstitutionModelPolicyPageDtoPaginationEnum get pagination;
  // enum paginationEnum {  LIVE_KEYSET,  };

  InstitutionModelPolicyPageDto._();

  factory InstitutionModelPolicyPageDto(
          [void updates(InstitutionModelPolicyPageDtoBuilder b)]) =
      _$InstitutionModelPolicyPageDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(InstitutionModelPolicyPageDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<InstitutionModelPolicyPageDto> get serializer =>
      _$InstitutionModelPolicyPageDtoSerializer();
}

class _$InstitutionModelPolicyPageDtoSerializer
    implements PrimitiveSerializer<InstitutionModelPolicyPageDto> {
  @override
  final Iterable<Type> types = const [
    InstitutionModelPolicyPageDto,
    _$InstitutionModelPolicyPageDto
  ];

  @override
  final String wireName = r'InstitutionModelPolicyPageDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    InstitutionModelPolicyPageDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'items';
    yield serializers.serialize(
      object.items,
      specifiedType: const FullType(
          BuiltList, [FullType(InstitutionModelPolicyVersionResponseDto)]),
    );
    yield r'next_before_version_no';
    yield object.nextBeforeVersionNo == null
        ? null
        : serializers.serialize(
            object.nextBeforeVersionNo,
            specifiedType: const FullType.nullable(num),
          );
    yield r'pagination';
    yield serializers.serialize(
      object.pagination,
      specifiedType:
          const FullType(InstitutionModelPolicyPageDtoPaginationEnum),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    InstitutionModelPolicyPageDto object, {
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
    required InstitutionModelPolicyPageDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'items':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(BuiltList,
                [FullType(InstitutionModelPolicyVersionResponseDto)]),
          ) as BuiltList<InstitutionModelPolicyVersionResponseDto>;
          result.items.replace(valueDes);
          break;
        case r'next_before_version_no':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType.nullable(num),
          ) as num?;
          if (valueDes == null) continue;
          result.nextBeforeVersionNo = valueDes;
          break;
        case r'pagination':
          final valueDes = serializers.deserialize(
            value,
            specifiedType:
                const FullType(InstitutionModelPolicyPageDtoPaginationEnum),
          ) as InstitutionModelPolicyPageDtoPaginationEnum;
          result.pagination = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  InstitutionModelPolicyPageDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = InstitutionModelPolicyPageDtoBuilder();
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

class InstitutionModelPolicyPageDtoPaginationEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'LIVE_KEYSET')
  static const InstitutionModelPolicyPageDtoPaginationEnum LIVE_KEYSET =
      _$institutionModelPolicyPageDtoPaginationEnum_LIVE_KEYSET;

  static Serializer<InstitutionModelPolicyPageDtoPaginationEnum>
      get serializer => _$institutionModelPolicyPageDtoPaginationEnumSerializer;

  const InstitutionModelPolicyPageDtoPaginationEnum._(String name)
      : super(name);

  static BuiltSet<InstitutionModelPolicyPageDtoPaginationEnum> get values =>
      _$institutionModelPolicyPageDtoPaginationEnumValues;
  static InstitutionModelPolicyPageDtoPaginationEnum valueOf(String name) =>
      _$institutionModelPolicyPageDtoPaginationEnumValueOf(name);
}
