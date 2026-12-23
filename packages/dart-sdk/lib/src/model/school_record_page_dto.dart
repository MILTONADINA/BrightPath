//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/school_record_version_dto.dart';
import 'package:brightpath_api/src/model/school_record_page_meta_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'school_record_page_dto.g.dart';

/// SchoolRecordPageDto
///
/// Properties:
/// * [data]
/// * [meta]
@BuiltValue()
abstract class SchoolRecordPageDto
    implements Built<SchoolRecordPageDto, SchoolRecordPageDtoBuilder> {
  @BuiltValueField(wireName: r'data')
  BuiltList<SchoolRecordVersionDto> get data;

  @BuiltValueField(wireName: r'meta')
  SchoolRecordPageMetaDto get meta;

  SchoolRecordPageDto._();

  factory SchoolRecordPageDto([void updates(SchoolRecordPageDtoBuilder b)]) =
      _$SchoolRecordPageDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(SchoolRecordPageDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<SchoolRecordPageDto> get serializer =>
      _$SchoolRecordPageDtoSerializer();
}

class _$SchoolRecordPageDtoSerializer
    implements PrimitiveSerializer<SchoolRecordPageDto> {
  @override
  final Iterable<Type> types = const [
    SchoolRecordPageDto,
    _$SchoolRecordPageDto
  ];

  @override
  final String wireName = r'SchoolRecordPageDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    SchoolRecordPageDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'data';
    yield serializers.serialize(
      object.data,
      specifiedType:
          const FullType(BuiltList, [FullType(SchoolRecordVersionDto)]),
    );
    yield r'meta';
    yield serializers.serialize(
      object.meta,
      specifiedType: const FullType(SchoolRecordPageMetaDto),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    SchoolRecordPageDto object, {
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
    required SchoolRecordPageDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'data':
          final valueDes = serializers.deserialize(
            value,
            specifiedType:
                const FullType(BuiltList, [FullType(SchoolRecordVersionDto)]),
          ) as BuiltList<SchoolRecordVersionDto>;
          result.data.replace(valueDes);
          break;
        case r'meta':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(SchoolRecordPageMetaDto),
          ) as SchoolRecordPageMetaDto;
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
  SchoolRecordPageDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = SchoolRecordPageDtoBuilder();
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
