//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/institution_model_page_meta_dto.dart';
import 'package:brightpath_api/src/model/institution_model_audience_member_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'institution_model_audience_page_dto.g.dart';

/// InstitutionModelAudiencePageDto
///
/// Properties:
/// * [data]
/// * [meta]
@BuiltValue()
abstract class InstitutionModelAudiencePageDto
    implements
        Built<
          InstitutionModelAudiencePageDto,
          InstitutionModelAudiencePageDtoBuilder
        > {
  @BuiltValueField(wireName: r'data')
  BuiltList<InstitutionModelAudienceMemberDto> get data;

  @BuiltValueField(wireName: r'meta')
  InstitutionModelPageMetaDto get meta;

  InstitutionModelAudiencePageDto._();

  factory InstitutionModelAudiencePageDto([
    void updates(InstitutionModelAudiencePageDtoBuilder b),
  ]) = _$InstitutionModelAudiencePageDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(InstitutionModelAudiencePageDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<InstitutionModelAudiencePageDto> get serializer =>
      _$InstitutionModelAudiencePageDtoSerializer();
}

class _$InstitutionModelAudiencePageDtoSerializer
    implements PrimitiveSerializer<InstitutionModelAudiencePageDto> {
  @override
  final Iterable<Type> types = const [
    InstitutionModelAudiencePageDto,
    _$InstitutionModelAudiencePageDto,
  ];

  @override
  final String wireName = r'InstitutionModelAudiencePageDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    InstitutionModelAudiencePageDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'data';
    yield serializers.serialize(
      object.data,
      specifiedType: const FullType(BuiltList, [
        FullType(InstitutionModelAudienceMemberDto),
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
    InstitutionModelAudiencePageDto object, {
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
    required InstitutionModelAudiencePageDtoBuilder result,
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
                      FullType(InstitutionModelAudienceMemberDto),
                    ]),
                  )
                  as BuiltList<InstitutionModelAudienceMemberDto>;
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
  InstitutionModelAudiencePageDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = InstitutionModelAudiencePageDtoBuilder();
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
