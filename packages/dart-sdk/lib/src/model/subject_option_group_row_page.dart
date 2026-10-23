//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/subject_option_group_row_dto.dart';
import 'package:brightpath_api/src/model/id_keyset_page_meta_dto.dart';
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'subject_option_group_row_page.g.dart';

/// SubjectOptionGroupRowPage
///
/// Properties:
/// * [data] - Rows ordered by id ascending
/// * [meta]
@BuiltValue()
abstract class SubjectOptionGroupRowPage
    implements
        Built<SubjectOptionGroupRowPage, SubjectOptionGroupRowPageBuilder> {
  /// Rows ordered by id ascending
  @BuiltValueField(wireName: r'data')
  BuiltList<SubjectOptionGroupRowDto> get data;

  @BuiltValueField(wireName: r'meta')
  IdKeysetPageMetaDto get meta;

  SubjectOptionGroupRowPage._();

  factory SubjectOptionGroupRowPage([
    void updates(SubjectOptionGroupRowPageBuilder b),
  ]) = _$SubjectOptionGroupRowPage;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(SubjectOptionGroupRowPageBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<SubjectOptionGroupRowPage> get serializer =>
      _$SubjectOptionGroupRowPageSerializer();
}

class _$SubjectOptionGroupRowPageSerializer
    implements PrimitiveSerializer<SubjectOptionGroupRowPage> {
  @override
  final Iterable<Type> types = const [
    SubjectOptionGroupRowPage,
    _$SubjectOptionGroupRowPage,
  ];

  @override
  final String wireName = r'SubjectOptionGroupRowPage';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    SubjectOptionGroupRowPage object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'data';
    yield serializers.serialize(
      object.data,
      specifiedType: const FullType(BuiltList, [
        FullType(SubjectOptionGroupRowDto),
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
    SubjectOptionGroupRowPage object, {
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
    required SubjectOptionGroupRowPageBuilder result,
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
              FullType(SubjectOptionGroupRowDto),
            ]),
          ) as BuiltList<SubjectOptionGroupRowDto>;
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
  SubjectOptionGroupRowPage deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = SubjectOptionGroupRowPageBuilder();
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
