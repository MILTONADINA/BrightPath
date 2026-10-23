//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/id_keyset_page_meta_dto.dart';
import 'package:brightpath_api/src/model/research_project_row_dto.dart';
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'research_project_row_page.g.dart';

/// ResearchProjectRowPage
///
/// Properties:
/// * [data] - Rows ordered by id ascending
/// * [meta]
@BuiltValue()
abstract class ResearchProjectRowPage
    implements Built<ResearchProjectRowPage, ResearchProjectRowPageBuilder> {
  /// Rows ordered by id ascending
  @BuiltValueField(wireName: r'data')
  BuiltList<ResearchProjectRowDto> get data;

  @BuiltValueField(wireName: r'meta')
  IdKeysetPageMetaDto get meta;

  ResearchProjectRowPage._();

  factory ResearchProjectRowPage([
    void updates(ResearchProjectRowPageBuilder b),
  ]) = _$ResearchProjectRowPage;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(ResearchProjectRowPageBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<ResearchProjectRowPage> get serializer =>
      _$ResearchProjectRowPageSerializer();
}

class _$ResearchProjectRowPageSerializer
    implements PrimitiveSerializer<ResearchProjectRowPage> {
  @override
  final Iterable<Type> types = const [
    ResearchProjectRowPage,
    _$ResearchProjectRowPage,
  ];

  @override
  final String wireName = r'ResearchProjectRowPage';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    ResearchProjectRowPage object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'data';
    yield serializers.serialize(
      object.data,
      specifiedType: const FullType(BuiltList, [
        FullType(ResearchProjectRowDto),
      ]),
    );
    yield r'meta';
    yield serializers.serialize(
      object.meta,
      specifiedType: const FullType(IdKeysetPageMetaDto),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    ResearchProjectRowPage object, {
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
    required ResearchProjectRowPageBuilder result,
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
              FullType(ResearchProjectRowDto),
            ]),
          ) as BuiltList<ResearchProjectRowDto>;
          result.data.replace(valueDes);
          break;
        case r'meta':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(IdKeysetPageMetaDto),
          ) as IdKeysetPageMetaDto;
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
  ResearchProjectRowPage deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = ResearchProjectRowPageBuilder();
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
