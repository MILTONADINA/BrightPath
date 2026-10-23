//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/report_template_item_dto.dart';
import 'package:brightpath_api/src/model/keyset_page_meta_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'report_template_page_dto.g.dart';

/// ReportTemplatePageDto
///
/// Properties:
/// * [data]
/// * [meta]
@BuiltValue()
abstract class ReportTemplatePageDto
    implements Built<ReportTemplatePageDto, ReportTemplatePageDtoBuilder> {
  @BuiltValueField(wireName: r'data')
  BuiltList<ReportTemplateItemDto> get data;

  @BuiltValueField(wireName: r'meta')
  KeysetPageMetaDto get meta;

  ReportTemplatePageDto._();

  factory ReportTemplatePageDto([
    void updates(ReportTemplatePageDtoBuilder b),
  ]) = _$ReportTemplatePageDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(ReportTemplatePageDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<ReportTemplatePageDto> get serializer =>
      _$ReportTemplatePageDtoSerializer();
}

class _$ReportTemplatePageDtoSerializer
    implements PrimitiveSerializer<ReportTemplatePageDto> {
  @override
  final Iterable<Type> types = const [
    ReportTemplatePageDto,
    _$ReportTemplatePageDto,
  ];

  @override
  final String wireName = r'ReportTemplatePageDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    ReportTemplatePageDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'data';
    yield serializers.serialize(
      object.data,
      specifiedType: const FullType(BuiltList, [
        FullType(ReportTemplateItemDto),
      ]),
    );
    yield r'meta';
    yield serializers.serialize(
      object.meta,
      specifiedType: const FullType(KeysetPageMetaDto),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    ReportTemplatePageDto object, {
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
    required ReportTemplatePageDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'data':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(BuiltList, [
              FullType(ReportTemplateItemDto),
            ]),
          ) as BuiltList<ReportTemplateItemDto>;
          result.data.replace(valueDes);
          break;
        case r'meta':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(KeysetPageMetaDto),
          ) as KeysetPageMetaDto;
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
  ReportTemplatePageDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = ReportTemplatePageDtoBuilder();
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
