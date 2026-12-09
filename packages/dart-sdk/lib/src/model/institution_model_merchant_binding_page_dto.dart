//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/institution_model_page_meta_dto.dart';
import 'package:brightpath_api/src/model/institution_model_merchant_binding_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'institution_model_merchant_binding_page_dto.g.dart';

/// InstitutionModelMerchantBindingPageDto
///
/// Properties:
/// * [data]
/// * [meta]
@BuiltValue()
abstract class InstitutionModelMerchantBindingPageDto
    implements
        Built<
          InstitutionModelMerchantBindingPageDto,
          InstitutionModelMerchantBindingPageDtoBuilder
        > {
  @BuiltValueField(wireName: r'data')
  BuiltList<InstitutionModelMerchantBindingDto> get data;

  @BuiltValueField(wireName: r'meta')
  InstitutionModelPageMetaDto get meta;

  InstitutionModelMerchantBindingPageDto._();

  factory InstitutionModelMerchantBindingPageDto([
    void updates(InstitutionModelMerchantBindingPageDtoBuilder b),
  ]) = _$InstitutionModelMerchantBindingPageDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(InstitutionModelMerchantBindingPageDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<InstitutionModelMerchantBindingPageDto> get serializer =>
      _$InstitutionModelMerchantBindingPageDtoSerializer();
}

class _$InstitutionModelMerchantBindingPageDtoSerializer
    implements PrimitiveSerializer<InstitutionModelMerchantBindingPageDto> {
  @override
  final Iterable<Type> types = const [
    InstitutionModelMerchantBindingPageDto,
    _$InstitutionModelMerchantBindingPageDto,
  ];

  @override
  final String wireName = r'InstitutionModelMerchantBindingPageDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    InstitutionModelMerchantBindingPageDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'data';
    yield serializers.serialize(
      object.data,
      specifiedType: const FullType(BuiltList, [
        FullType(InstitutionModelMerchantBindingDto),
      ]),
    );
    yield r'meta';
    yield serializers.serialize(
      object.meta,
      specifiedType: const FullType(InstitutionModelPageMetaDto),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    InstitutionModelMerchantBindingPageDto object, {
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
    required InstitutionModelMerchantBindingPageDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'data':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(InstitutionModelMerchantBindingDto),
                    ]),
                  )
                  as BuiltList<InstitutionModelMerchantBindingDto>;
          result.data.replace(valueDes);
          break;
        case r'meta':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(InstitutionModelPageMetaDto),
                  )
                  as InstitutionModelPageMetaDto;
          result.meta.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  InstitutionModelMerchantBindingPageDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = InstitutionModelMerchantBindingPageDtoBuilder();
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
