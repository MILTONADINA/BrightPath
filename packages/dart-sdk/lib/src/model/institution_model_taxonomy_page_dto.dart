//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/institution_model_taxonomy_version_response_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'institution_model_taxonomy_page_dto.g.dart';

/// InstitutionModelTaxonomyPageDto
///
/// Properties:
/// * [items]
/// * [nextBeforeVersionNo]
@BuiltValue()
abstract class InstitutionModelTaxonomyPageDto
    implements
        Built<
          InstitutionModelTaxonomyPageDto,
          InstitutionModelTaxonomyPageDtoBuilder
        > {
  @BuiltValueField(wireName: r'items')
  BuiltList<InstitutionModelTaxonomyVersionResponseDto> get items;

  @BuiltValueField(wireName: r'next_before_version_no')
  num? get nextBeforeVersionNo;

  InstitutionModelTaxonomyPageDto._();

  factory InstitutionModelTaxonomyPageDto([
    void updates(InstitutionModelTaxonomyPageDtoBuilder b),
  ]) = _$InstitutionModelTaxonomyPageDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(InstitutionModelTaxonomyPageDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<InstitutionModelTaxonomyPageDto> get serializer =>
      _$InstitutionModelTaxonomyPageDtoSerializer();
}

class _$InstitutionModelTaxonomyPageDtoSerializer
    implements PrimitiveSerializer<InstitutionModelTaxonomyPageDto> {
  @override
  final Iterable<Type> types = const [
    InstitutionModelTaxonomyPageDto,
    _$InstitutionModelTaxonomyPageDto,
  ];

  @override
  final String wireName = r'InstitutionModelTaxonomyPageDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    InstitutionModelTaxonomyPageDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'items';
    yield serializers.serialize(
      object.items,
      specifiedType: const FullType(BuiltList, [
        FullType(InstitutionModelTaxonomyVersionResponseDto),
      ]),
    );
    yield r'next_before_version_no';
    yield object.nextBeforeVersionNo == null
        ? null
        : serializers.serialize(
            object.nextBeforeVersionNo,
            specifiedType: const FullType.nullable(num),
          );
  }

  @override
  Object serialize(
    Serializers serializers,
    InstitutionModelTaxonomyPageDto object, {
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
    required InstitutionModelTaxonomyPageDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'items':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(InstitutionModelTaxonomyVersionResponseDto),
                    ]),
                  )
                  as BuiltList<InstitutionModelTaxonomyVersionResponseDto>;
          result.items.replace(valueDes);
          break;
        case r'next_before_version_no':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(num),
                  )
                  as num?;
          if (valueDes == null) continue;
          result.nextBeforeVersionNo = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  InstitutionModelTaxonomyPageDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = InstitutionModelTaxonomyPageDtoBuilder();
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
